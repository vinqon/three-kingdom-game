import { willows } from './willows.js';
import * as T from '../vendor/three/three.module.min.js';

// Reeds and exposed cobbles grow in clumps on the sloped riverbank.
// No route endpoints are moved; only the ground height is sampled.
export function riparian(scene, low, air, height, noise, random, reserved, surfaces, clearView) {
  // Grow a broken fringe around the drawn water contour, not the
  // analytical river centre. Include inlets, lakes and the ocean coast.
  const clusters = new Map();
  for (let x = 2; x < 1005; x += low ? 2.1 : 1.43)
    for (let z = 17; z < 726; z += low ? 2.1 : 1.43) {
      if (height(x, z) > -0.026 || height(x, z) < -1.07 || reserved(x, z)) continue;
      const habitat = noise(x * 0.12, z * 0.12);
      if (habitat < 0.23) continue;
      for (let i = 0; i < (low ? 5 : 10); i++) {
        const px = x + random() * 3.4 - 1.7,
          pz = z + random() * 3.4 - 1.7,
          py = height(px, pz);
        if (py < -0.78 || py > 0.07 || reserved(px, pz)) continue;
        const key = Math.floor(px / 54) + Math.floor(pz / 54) * 24;
        if (!clusters.has(key)) clusters.set(key, { x: px, z: pz, pebbles: [], clumps: [] });
        const area = clusters.get(key);
        const r = random() ** 2;
        if (i % 3 === 0 || habitat < 0.42) {
          const size = 0.044 + r * 0.52;
          area.pebbles.push([px, py - size * 0.22, pz, size, r]);
        } else if (py > -0.63) {
          area.clumps.push([px, py - 0.069, pz, (0.17 + r * 0.52) * (0.43 + 0.84 * habitat), r]);
        }
      }
    }
  const reed = new T.BufferGeometry(),
    xyz = [],
    tone = [];
  for (let i = 0; i < (low ? 6 : 13); i++) {
    const angle = random() * Math.PI * 2,
      length = 0.39 + random() * 0.64;
    const dx = Math.cos(angle),
      dz = Math.sin(angle),
      width = 0.009 + random() * 0.019;
    const r = random() * 0.26;
    for (let j = 0; j < 3; j++) {
      const point = (t, s) => {
        const x = dx * (r + t * t * 0.23) - dz * s * width * (1 - t * 0.86);
        const z = dz * (r + t * t * 0.23) + dx * s * width * (1 - t * 0.86);
        xyz.push(x, length * t, z);
        tone.push(0.24 + t * 0.44, 0.27 + t * 0.39, 0.08 + t * 0.2);
      };
      const t = j / 3,
        v = (j + 1) / 3;
      point(t, -1);
      point(v, -1);
      point(t, 1);
      point(t, 1);
      point(v, -1);
      point(v, 1);
    }
  }
  reed.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  reed.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
  reed.computeVertexNormals();
  const grass = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true });
  grass.onBeforeCompile = (s) => {
    s.uniforms.wind = air.breeze;
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float bend=wind*2.4+instanceMatrix[3].x*1.7+instanceMatrix[3].z*.52;
      transformed.x+=position.y*position.y*(sin(bend)*.12+.08);
    `,
      );
  };
  const instances = (points, shape, material, stone) => {
    const mesh = new T.InstancedMesh(shape, material, points.length);
    const ob = new T.Object3D(),
      color = new T.Color();
    points.forEach(([x, y, z, s, r], i) => {
      ob.position.set(x, y, z);
      ob.rotation.set(stone ? r * 0.54 : 0, i * 7.3, stone ? r * 0.36 : 0);
      ob.scale.set(s, stone ? s * 0.62 : s, s * (0.73 + 0.5 * r));
      ob.updateMatrix();
      mesh.setMatrixAt(i, ob.matrix);
      color.setHex(stone ? 0x807a67 : 0xa5ab63).multiplyScalar(0.47 + r * 0.91);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = stone && !low;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const rock = new T.IcosahedronGeometry(1, 1);
  const coords = rock.attributes.position;
  for (let k = 0; k < coords.count; k++) {
    const x = coords.getX(k),
      y = coords.getY(k),
      z = coords.getZ(k);
    const r = 0.85 + 0.33 * noise(x * 3 + z, y * 4);
    coords.setXYZ(k, x * r, y * r, z * r);
  }
  rock.computeVertexNormals();
  const finish = new T.MeshStandardMaterial({
    roughness: 0.85,
    map: surfaces.load('japanese_stone_wall_Diffuse'),
  });
  const groups = [];
  for (const { x, z, clumps, pebbles } of clusters.values()) {
    const items = [];
    if (clumps.length) items.push(instances(clumps, reed, grass, false));
    if (pebbles.length) items.push(instances(pebbles, rock, finish, true));
    groups.push({ x, z, items });
  }
  const trees = [];
  for (const { x, z, pebbles } of clusters.values()) {
    if (!pebbles.length) continue;
    for (let j = 0; j < (low ? 2 : 4); j++) {
      const [u, , v] = pebbles[Math.floor(random() * pebbles.length)];
      const y = height(u, v);
      if (
        y < -0.26 ||
        Math.hypot(x - u, z - v) < 0.5 ||
        reserved(u - 3, v) ||
        reserved(u + 3, v) ||
        reserved(u, v - 3) ||
        reserved(u, v + 3)
      )
        continue;
      if (trees.some(([a, , b]) => (a - u) ** 2 + (b - v) ** 2 < 14)) continue;
      trees.push([u, y, v, 0.62 + random() * 0.79]);
    }
  }
  const fringe = willows(
    scene,
    trees.filter(([x, , z]) => clearView(x, z)),
    random,
    low,
    air,
    surfaces,
  );
  return (focus, dist) => {
    fringe(dist);
    for (const { x, z, items } of groups) {
      const visible = dist < 154 && Math.hypot(focus.x - x, focus.z - z) < (low ? 90 : 127) + dist * 0.46;
      for (const mesh of items) mesh.visible = visible;
    }
  };
}
