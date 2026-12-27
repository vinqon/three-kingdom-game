import * as T from '../vendor/three/three.module.min.js';
import { sites, courtFrame } from './sites.js';

// Two additional roof profiles. The gable has a full-length ridge; the
// eight-sided canopy tapers to a single cap. Both use the local tile shader.
export function roofProfile(octagonal) {
  const p = [],
    count = octagonal ? 8 : 2;
  for (let j = 0; j < count; j++) {
    const point = (u, t) => {
      const lift = t * (0.47 + 0.53 * t);
      if (!octagonal)
        return [u - 0.5, lift + 0.14 * (2 * u - 1) ** 4 * (1 - t) ** 2, (j ? 1 : -1) * 0.5 * (1 - t)];
      const a = ((j + 0.5) * Math.PI) / 4,
        b = a + Math.PI / 4;
      const r = (1 - t) * 0.529;
      return [
        r * (Math.sin(a) * (1 - u) + Math.sin(b) * u),
        lift + 0.155 * (2 * u - 1) ** 4 * (1 - t) ** 3,
        r * (Math.cos(a) * (1 - u) + Math.cos(b) * u),
      ];
    };
    const q = octagonal ? 6 : 16;
    for (let i = 0; i < q; i++)
      for (let k = 0; k < 6; k++) {
        const a = point(i / q, k / 6),
          b = point((i + 1) / q, k / 6),
          c = point(i / q, (k + 1) / 6),
          d = point((i + 1) / q, (k + 1) / 6);
        if (!octagonal && !j) p.push(...b, ...a, ...c, ...b, ...c, ...d);
        else p.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function civicCentre(id, plan, { part, trim, low, illuminate }) {
  const site = sites[id],
    { x: cx, z: cz, s, h } = courtFrame(plan);
  const { color: tile, accent: red } = site;
  const timber = 0x572e20,
    gilt = 0xb79256,
    cream = 0xc4b697,
    slate = 0x837967,
    ink = 0x34261e;
  function piece(k, x, y, z, w, height, d, paint, rot = 0) {
    part(k, cx + x * s, 0.182 + y * h, cz + z * s, w * s, height * h, d * s, paint, rot);
  }
  const box = (...args) => piece(0, ...args);
  const post = (x, y, z, r, height, c) => piece(2, x, y, z, r, height, r, c);
  const small = (x, y, z, w, height, d, paint, rot = 0) =>
    trim.box(cx + x * s, 0.182 + y * h, cz + z * s, w * s, height * h, d * s, paint, rot);
  const toWorld = ([x, y, z]) => [cx + x * s, 0.182 + y * h, cz + z * s];
  const beam = (a, b, width, paint) => trim.beam(toWorld(a), toWorld(b), width * s, paint);
  const lamp = (x, y, z, scale = 1) => {
    const [px, py, pz] = toWorld([x, y, z]);
    trim.lantern(px, py, pz, scale * s);
    illuminate(px, py, pz + 0.12 * s, scale * s * 0.93);
  };
  function tileTop(kind, x, y, z, width, rise, depth, angle = 0) {
    const oct = kind === 'o',
      gable = kind === 'g';
    piece(oct ? 6 : gable ? 5 : 1, x, y, z, width, rise, depth, kind === 's' ? 0x917144 : tile, angle);
    if (oct) {
      post(x, y + rise + 0.1, z, 0.115, 0.36, gilt);
      piece(4, x, y + rise + 0.32, z, 0.146, 0.185, 0.146, gilt);
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) * Math.PI) / 4;
        const curve = (t) => [
          x + Math.sin(a) * width * t * 0.529,
          y + rise * ((1 - t) * (1 - 0.53 * t) + 0.155 * t ** 3) + 0.03,
          z + Math.cos(a) * depth * t * 0.529,
        ];
        for (let j = 0; j < 6; j++) beam(curve(j / 6), curve((j + 1) / 6), 0.047, 0x574f43);
      }
    } else {
      const ridge = width * (gable ? 0.995 : 0.48);
      box(x, y + rise + 0.04, z, ridge, 0.108, 0.13, 0x77644e, angle);
      for (const k of [-1, 1]) {
        const X = x + k * ridge * 0.5 * Math.cos(angle),
          Z = z - k * ridge * 0.5 * Math.sin(angle);
        post(X, y + rise + 0.15, Z, 0.067, 0.29, gilt);
      }
      if (!gable && width >= 3.6 && angle === 0)
        trim.ridge(cx + x * s, 0.182 + y * h, cz + z * s, width * s, rise * h, depth * s);
    }
  }
  function base(x, z, w, d, y, levels, kind) {
    const steps = kind === 't' ? 3 : y > 1.65 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      const a = i / steps,
        b = (i + 1) / steps;
      box(x, (a + b) * y * 0.5, z, w * (0.926 - 0.09 * a), y / steps, d * (0.906 - 0.09 * a), slate);
      box(x, b * y - 0.04, z, w * (0.956 - 0.085 * a), 0.092, d * (0.941 - 0.085 * a), cream);
    }
    if (y < 0.65 || kind === 's') return;
    const n = Math.ceil(y / 0.151),
      width = Math.min(3.6, w * 0.48),
      run = Math.min(1.92, Math.max(0.15, 6.28 - z - d * 0.45));
    const front = z + d * 0.425;
    for (let i = 0; i < n; i++) {
      const climb = (i + 1) / n;
      box(x, climb * y * 0.5, front + run * (1 - climb), width, climb * y, run / n + 0.09, 0xb4a791);
    }
    for (const k of [-1, 1]) {
      const u = x + k * width * 0.54;
      beam([u, 0.41, front + run], [u, y + 0.4, front], 0.045, cream);
      for (let j = 0; j <= 4; j++) post(u, (y * j) / 4 + 0.23, front + run * (1 - j / 4), 0.052, 0.49, cream);
    }
  }
  function roundHall(x, z, y, w, d, total) {
    const r = Math.min(w, d);
    for (let level = 0; level < total; level++) {
      const a = r * (1 - 0.094 * level);
      const tall = 1.69;
      post(x, y + 0.087, z, a * 0.443, 0.174, 0x624330);
      post(x, y + 0.27, z, a * 0.37, 0.16, red);
      post(x, y + 0.94, z, a * 0.293, 1.29, 0x583526);
      for (let j = 0; j < 8; j++) {
        const theta = (j * Math.PI) / 4,
          vx = Math.sin(theta),
          vz = Math.cos(theta),
          u = x + vx * a * 0.353,
          v = z + vz * a * 0.353;
        post(u, y + 0.91, v, 0.073, 1.64, red);
        const angle = theta + Math.PI / 8,
          dx = Math.sin(angle),
          dz = Math.cos(angle);
        for (const k of [0.28, 0.71])
          box(
            x + dx * a * 0.393,
            y + k,
            z + dz * a * 0.393,
            a * 0.331,
            0.059,
            0.061,
            k > 0.3 ? gilt : red,
            angle,
          );
        box(x + dx * a * 0.284, y + 0.97, z + dz * a * 0.284, a * 0.203, 0.77, 0.052, ink, angle);
        for (let k = -2; k <= 2; k++)
          small(
            x + dx * a * 0.393 + k * 0.055 * a * dz,
            y + 0.48,
            z + dz * a * 0.393 - k * 0.055 * a * dx,
            0.035,
            0.437,
            0.037,
            red,
            angle,
          );
        small(u, y + 1.57, v, 0.29, 0.132, 0.33, gilt, theta);
      }
      tileTop('o', x, y + tall, z, a, level === total - 1 ? 1.81 : 1.31, a);
      y += 2.41;
    }
  }
  function hall([x, z, w, d, levels, baseY, kind, turned]) {
    const bridge = kind === 'p' && baseY > 4;
    if (!bridge) base(x, z, w, d, baseY, levels, kind);
    if (kind === 's') {
      const r = Math.min(w, d) * 0.41;
      post(x, baseY + 1.61, z, r, 3.22, 0xb78b55);
      for (let j = 0; j <= 4; j++) post(x, baseY + 0.22 + j * 0.71, z, r + 0.04, 0.106, 0x65482c);
      for (let j = 0; j < 16; j++) {
        const t = (Math.PI * j) / 8;
        post(x + r * Math.cos(t), baseY + 1.58, z + r * Math.sin(t), 0.052, 3.11, 0x68452b);
      }
      tileTop('s', x, baseY + 3.2, z, w, 1.37, d);
      return;
    }
    if (kind === 'o') {
      roundHall(x, z, baseY, w, d, levels);
      return;
    }
    const angle = turned ? Math.PI / 2 : 0;
    const local = (u, y, v) => (turned ? [x + v, y, z - u] : [x + u, y, z + v]);
    const place = (fn, u, y, v, width, height, depth, c) =>
      fn(...local(u, y, v), width, height, depth, c, angle);
    const length = turned ? d : w,
      depth = turned ? w : d;
    const official = kind === 't',
      open = kind === 'p';
    let y = baseY;
    for (let storey = 0; storey < levels; storey++) {
      const wide = length * (1 - 0.105 * storey),
        deep = depth * (1 - 0.102 * storey);
      const aw = wide * 0.773,
        ad = deep * 0.73;
      const tall = official && storey === 0 ? 2.34 : open ? 1.39 : 1.72;
      const bays = Math.max(2, Math.round(aw / 1.23));
      place(box, 0, y + 0.069, 0, wide * 0.868, 0.161, deep * 0.82, timber);
      place(box, 0, y + 0.153, 0, wide * 0.874, 0.045, deep * 0.84, gilt);
      if (!open) {
        place(box, 0, y + tall * 0.52, 0, aw * 0.944, tall - 0.085, ad * 0.878, red);
        place(box, 0, y + 0.31, 0, aw * 0.956, 0.255, ad * 0.92, 0x534338);
        for (const face of [-1, 1]) {
          place(box, 0, y + tall * 0.563, face * ad * 0.449, aw * 0.931, tall * 0.51, 0.058, ink);
          place(box, aw * 0.482 * face, y + tall * 0.54, 0, 0.083, tall * 0.56, ad * 0.74, 0x482b1d);
        }
      }
      for (const face of [-1, 1]) {
        const front = face * ad * 0.49;
        place(
          box,
          0,
          y + tall - 0.119,
          front,
          aw + 0.243,
          0.235,
          0.209,
          site.garden === 'lotus' ? 0x27504b : timber,
        );
        place(small, 0, y + tall - 0.153, front + face * 0.12, aw + 0.23, 0.029, 0.037, gilt);
        for (let i = 0; i <= bays; i++) {
          const u = aw * (i / bays - 0.5);
          const [px, , pz] = local(u, y, front);
          post(px, y + tall * 0.53, pz, official ? 0.114 : 0.079, tall - 0.077, red);
          post(px, y + 0.232, pz, 0.122, 0.168, cream);
          for (let j = 0; j < (low ? 1 : 3); j++)
            place(
              small,
              u,
              y + tall - 0.36 + j * 0.115,
              front,
              0.255 + j * 0.141,
              0.117,
              0.28 + j * 0.125,
              j === 1 ? 0x34504a : 0x804122,
            );
          if (i === bays) continue;
          const centre = u + (aw / bays) * 0.5;
          if (!open)
            for (let k = -2; k <= 2; k++)
              place(
                small,
                centre + ((k * aw) / bays) * 0.167,
                y + tall * 0.545,
                front,
                0.021,
                tall * 0.535,
                0.036,
                0x9c6337,
              );
          if (storey || open || Math.abs(centre) > aw * 0.248) {
            place(small, centre, y + 0.56, front + face * 0.132, aw / bays, 0.058, 0.067, red);
            for (const offset of [-0.35, 0, 0.35])
              place(
                small,
                centre + (offset * aw) / bays,
                y + 0.34,
                front + face * 0.132,
                0.044,
                0.45,
                0.046,
                timber,
              );
          }
        }
        for (const k of [-1, 1]) {
          place(box, k * aw * 0.48, y + 0.58, 0, 0.07, 0.078, ad, red);
          if (face === 1 && !turned && wide > 3.65 && (!storey || storey === levels - 1)) {
            lamp(x + k * aw * 0.44, y + tall * 0.626, z + ad * 0.49 + 0.322, 0.74);
          }
        }
      }
      if (!open && wide > 4.7) {
        for (const side of [-1, 1]) {
          const plane = ad * 0.478 * side;
          for (const leaf of [-1, 1]) {
            place(box, 0.324 * leaf, y + tall * 0.46, plane, 0.614, tall * 0.81, 0.093, 0x8e3926);
            place(small, 0.324 * leaf, y + tall * 0.48, plane + 0.06 * side, 0.622, 0.048, 0.059, 0xb49353);
            for (let k = -2; k <= 2; k++)
              place(
                small,
                leaf * 0.318 + k * 0.101,
                y + tall * 0.694,
                plane + 0.06 * side,
                0.029,
                tall * 0.307,
                0.038,
                0x522f1b,
              );
          }
          place(box, 0, y + tall * 0.869, plane + 0.115 * side, 1.783, 0.427, 0.149, 0x3d2315);
          for (const edge of [-1, 1])
            place(
              small,
              0,
              y + tall * 0.869 + edge * 0.191,
              plane + 0.207 * side,
              1.78,
              0.038,
              0.04,
              0xe8bf7d,
            );
        }
      }
      const rise = open ? 0.81 : official ? 1.53 : 1.17;
      tileTop(kind, x, y + tall, z, wide, rise, deep, angle);
      y += tall + rise * 0.62;
    }
  }
  for (const record of site.halls) hall(record);
  return { box, post, small, beam, lamp, piece };
}
