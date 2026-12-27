import { surroundingRanges } from './backcountry.js';
import { uplands, littoral } from './uplands.js';
import { horizonData } from './horizon.js';
import { fieldSites, cropMap } from './fields.js';
import { deciduous, mixedWoods } from './woodland.js';
import { meadow, plantMask } from './meadow.js';
import { canopyFloor, grassyEarth, roadFinish } from './soil.js';
import { ferries } from './ferries.js';
import { riverBed, clearings, gradeBanks } from './banks.js';
import { spansFor, bridgeRoad, buildCrossings } from './crossings.js';
import { harborBasins } from './districts.js';
import { riparian } from './shore.js';
import { waterways } from './water.js';
import * as T from '../vendor/three/three.module.min.js';

export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

export function clamp(n, a = 0, b = 1) {
  return Math.min(b, Math.max(a, n));
}
export const mix = (a, b, t) => a + (b - a) * t;
const fade = (t) => t * t * (3 - 2 * t);
const rand = random(67);
const table = Float32Array.from({ length: 65536 }, rand);
function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = fade(x - i),
    v = fade(z - j);
  const k = (i + j * 241) & 65535;
  return mix(
    mix(table[k], table[(k + 1) & 65535], u),
    mix(table[(k + 241) & 65535], table[(k + 242) & 65535], u),
    v,
  );
}

export const river = (x) => 378 + Math.sin(x / 49) * 8 + Math.sin(x / 93) * 9 + Math.sin(x / 19) * 2;
export function channel(x, z) {
  return Math.min(
    Math.abs(z - river(x)) - 7 - 4 * noise(x * 0.035, 3),
    Math.abs(z - 120 - Math.sin(x * 0.026) * 17) - 4,
    Math.abs(x - 805 - 19 * Math.sin(z * 0.037)) - 5,
    Math.hypot((x - 664) * 0.72, z - 513) - 34,
    Math.hypot((x - 368) * 0.7, z - 280) - 19,
    980 - x + 24 * Math.sin(z / 45),
  );
}

