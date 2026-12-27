import { townscape } from './districts.js';
import { sites } from './sites.js';
import { random } from './land.js';

export function frontage(plan) {
  const [w, d] = plan;
  return { x: Math.max(9.79, w * 0.661), z: d * 0.521 };
}

// Small houses sit on platted lots within the three residential wards.
// The two main streets are reserved for the crowd and formation renderer.
export function lotsFor(id, plan) {
  const [w, d] = plan;
  const seed = random([...id].reduce((n, c) => Math.imul(n, 47) + c.charCodeAt(0), 987));
  const centre = frontage(plan);
  const plots = [];
  function band(x0, x1, z0, z1, sx, sz, vertical = false) {
    const length = vertical ? z1 - z0 : x1 - x0,
      depth = vertical ? x1 - x0 : z1 - z0;
    if (length < 1.86 || depth < 1.33) return;
    const n = Math.max(1, Math.floor(length / (2.13 + seed() * 0.62)));
    const start = vertical ? z0 : x0;
    for (let i = 0; i < n; i++) {
      const span = length / n;
      const along = start + (i + 0.5) * span;
      const a = Math.min(span - 0.11, 3.84),
        b = Math.min(depth - 0.04, 1.72 + seed() * 0.59);
      const across = (vertical ? x0 : z0) + b * 0.5 + seed() * (depth - b);
      const x = sx * (vertical ? across : along),
        z = sz * (vertical ? along : across);
      plots.push({
        x,
        z,
        a,
        b,
        angle: vertical ? Math.PI * 0.5 : 0,
        floors: seed() < 0.23 ? 2 : 1,
        tint: Math.floor(seed() * 5),
      });
    }
  }
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [1, -1],
  ]) {
    const left = 7.37,
      right = w - 1.96;
    band(left, right, 2.43, centre.z - 3.31, sx, sz);
    band(left, right, centre.z + 3.34, d - 1.95, sx, sz);
    band(centre.x + 3.18, right, centre.z - 3.18, centre.z + 3.18, sx, sz, true);
    band(left, centre.x - 3.3, centre.z - 3.17, centre.z + 3.17, sx, sz, true);
    // The small plots beside the central boulevard follow its orientation.
    if (w < 16 && townscape[id][3] === 1) band(3.15, 6.89, d - 5.6, d - 1.97, sx, sz);
  }
  return plots;
}

export function buildWards(id, plan, { part, box, trim, low }) {
  const site = sites[id];
  const [w, d] = plan;
  const oak = 0x57382b,
    cream = 0xcab998;
  const homes = lotsFor(id, plan);
  const shades = [0x4a4f52, site.color, 0x49463e, 0x686457, 0x403c3b];
  function house({ x, z, a, b, angle, floors, tint }, outside = false) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    function put(kind, u, y, v, width, height, depth, color) {
      part(kind, x + c * u + s * v, y, z + c * v - s * u, width, height, depth, color, angle);
    }
    const plinth = outside ? 0.02 : 0.19;
    const wall = a * 0.861,
      h = (outside ? 0.89 : 1.03) * floors;
    const roofBase = h + plinth;
    put(0, 0, plinth + h * 0.5, 0, wall, h, b * 0.83, tint === 3 ? 0x987354 : cream);
    put(0, 0, plinth + 0.095, 0, wall + 0.1, 0.19, b * 0.88, 0x746859);
    put(5, 0, roofBase, 0, a, 0.37 + b * 0.112, b, shades[tint]);
    put(0, 0, roofBase + 0.37 + b * 0.112, 0, a, 0.074, 0.091, 0x88745b);
    for (const face of [-1, 1]) {
      put(0, 0, roofBase - 0.071, face * b * 0.432, wall + 0.12, 0.103, 0.11, oak);
      put(0, 0, roofBase - 0.444, face * b * 0.42, wall * 0.907, 0.431, 0.041, 0x3b2a1e);
      put(0, 0, plinth + 0.36, face * b * 0.425, 0.403, 0.723, 0.067, 0x562e21);
      if (floors === 2) {
        put(0, 0, plinth + 1.03, face * b * 0.438, wall, 0.079, 0.28, oak);
        put(0, 0, plinth + 0.61, face * b * 0.42, wall * 0.92, 0.419, 0.04, 0x452921);
      }
      if (!low)
        for (const k of [-1, 1])
          for (let i = 0; i < 2; i++) {
            const u = wall * k * (i ? 0.47 : 0.15),
              v = face * b * 0.444;
            trim.box(x + u * c + v * s, plinth + h * 0.5, z + v * c - u * s, 0.066, h, 0.073, oak, angle);
          }
    }
  }
  for (const home of homes) house(home);
  for (const home of outerLots(id, plan)) house(home, true);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      if (sx < 0 && sz < 0) continue;
      const x = sx * (w * 0.5 + 2.29),
        z = sz * 2.44;
      const span = w - 8.96;
      if (span > 4) {
        box(x, 0.407, z, span, 0.46, 0.129, 0xb4a287);
        box(x, 0.69, z, span + 0.12, 0.115, 0.178, 0x484037);
        for (const k of [-1, 1]) box(x + k * span * 0.5, 0.535, z, 0.245, 0.728, 0.228, 0x96775d);
      }
    }
}

