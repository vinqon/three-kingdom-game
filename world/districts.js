import * as T from '../vendor/three/three.module.min.js';
import { random } from './land.js';

// Four independent decisions per city: surrounding landscape, skyline,
// corner pavilions (south-west first) and the number of courtyard lanes.
export const townscape = {
  xuchang: ['plain', 'twin', [1, 2, 2, 1], 3],
  ye: ['plain', 'high', [1, 1, 2, 2], 2],
  luoyang: ['capital', 'throne', [2, 2, 3, 3], 3],
  wan: ['plain', 'long', [1, 1, 1, 2], 2],
  runan: ['rice', 'long', [0, 1, 0, 1], 1],
  xiangyang: ['river', 'fort', [2, 2, 1, 2], 3],
  hefei: ['lake', 'twin', [1, 2, 1, 1], 2],
  shouchun: ['river', 'high', [1, 1, 2, 1], 2],
  chengdu: ['capital', 'court', [1, 1, 2, 2], 3],
  guanghan: ['rice', 'court', [0, 1, 1, 1], 1],
  zitong: ['cliff', 'long', [1, 0, 2, 1], 1],
  hanzhong: ['cliff', 'fort', [2, 2, 3, 2], 2],
  ba: ['cliff', 'high', [0, 1, 1, 2], 1],
  yongan: ['cliff', 'twin', [1, 2, 1, 2], 1],
  jiangling: ['river', 'long', [1, 1, 1, 1], 3],
  wuling: ['grove', 'high', [1, 1, 0, 1], 1],
  jianye: ['lake', 'throne', [1, 2, 3, 2], 3],
  guangling: ['river', 'court', [1, 0, 1, 1], 2],
  lujiang: ['grove', 'fort', [1, 2, 2, 0], 1],
  chaisang: ['lake', 'long', [1, 1, 0, 2], 2],
  changsha: ['grove', 'court', [1, 2, 1, 1], 3],
  yuzhang: ['rice', 'twin', [1, 0, 1, 2], 1],
  wujun: ['lake', 'court', [1, 1, 2, 0], 2],
  kuaiji: ['grove', 'high', [0, 1, 2, 2], 1],
};

// Local harbour centres and the first bend of each channel are hand-set
// alongside the city layout. Quay structures and terrain share this record.
export function harborPlacement(id, side, w, d) {
  if (id === 'chaisang') return side < 0 ? [-17, -25, -21, -42] : [11, 26, 16, 46];
  if (id === 'hefei' && side < 0) return [-25, 7, -45, 12];
  if (id === 'xiangyang') return [-26, 13, -43, 24];
  if (id === 'shouchun') return [w + 7.14, -d * 0.72, w + 14, -d * 1.56];
  return [side * (w + 7.14), -d * 0.72, side * (w + 23.14), -d * 0.72 - 6];
}