// All travel corridors are fixed in the scenario. The baked clearance mask
// keeps mountains, water and vegetation away from city foundations and roads.
export function landscape(scene, cities, low, surfaces, uniforms, plans, intro = false) {
  const basinDepth = harborBasins(cities, plans);
  const seed = random(336);
  const mask = document.createElement('canvas');
  mask.width = 1400;
  mask.height = 1100;
  const c = mask.getContext('2d', { willReadFrequently: true });
  c.translate(200, 180);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  const edges = [];
  for (const city of cities) {
    const { x, y: z } = city.position;
    c.beginPath();
    c.arc(x, z, 39, 0, Math.PI * 2);
    c.fill();
    for (const id of city.adjacentCityIds) {
      if (id < city.id) continue;
      const to = cities.find((t) => t.id === id);
      const { x: b, y: d } = to.position;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(x, z);
      c.lineTo(b, d);
      c.stroke();
      edges.push([city, to]);
    }
  }
  const occupied = c.getImageData(0, 0, 1400, 1100).data;
  c.filter = 'blur(14px)';
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'copy';
  c.drawImage(mask, 0, 0);
  const blur = c.getImageData(0, 0, 1400, 1100).data;
  const index = (x, z) =>
    x < -200 || x >= 1200 || z < -180 || z >= 920
      ? -1
      : 4 * (Math.floor(x + 200) + Math.floor(z + 180) * 1400) + 3;
  const isTown = (x, z) => cities.some((t) => (t.position.x - x) ** 2 + (t.position.y - z) ** 2 < 39 ** 2);
  function height(x, z) {
    const basin = basinDepth(x, z);
    const water = channel(x, z) + littoral(x, z, noise);
    if (basin < 0) return x < 942 ? basin : Math.min(basin, (water - 3) * 0.32);
    const k = index(x, z);
    const clearance = occupied[k] ? 0 : clamp(1 - (blur[k] || 0) / 48);
    if (water < 6 && !isTown(x, z)) {
      const lip = (noise(x * 0.21, z * 0.21) - 0.5) * 2.6 + (noise(x * 0.107, z * 0.071) - 0.5) * 1.43;
      const cut = water - 3 + lip;
      const shelf = Math.min(0, cut * 0.32);
      return shelf + clearance * 0.17 * (1 - clamp(Math.abs(cut) / 4)) * noise(x * 0.53, z * 0.53);
    }
    if (!clearance) return 0;
    const flanks = clamp((water - 3) / 22);
    return flanks * clearance * uplands(x, z, noise);
  }
  const plane = new T.PlaneGeometry(1500, 1200, low ? 360 : 550, low ? 288 : 440);
  plane.rotateX(-Math.PI / 2);
  plane.translate(500, 0, 365);
  const pos = plane.attributes.position,
    rgb = new Float32Array(pos.count * 3);
  const color = new T.Color(),
    sand = new T.Color(0xc0ab7c),
    stone = new T.Color(0x8e8974),
    summit = new T.Color(0xcfc6a8);
  const green = new T.Color(0x43583c),
    grass = new T.Color(0x949057);
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
  gradeBanks(plane, noise);
  function terrainColour(x, y, z, rgb, k, grain) {
    color.copy(green).lerp(grass, noise(x / 26, z / 24) * 0.55 + 0.36 * noise(x / 78, z / 90) + 0.09 * grain);
    color.lerp(sand, clamp((4 - channel(x, z)) / 6) * 0.78);
    color.lerp(stone, clamp((y - 5) / 19)).lerp(summit, clamp((y - 34) / 18));
    color.multiplyScalar(0.88 + 0.2 * noise(x / 4, z / 5)).toArray(rgb, k);
  }
  for (let i = 0; i < pos.count; i++)
    terrainColour(pos.getX(i), pos.getY(i), pos.getZ(i), rgb, i * 3, seed());
  plane.setAttribute('color', new T.BufferAttribute(rgb, 3));
  plane.computeVertexNormals();
  const tex = surfaces.load('rocky_terrain_02_Diffuse');
  const normal = surfaces.load('rocky_terrain_02_nor_gl');
  for (const m of [tex, normal]) m.repeat.set(51, 41);
  const land = new T.Mesh(
    plane,
    new T.MeshStandardMaterial({
      map: tex,
      normalMap: normal,
      normalScale: new T.Vector2(0.74, 0.74),
      color: new T.Color(2.65, 2.4, 3.12),
      vertexColors: true,
      roughness: 1,
    }),
  );
  land.receiveShadow = true;
  scene.add(land);
  const outerSeed = random(67215);
  const horizons = surroundingRanges(
    plane,
    low,
    (x, z) => {
      if (x > 1090) return -5;
      const water = channel(x, z) + littoral(x, z, noise);
      if (water < 4) return Math.max(-5, Math.min(0, (water - 3) * 0.32));
      return clamp((water - 3) / 26) * uplands(x, z, noise);
    },
    (x, y, z, rgb, k) => terrainColour(x, y, z, rgb, k, outerSeed()),
  ).map((g) => {
    const mountain = new T.Mesh(g, land.material);
    scene.add(mountain);
    return mountain;
  });
  const bed = riverBed(plane);
  const terrainShade = horizonData(plane, uniforms.lightVector.value);
  uniforms.terrainShade = { value: terrainShade };
  const water = waterways(scene, surfaces, low, uniforms, bed);
  function reflection(renderer, camera, dist, time, pavement) {
    water.refresh(
      renderer,
      camera,
      dist,
      Math.min(
        channel(camera.position.x, camera.position.z),
        basinDepth(camera.position.x, camera.position.z) < 0 ? 0 : 48,
      ),
      time,
      pavement,
    );
  }
  const hasShouchun = cities.some((c) => c.id === 'shouchun');
  const roads = [];
  const earthwork = new T.MeshStandardMaterial({
    color: 0xb49975,
    roughness: 0.86,
    map: surfaces.load('grass_path_3_Diffuse'),
  });
  earthwork.onBeforeCompile = (shader) => roadFinish(shader, uniforms, surfaces);
  for (const [a, b] of edges) {
    const dx = b.position.x - a.position.x,
      dz = b.position.y - a.position.y;
    const length = Math.hypot(dx, dz);
    const road = new T.Mesh(new T.BoxGeometry(4.55, 0.36, length), earthwork.clone());
    const spans = spansFor(a.id, b.id, length, hasShouchun);
    road.material.onBeforeCompile = (shader) => {
      earthwork.onBeforeCompile(shader);
      bridgeRoad(shader, spans, length);
    };
    const coords = road.geometry.attributes.uv;
    for (let k = 0; k < coords.count; k++) coords.setY(k, (coords.getY(k) * length) / 4.6);
    road.position.set((a.position.x + b.position.x) / 2, -0.14, (a.position.y + b.position.y) / 2);
    road.rotation.y = Math.atan2(dx, dz);
    road.receiveShadow = true;
    scene.add(road);
    const border = a.originalOwner !== b.originalOwner;
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(0, 0.23, -length / 2),
        new T.Vector3(0, 0.23, length / 2),
      ]),
      border
        ? new T.LineDashedMaterial({ color: 0xffe1a3, dashSize: 4, gapSize: 3 })
        : new T.LineBasicMaterial({ color: 0xeee3b6 }),
    );
    line.computeLineDistances();
    road.add(line);
    roads.push({ a, b, road, line, spans });
  }

  earthwork.dispose();
  const boats = ferries(scene, surfaces, uniforms, bed.level);
  const crossings = buildCrossings(scene, roads, surfaces, uniforms, low);
  const reserved = clearings(cities, edges);
  const planted = plantMask(cities, edges, plans, intro);
  const fields = fieldSites(cities, plans, bed.level, random, noise, (x, z) => planted(x, z) < 0.02);
  const farmland = cropMap(fields, low);
  const cultivated = (x, z) => {
    const { data, width, height } = farmland.image;
    const i = Math.floor(((x + 100) * width) / 1200),
      j = Math.floor(((z + 90) * height) / 900);
    return i >= 0 && i < width && j >= 0 && j < height && data[(j * width + i) * 4 + 3] > 41;
  };
  const grassland = meadow(scene, low, uniforms, bed.level, planted, noise, farmland);
  scene.userData.fields = fields.length;
  const shore = riparian(
    scene,
    low,
    uniforms,
    bed.level,
    noise,
    random(1312),
    reserved,
    surfaces,
    crossings.clearView,
  );
  const trees = [];
  for (let i = 0; i < (low ? 19000 : 40000); i++) {
    const x = seed() * 1130 - 70,
      z = seed() * 860 - 75;
    if (
      occupied[index(x, z)] ||
      basinDepth(x, z) < 0 ||
      channel(x, z) < 4 ||
      noise(x * 0.056, z * 0.059) < 0.47 ||
      noise(x * 0.017, z * 0.018) < 0.36
    )
      continue;
    const ground = bed.level(x, z);
    if (ground < 23 && ground >= -0.02) {
      trees.push([x, ground, z, (seed() * 1.45 + 0.76) * (0.96 - 0.31 * clamp((ground - 8) / 17)), seed()]);
    }
  }
  for (let k = trees.length - 1; k >= 0; k--)
    if (cultivated(trees[k][0], trees[k][2]) || !crossings.clearView(trees[k][0], trees[k][2]))
      trees.splice(k, 1);
  const m = new T.Object3D();
  for (const t of trees) {
    const [x, y, z, size] = t,
      broad = deciduous(t, noise);
    scene.userData.sight?.add(x, z, y + (broad ? 3.51 : 2.81) * size, size * (broad ? 1.91 : 1.16));
  }
  const understory = canopyFloor(trees);
  grassyEarth(land.material, surfaces, uniforms, understory, farmland);
  const broad = trees.filter((t) => deciduous(t, noise));
  const mixed = mixedWoods(
    scene,
    broad,
    uniforms,
    surfaces,
    random,
    low,
    bed.level,
    (x, z) => reserved(x, z) || cultivated(x, z),
    noise,
  );
  for (let k = trees.length - 1; k >= 0; k--) if (deciduous(trees[k], noise)) trees.splice(k, 1);
  const clumps = [];
  function forest(geo, kind) {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), trees.length);
    trees.forEach(([x, y, z, s, r], i) => {
      m.position.set(x, y + (kind === 0 ? 0.44 : kind === 1 ? 1.05 : 1.59) * s - 0.32, z);
      m.scale.setScalar(s);
      m.rotation.y = r * 6;
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
      color.set(kind === 0 ? 0x62492c : kind === 1 ? 0x243e26 : 0x38512c);
      if (kind) color.lerp(new T.Color(kind === 1 ? 0x637537 : 0x8d913f), r * r);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    clumps.push(mesh);
  }
  forest(new T.CylinderGeometry(0.09, 0.16, 1.3, 5), 0);
  forest(pine(0.96, 2, seed), 1);
  forest(pine(0.76, 1.73, seed), 2);
  const detail = groves(scene, clumps, trees, surfaces, low, cities, basinDepth, plans, uniforms);
  return {
    height: bed.level,
    roads,
    reflection,
    mirror: water.uniforms,
    dispose() {
      terrainShade.dispose();
      farmland.dispose();
      understory.dispose();
      bed.map.dispose();
      water.dispose();
    },
    detail(focus, dist) {
      for (const mesh of horizons)
        mesh.visible = dist > 36 || focus.x < 82 || focus.x > 865 || focus.z < 62 || focus.z > 662;
      detail(focus, dist);
      mixed(focus, dist);
      shore(focus, dist);
      grassland(focus, dist);
      boats(focus, dist);
      crossings.update(focus, dist);
    },
  };
}