// Hand-authored exceptions at the curb. These leave space for both
// directions, including the inside and outside files of the returning
// guard. Indices are the site's fixed residential plot numbers.
const streetEnds = {
  xuchang: { 3: [10, 20], 4: [22.5, 20], 5: [23.5, 17.5] },
  wan: { 0: [-9, 20], 1: [-13, 20] },
  xiangyang: { 2: [17.5, -23] },
  hanzhong: { 2: [9.5, 22] },
  jiangling: { 10: [7, 19.5], 11: [15, 19] },
  chengdu: { 3: [16, -25], 4: [14, -22] },
  changsha: { 5: [20, -19.5] },
  jianye: { 3: [25, -23], 4: [23.5, -5], 5: [23.5, 5.5] },
  luoyang: { 3: [10.5, -23], 6: [21.5, -26] },
};
export function outerLots(id, plan) {
  const [w, d] = plan,
    site = sites[id],
    homes = [];
  // Back lanes immediately beyond the walls. The south gate and the
  // upper market approach both stay open. Farmland and docks flank them.
  const smallTown = w < 16 || d < 16;
  const gap = Math.max(7.1, w * 0.46);
  const seed = random(w * 673 + d * 31 + id.charCodeAt(0) * 71);
  const district = site.garden;
  const active = district !== 'pines' && district !== 'stone';
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      if (sx < 0 && sz < 0) continue;
      if (id === 'chaisang' && sx > 0 && sz > 0) continue;
      if (!active && sz > 0 && sx < 0) continue;
      const end = w - 0.3;
      const count = Math.max(1, Math.floor((end - gap) / 2.96));
      const step = (end - gap) / count;
      const openBend = id === 'chengdu' || id === 'jianye' || id === 'changsha';
      const rows = !smallTown && active && sz < 0 && !openBend ? 2 : 1;
      for (let row = 0; row < rows; row++)
        for (let j = 0; j < count; j++) {
          const x = sx * (gap + (j + 0.5) * step),
            z = sz * (d + 3.14 + row * 2.83 + seed() * 0.48);
          // Outside the corners, stepped roofs keep the distant silhouette low.
          homes.push({
            x,
            z,
            a: Math.min(3.38, step - 0.28),
            b: 1.78 + seed() * 0.51,
            angle: 0,
            floors: seed() < 0.17 ? 2 : 1,
            tint: Math.floor(seed() * 5),
          });
        }
    }
  for (const [slot, point] of Object.entries(streetEnds[id] ?? {})) {
    const [x, z] = point;
    homes[slot] = { ...homes[slot], x, z };
  }
  return homes;
}
export function rearCourt(id, plan) {
  const [w, d] = plan;
  // Chaisang's two docks occupy the space to the north-west and south-east.
  if (id === 'chaisang') return [-21, 19.5];
  if (id === 'wujun') return [-23, 18];
  if (id === 'xiangyang') return [-w - 4.46, -d * 0.65];
  if (id === 'jianye' || id === 'wan' || id === 'changsha') return [-w - 4.46, d * 0.65];
  return [-w * 0.61, -d - 4.44];
}