export function hinterland(scene, cities, plans, low, uniforms, surfaces) {
  const group = new T.Group();
  scene.add(group);
  const basinDepth = harborBasins(cities, plans);
  const m = new T.Object3D(),
    color = new T.Color();
  const batches = [[], [], [], [], []];
  for (const city of cities) {
    const [w, d, , , , rot] = plans[city.id],
      [district] = townscape[city.id];
    const cos = Math.cos(rot),
      sin = Math.sin(rot);
    const seed = random(city.id.split('').reduce((a, v) => Math.imul(a, 31) + v.charCodeAt(0), 512));
    function add(kind, x, y, z, sx, sy, sz, paint, turn = 0, tilt = 0) {
      m.position.set(city.position.x + x * cos + z * sin, y, city.position.y - x * sin + z * cos);
      m.scale.set(sx, sy, sz);
      m.rotation.set(0, rot + turn, tilt, 'YXZ');
      m.updateMatrix();
      batches[kind].push([m.matrix.clone(), paint]);
      if (kind === 4 && sy > 1.47)
        scene.userData.sight?.add(m.position.x, m.position.z, y + sy, Math.max(sx, sz) * 0.92);
    }
    function tree(x, z, size) {
      if (basinDepth(city.position.x + x * cos + z * sin, city.position.y - x * sin + z * cos) < -0.02)
        return;
      scene.userData.sight?.add(
        city.position.x + x * cos + z * sin,
        city.position.y - x * sin + z * cos,
        size * 3.39,
        size * 1.66,
      );
      const autumn = seed() > 0.69;
      add(1, x, 0.8 * size, z, 0.13 * size, 1.68 * size, 0.13 * size, 0x503a2b, 0, 0.13);
      for (let j = 0; j < 7; j++) {
        const angle = 2.39996 * j;
        const b = Math.sin(angle) * size,
          v = Math.cos(angle) * size;
        if (j % 2 === 0)
          add(
            1,
            x + b * 0.41,
            1.42 * size,
            z + v * 0.41,
            0.051 * size,
            1.4 * size,
            0.05 * size,
            0x624330,
            angle - 1.57,
            0.87,
          );
        const r = size * (0.67 + seed() * 0.7);
        const paint = autumn ? [0xe7872e, 0xeeb345, 0xa77642] : [0x658346, 0x829d48, 0xacc65d];
        add(
          2,
          x + b * 0.78,
          (1.82 + seed() * 0.91) * size,
          z + v * 0.78,
          r,
          r * 0.78,
          r,
          paint[j % 3],
          angle,
          seed() * 0.48,
        );
      }
    }
    function quay(x, z) {
      // Boathouses and sampans flanking the water court.
      for (let k = 0; k < 36; k++) {
        const angle = (k * Math.PI) / 18,
          rx = 5.61 + seed() * 0.87,
          rz = 6.98 + seed() * 0.87;
        if (Math.sign(x) * Math.cos(angle) > 0.26 || seed() < 0.16) continue;
        const u = x + rx * Math.cos(angle),
          v = z + rz * Math.sin(angle);
        add(
          4,
          u,
          -0.29,
          v,
          0.56 + seed() * 0.62,
          0.52 + seed() * 0.35,
          0.77 + seed() * 0.53,
          0x706959,
          angle,
        );
      }
      for (let i = 0; i < 6; i++) {
        const u = x - Math.sign(x) * i * 0.89;
        add(0, u, 0.15, z + 4.31, 0.92, 0.18, 1.38, 0x715337);
      }
      for (let j = 0; j < 5; j++) {
        const p = x + Math.sign(x) * (j - 2) * 0.33;
        add(0, p, 0.246, z, 0.32, 0.13, 10.7, 0x69422a);
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++)
          add(1, x + side * 0.79, 0.36, z + j * 2 - 5, 0.073, 0.81, 0.073, 0x473325);
        const u = x + side * 2.1,
          v = z + seed() * 1.4 - 1;
        add(3, u, -0.4, v, 0.69, 0.32, 2.7, 0x4b3021);
        for (const k of [-1, 1]) add(0, u + k * 0.51, -0.18, v, 0.067, 0.19, 3.58, 0x493222);
        add(0, u, 0.06, v - 1.14, 0.95, 0.55, 0.61, 0x795336);
        add(0, u, 0.35, v - 1.14, 1.16, 0.09, 0.78, 0x3e3c34);
        add(0, u, -0.21, v, 1.03, 0.085, 3.26, 0xb3814b);
        add(1, u, 0.74, v, 0.033, 1.68, 0.033, 0x7e5b31);
        for (let k = 0; k < 5; k++)
          add(0, u, 0.14 + 0.26 * k, v + 0.59, 0.084, 0.248, 1.17 - k * 0.103, 0xe2c796, 0.27);
      }
    }
    for (const s of [-1, 1]) {
      if (district === 'river' || district === 'lake') {
        if (district === 'lake' || s === 1) {
          const [x, z] = harborPlacement(city.id, s, w, d);
          quay(x, z);
        }
      } else if (district === 'cliff') {
        for (let i = 0; i < 36; i++) {
          const x = (w + 3.96 + seed() * 3.32) * s,
            z = -d * 0.3 + (seed() - 0.5) * d * 1.21;
          const h = 1 + seed() ** 2 * (s < 0 ? 10 : 5.4);
          if (Math.abs(z) < 4.2) continue;
          add(
            4,
            x,
            h * 0.31,
            z,
            1.65 + seed() * 1.32,
            h,
            2.7,
            seed() > 0.5 ? 0x756c5c : 0x544e43,
            seed() * 2,
            0.17 * (seed() - 0.5),
          );
          if (i % 6 === 0) tree(x + s * 1.1, z, 1.54);
        }
      } else if (district === 'grove') {
        for (let j = 0; j < 22; j++) {
          const z = (seed() - 0.5) * d * 1.76;
          if (Math.abs(z) > 4.3) tree(s * (w + 2.4 + seed() * 6), z, 0.79 + seed() * 0.98);
        }
      }
      if (district === 'capital' || district === 'plain') {
        for (let i = 0; i < 8; i++) {
          const x = s * (5.5 + ((w - 6) * i) / 8);
          tree(x, -d - 2.86, 0.82 + seed() * 0.79);
          if (district === 'capital') tree(x, d + 3.51, 0.68 + seed() * 0.82);
        }
      }
      if (district !== 'cliff' && district !== 'rice')
        for (let j = 0; j < 5; j++) {
          const x = s * (w + 2.61 + seed() * 3.15),
            z = d * 0.51 + (seed() - 0.5) * d * 0.44;
          tree(x, z, 0.73 + seed() * 1.4);
        }
      for (let j = 0; j < 5; j++) {
        const x = s * (w - 2.29),
          z = d * (0.31 + seed() * 0.4) * (j % 2 ? 1 : -1);
        if (Math.abs(z) > 4) tree(x, z, 0.43 + seed() * 0.42);
      }
    }
  }
  const rock = new T.DodecahedronGeometry(1, 2);
  const a = rock.attributes.position;
  for (let j = 0; j < a.count; j++) {
    const x = a.getX(j),
      y = a.getY(j),
      z = a.getZ(j);
    const k = 0.88 + 0.12 * Math.cos(x * 5 + z * 3.1) + 0.08 * Math.sin(x * 16.3 + y * 4.6 + z * 28);
    a.setXYZ(j, x * k, y * k, z * k);
  }
  rock.computeVertexNormals();
  const stone = new T.MeshStandardMaterial({ roughness: 0.93 });
  stone.onBeforeCompile = (s) => {
    s.uniforms.strata = { value: surfaces.load('japanese_stone_wall_Diffuse') };
    s.vertexShader =
      'varying vec3 ridge;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      ridge=(instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      );
    s.fragmentShader =
      'varying vec3 ridge;uniform sampler2D strata;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 uvRock=vec2(ridge.x+.68*ridge.z,ridge.y+ridge.x*.28);
      float relief=texture2D(strata,uvRock*.22).g;
      float chips=texture2D(strata,uvRock.yx*.58).g;
      diffuseColor.rgb*=.19+relief*1.26+chips*.63;
      diffuseColor.rgb*=mix(vec3(.51,.65,.43),vec3(1.),smoothstep(.15,2.55,ridge.y));
    `,
      );
  };
  const leaves = foliage(low);
  const canopy = new T.MeshLambertMaterial({
    map: surfaces.load('tree_small_02_leaves_diff'),
    alphaMap: surfaces.load('tree_small_02_leaves_alpha'),
    alphaTest: 0.27,
    side: T.DoubleSide,
  });
  canopy.onBeforeCompile = (s) => {
    s.uniforms.breeze = uniforms.breeze;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=.038*sin(breeze*1.8+instanceMatrix[3].x+position.y*3.);
    `,
      );
  };
  const shapes = [
    new T.BoxGeometry(),
    new T.CylinderGeometry(0.72, 1, 1, 7),
    leaves,
    new T.SphereGeometry(1, 9, 6),
    rock,
  ];
  for (const [kind, geo] of shapes.entries()) {
    const instances = batches[kind];
    const mat = kind === 2 ? canopy : kind === 4 ? stone : new T.MeshLambertMaterial();
    if (kind === 0 || kind === 1) mat.map = surfaces.load('rough_wood_Diffuse');
    if (kind === 0 || kind === 1) mat.color.setRGB(1.68, 1.78, 1.94);
    const mesh = new T.InstancedMesh(geo, mat, instances.length);
    instances.forEach(([matrix, paint], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(paint));
    });
    mesh.castShadow = !low;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return (dist) => {
    group.visible = dist < 1500;
  };
}