// Irregular whorls of branches keep individual silhouettes legible at street level.
function pine(radius, h, seed) {
  const coords = [];
  for (let j = 0; j < 3; j++) {
    const n = 11,
      verts = [];
    for (let i = 0; i < n; i++) {
      const theta = (i * 2 * Math.PI) / n + j * 0.45,
        a = (0.68 + 0.36 * seed()) * radius * (1 - j * 0.19);
      verts.push([Math.cos(theta) * a, h * (-0.5 + j * 0.26) + 0.36 * seed(), Math.sin(theta) * a]);
    }
    for (let i = 0; i < n; i++) {
      const a = verts[i],
        b = verts[(i + 1) % n];
      coords.push(...b, ...a, 0, h * (0.1 + j * 0.26), 0, ...a, ...b, 0, h * (-0.52 + j * 0.26), 0);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a reusable crown from individual photographed fir twigs. Only nearby
// trees need alpha-tested branches; the distant canopy uses the solid mesh.
function groves(scene, clumps, trees, surfaces, low, cities, basinDepth, plans, uniforms) {
  const seed = random(913),
    p = [],
    uv = [],
    index = [];
  const levels = low ? 8 : 13;
  for (let j = 0; j < levels; j++)
    for (let k = 0; k < 7; k++) {
      const a = (k + j * 0.53) * 0.8976,
        d = ((1 - j / levels) * 1.02 + 0.14) * (0.7 + 0.47 * seed()),
        y = 0.47 + (j * 2.32) / levels + 0.16 * (seed() - 0.5);
      const x = Math.cos(a),
        z = Math.sin(a),
        w = d * 0.74;
      const n = p.length / 3;
      p.push(
        -z * w,
        y + 0.31,
        x * w,
        z * w,
        y + 0.32,
        -x * w,
        d * x + z * w,
        y - 0.28,
        d * z - x * w,
        d * x - z * w,
        y - 0.31,
        d * z + x * w,
      );
      uv.push(0.51, 0.38, 0.89, 0.38, 0.89, 0.68, 0.51, 0.68);
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    map: surfaces.load('fir_tree_01_twig_diff'),
    alphaMap: surfaces.load('fir_tree_01_twig_alpha'),
    alphaTest: 0.19,
    side: T.DoubleSide,
    color: 0xa9aa89,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = uniforms.breeze;
    s.uniforms.rain = uniforms.rain;
    s.vertexShader =
      'uniform float clock,rain;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 trunk=instanceMatrix[3].xz;
      float wave=clock*1.5+trunk.x*.27-trunk.y*.34;
      float b=.018+.033*rain;
      transformed.x+=b*(.3+.32*position.y)*(sin(wave)+.43*sin(wave*2.+position.y*2.7));
      transformed.z+=b*.29*cos(wave*.7);
    `,
      );
  };
  const limit = low ? 350 : 1050;
  const canopy = new T.InstancedMesh(g, mat, limit);
  canopy.frustumCulled = false;
  canopy.castShadow = !low;
  canopy.receiveShadow = true;
  scene.add(canopy);
  const blade = new T.PlaneGeometry(1, 0.58);
  const buv = blade.attributes.uv;
  for (let k = 0; k < buv.count; k++) buv.setXY(k, 0.195 + 0.35 * buv.getX(k), 0.004 + 0.17 * buv.getY(k));
  const grass = new T.InstancedMesh(
    blade,
    new T.MeshLambertMaterial({
      map: surfaces.load('grass_medium_01_Diffuse'),
      alphaMap: surfaces.load('grass_medium_01_Alpha'),
      alphaTest: 0.35,
      side: T.DoubleSide,
      color: 0xb6b994,
    }),
    cities.length * (low ? 330 : 1250),
  );
  const obj = new T.Object3D(),
    col = new T.Color();
  let n = 0;
  for (const c of cities) {
    for (let j = 0; j < (low ? 330 : 1250); j++) {
      const a = seed() * Math.PI * 2,
        r = 22 + seed() * 15;
      const x = c.position.x + Math.sin(a) * r,
        z = c.position.y + Math.cos(a) * r;
      if (Math.abs(x - c.position.x) < 3 || Math.abs(z - c.position.y) < 3 || basinDepth(x, z) < -0.08)
        continue;
      const s = 0.124 + seed() * 0.241;
      obj.position.set(x, s * 0.217, z);
      obj.scale.setScalar(s);
      obj.rotation.y = seed() * Math.PI;
      obj.updateMatrix();
      // Seed draws above stay identical when the paving hides a tuft.
      const angle = plans[c.id][5];
      if (Math.abs(Math.sin(a - angle) * r) < (c.id === 'xiangyang' ? 9.3 : 2.5)) continue;
      grass.setMatrixAt(n++, obj.matrix);
    }
  }
  grass.count = n;
  grass.receiveShadow = true;
  scene.add(grass);
  let lastX = -999,
    lastZ = -999,
    near = false;
  const hidden = new Set(),
    empty = new T.Matrix4().makeScale(0, 0, 0);
  return (focus, dist) => {
    const close = dist < 165;
    if (close === near && (!close || Math.hypot(lastX - focus.x, lastZ - focus.z) < 12)) return;
    lastX = focus.x;
    lastZ = focus.z;
    near = close;
    canopy.visible = grass.visible = close;
    const visible = close
      ? trees
          .map(([x, y, z], i) => [i, (focus.x - x) ** 2 + (focus.z - z) ** 2])
          .filter(([, d]) => d < 150 ** 2)
          .sort((a, b) => a[1] - b[1])
          .slice(0, limit)
      : [];
    const next = new Set(visible.map(([i]) => i));
    for (const i of hidden) {
      if (next.has(i)) continue;
      const [x, y, z, s, r] = trees[i];
      obj.scale.setScalar(s);
      obj.rotation.y = r * 6;
      for (const k of [1, 2]) {
        obj.position.set(x, y + (k === 1 ? 1.05 : 1.59) * s - 0.32, z);
        obj.updateMatrix();
        clumps[k].setMatrixAt(i, obj.matrix);
      }
    }
    hidden.clear();
    canopy.count = visible.length;
    visible.forEach(([i], j) => {
      hidden.add(i);
      const [x, y, z, s, r] = trees[i];
      obj.position.set(x, y - 0.22, z);
      obj.rotation.y = r * 6;
      obj.scale.setScalar(s);
      obj.updateMatrix();
      canopy.setMatrixAt(j, obj.matrix);
      canopy.setColorAt(j, col.setRGB(0.47 + r * 0.47, 0.59 + r * 0.42, 0.42 + r * 0.37));
      for (const k of [1, 2]) clumps[k].setMatrixAt(i, empty);
    });
    for (const k of [1, 2]) clumps[k].instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  };
}