// Crown geometry uses intersecting leafy sprays, not solid faceted blobs.
function foliage(low) {
  const seed = random(19),
    points = [],
    uv = [],
    indices = [];
  for (let j = 0; j < (low ? 13 : 27); j++) {
    const theta = j * 2.4,
      u = Math.sin(theta),
      v = Math.cos(theta),
      r = 0.58 + seed() * 0.43;
    const x = u * r * 0.63,
      y = seed() * 1.24 - 0.68,
      z = v * r * 0.63;
    const w = 0.62 + seed() * 0.5,
      dy = 0.44 + seed() * 0.57;
    const k = points.length / 3;
    points.push(
      x - v * w,
      y - dy,
      z + u * w,
      x + v * w,
      y - dy,
      z - u * w,
      x + v * w - u * 0.43,
      y + dy,
      z - u * w - v * 0.43,
      x - v * w - u * 0.43,
      y + dy,
      z + u * w - v * 0.43,
    );
    uv.push(0.015, 0.1, 0.828, 0.1, 0.828, 0.982, 0.015, 0.982);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function harborBasins(cities, plans) {
  // Fixed, art-directed mouths in map coordinates. They connect to the
  // northern river, the central channel, or the sea without editing roads.
  const mouths = {
    xiangyang: [[418, 373]],
    hefei: [
      [496, 128],
      [606, 119],
    ],
    shouchun: [[711, 114]],
    jiangling: [[528, 365]],
    jianye: [
      [797, 517],
      [1005, 506],
    ],
    guangling: [[976, 205]],
    chaisang: [
      [676, 376],
      [808, 523],
    ],
    wujun: [
      [842, 384],
      [993, 375],
    ],
  };
  const foundations = cities.map(({ id, position }) => {
    const [w, d, , , , r] = plans[id];
    return { ...position, w, d, c: Math.cos(r), s: Math.sin(r) };
  });
  const basins = [];
  for (const city of cities) {
    const district = townscape[city.id][0];
    if (district !== 'river' && district !== 'lake') continue;
    const [w, d, , , , a] = plans[city.id];
    const c = Math.cos(a),
      s = Math.sin(a);
    for (const side of district === 'river' ? [1] : [-1, 1]) {
      const [u, v, tx, tz] = harborPlacement(city.id, side, w, d);
      const x = city.position.x + u * c + v * s,
        z = city.position.y - u * s + v * c;
      const [ex, ez] = mouths[city.id][side < 0 ? 0 : mouths[city.id].length - 1];
      const bx = city.position.x + c * tx + s * tz,
        bz = city.position.y - s * tx + c * tz;
      const curves = [];
      let px = x,
        pz = z;
      for (let k = 1; k <= 12; k++) {
        const t = k / 12,
          q = 1 - t;
        const nx = q * q * x + 2 * q * t * bx + t * t * ex,
          nz = q * q * z + 2 * q * t * bz + t * t * ez;
        const dx = nx - px,
          dz = nz - pz;
        curves.push({
          px,
          pz,
          dx,
          dz,
          inv: 1 / (dx * dx + dz * dz),
          width: 5.8 + Math.sin(t * 12) * 0.89 + (district === 'lake' ? t * 5 : 0),
        });
        px = nx;
        pz = nz;
      }
      basins.push({
        x,
        z,
        c,
        s,
        curves,
        minX: Math.min(x, ex, bx) - 14,
        maxX: Math.max(x, ex, bx) + 14,
        minZ: Math.min(z, ez, bz) - 14,
        maxZ: Math.max(z, ez, bz) + 14,
      });
    }
  }
  return (x, z) => {
    let depth = 0;
    for (const b of basins) {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      for (const { px, pz, dx, dz, inv, width } of b.curves) {
        const u = x - px,
          v = z - pz,
          t = Math.max(0, Math.min(1, (u * dx + v * dz) * inv));
        const r = (u - t * dx) ** 2 + (v - t * dz) ** 2;
        if (r > width * width * 1.5) continue;
        const shore = Math.sqrt(r) - width + 0.54 * Math.sin(x * 0.83 + z * 0.45) + 0.47 * Math.cos(z * 0.57);
        depth = Math.min(depth, Math.max(-1.6, shore * 0.54));
      }
      const u = (x - b.x) * b.c - (z - b.z) * b.s,
        v = (x - b.x) * b.s + (z - b.z) * b.c;
      const radius = Math.hypot(u / 5.68, v / 7.17);
      depth = Math.min(depth, Math.max(-1.52, (radius - 1.13) * 3.4));
    }
    if (depth < 0)
      for (const a of foundations) {
        const dx = x - a.x,
          dz = z - a.y;
        if (Math.abs(dx) > 35 || Math.abs(dz) > 35) continue;
        const gap = Math.max(Math.abs(dx * a.c - dz * a.s) - a.w, Math.abs(dz * a.c + dx * a.s) - a.d);
        depth *= Math.min(1, Math.max(0, (gap - 1.4) * 0.55));
      }
    return depth;
  };
}
