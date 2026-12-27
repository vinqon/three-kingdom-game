import { gateGuardians } from './guardians.js';
import { marketGate } from './market-gates.js';
import * as T from '../vendor/three/three.module.min.js';
import { random } from './land.js';

// Close-up structures are batched per city. Their bounds, shadows and
// visibility remain independent, so a gate can be detailed on every side.
export function joinery(scene, city, plan, wall, low, uniforms, signAtlas, surfaces) {
  const [w, d, , , , rotation] = plan;
  const group = new T.Group();
  group.position.set(city.position.x, 0, city.position.y);
  group.rotation.y = rotation;
  scene.add(group);
  const obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  const batches = [[], [], []];
  const seed = random(Math.floor(city.position.x * 941 + city.position.y));
  const oak = 0x4f2b19,
    cedar = 0x833722,
    bronze = 0xb08c52,
    slate = 0x424647;
  function put(kind, x, y, z, a, b, c, hex, turn = 0) {
    obj.position.set(x, y, z);
    obj.rotation.set(0, turn, 0);
    obj.scale.set(a, b, c);
    obj.updateMatrix();
    batches[kind].push([obj.matrix.clone(), hex]);
  }
  const box = (...args) => put(0, ...args);
  const pillar = (x, y, z, r, h, tint) => put(1, x, y, z, r, h, r, tint);
  function beam(start, end, r, tint, kind = 1) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.set(r, a.distanceTo(b) + 0.008, r);
    obj.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    obj.updateMatrix();
    batches[kind].push([obj.matrix.clone(), tint]);
  }
  function ridge(x, y, z, a, b, c) {
    const gateRoof = x === 0 && Math.abs(z) === d && a > 6;
    if (gateRoof) {
      // Sweep the ridge ends back over the roof with a thinner inner curl.
      // Small bronze bells below the four eaves break up the straight fascia.
      for (const side of [-1, 1]) {
        const tip = x + a * 0.244 * side;
        for (let k = 0; k < 7; k++) {
          const bend = (t) => [
            tip + side * (0.09 * Math.sin(t * 4.56) - t * 0.16),
            y + b + 0.14 + 0.365 * Math.sin(t * 1.96),
            z,
          ];
          beam(bend(k / 7), bend((k + 1) / 7), 0.11 - k * 0.012, k < 5 ? slate : bronze);
        }
        for (const back of [-1, 1]) {
          const end = x + side * a * 0.481,
            edge = z + back * c * 0.484,
            lip = y + 0.215 * b;
          pillar(end, lip - 0.24, edge, 0.012, 0.52, bronze);
          put(2, end, lip - 0.524, edge, 0.078, 0.105, 0.078, 0x8a632b);
          pillar(end, lip - 0.59, edge, 0.092, 0.034, bronze);
          pillar(end, lip - 0.69, edge, 0.008, 0.2, oak);
          put(2, end, lip - 0.802, edge, 0.034, 0.074, 0.031, bronze);
          for (let j = 1; j <= 4; j++) {
            const t = j * 0.086;
            const u = end - side * t * a * 0.36,
              v = edge - back * t * c * 0.54;
            const base = y + b * (0.32 * (1 - t) ** 4 + t * (0.58 + 0.42 * t)) + 0.11;
            put(2, u, base, v, 0.052, 0.093, 0.055, slate);
            beam([u, base, v], [u + 0.046 * side, base + 0.1, v + 0.045 * back], 0.034, bronze);
          }
        }
      }
    }
    const divisions = low ? 8 : 14;
    for (const side of [-1, 1]) {
      const end = [x + a * 0.23 * side, y + b + 0.06, z];
      beam([x, y + b + 0.06, z], end, 0.101, slate);
      beam(end, [x + a * 0.264 * side, y + b + 0.19, z], 0.096, slate);
      beam([x + a * 0.263 * side, y + b + 0.17, z], [x + a * 0.247 * side, y + b + 0.42, z], 0.066, bronze);
      for (const flank of [-1, 1]) {
        const curve = (t) => [
          x + a * flank * (0.2 + 0.302 * t),
          y + b * ((1 - t) * (1 - 0.42 * t) + 0.32 * t ** 4) + 0.045,
          z + c * side * 0.503 * t,
        ];
        for (let j = 0; j < divisions; j++)
          beam(curve(j / divisions), curve((j + 1) / divisions), 0.082, slate);
        const edge = curve(1);
        beam(edge, [edge[0] + flank * 0.13, edge[1] + 0.17, edge[2] + side * 0.07], 0.053, bronze);
      }
      const n = Math.max(12, Math.round(a * 5.6));
      for (let j = 0; j <= n; j++) {
        const fraction = (j / n - 0.5) * 2,
          px = x + a * 0.492 * fraction,
          elevation = y + 0.3 * b * fraction ** 4;
        beam(
          [px, elevation - 0.025, z + c * 0.5 * side],
          [px, elevation + 0.087, z + c * 0.431 * side],
          0.054,
          0x494746,
        );
        if (!low)
          beam(
            [px, elevation - 0.024, z + c * 0.51 * side],
            [px, elevation - 0.024, z + c * 0.496 * side],
            0.044,
            0x887258,
          );
      }
    }
  }
  function lantern(x, y, z, scale) {
    const s = scale;
    pillar(x, y + 0.38 * s, z, 0.012 * s, 0.46 * s, oak);
    put(2, x, y, z, 0.173 * s, 0.243 * s, 0.173 * s, 0xc53913);
    for (const side of [-1, 1]) {
      pillar(x, y + 0.221 * s * side, z, 0.098 * s, 0.063 * s, bronze);
      pillar(x, y + 0.157 * s * side, z, 0.14 * s, 0.013 * s, 0x622f1a);
    }
    for (let j = 0; j < 6; j++) {
      const angle = (j * Math.PI) / 3;
      const dx = Math.sin(angle) * s,
        dz = Math.cos(angle) * s;
      beam(
        [x + dx * 0.1, y + 0.218 * s, z + dz * 0.1],
        [x + dx * 0.179, y, z + dz * 0.179],
        0.007 * s,
        0x672612,
      );
      beam(
        [x + dx * 0.179, y, z + dz * 0.179],
        [x + dx * 0.1, y - 0.218 * s, z + dz * 0.1],
        0.007 * s,
        0x672612,
      );
    }
    pillar(x, y - 0.34 * s, z, 0.033 * s, 0.2 * s, cedar);
  }
  function balcony(x, y, z, width, depth) {
    for (const s of [-1, 1]) {
      const face = z + s * (depth * 0.5 + 0.233);
      for (let i = -2; i <= 2; i++) {
        const px = x + i * width * 0.218;
        pillar(px, y + 0.9, face, 0.094, 1.8, cedar);
        for (const h of [0.18, 1.53]) {
          pillar(px, y + h, face, 0.121, 0.088, 0x64311b);
          pillar(px, y + h + 0.055, face, 0.114, 0.024, bronze);
        }
        for (let k = 0; k < 3; k++) {
          box(
            px,
            y + 1.62 + k * 0.113,
            face,
            0.29 + k * 0.17,
            0.115,
            0.32 + k * 0.14,
            k === 1 ? 0x4d5848 : oak,
          );
          box(px, y + 1.663 + k * 0.119, face, 0.35 + k * 0.17, 0.029, 0.37 + k * 0.14, bronze);
        }
        if (i === 2) continue;
        const bay = px + width * 0.109;
        for (let k = 0; k < 5; k++) {
          box(bay + (k - 2) * width * 0.035, y + 1.07, face - 0.102 * s, 0.017, 0.95, 0.039, 0x673525);
        }
        for (let k = 0; k < 3; k++)
          box(bay, y + 0.77 + k * 0.31, face - 0.1 * s, width * 0.19, 0.022, 0.039, oak);
      }
      box(x, y + 1.53, face, width + 0.25, 0.12, 0.18, 0x2d4741);
      box(x, y + 1.49, face + s * 0.095, width + 0.23, 0.025, 0.024, bronze);
      for (const k of [-1, 1]) lantern(x + k * width * 0.45, y + 1.15, face + 0.385 * s, 1);
    }
  }
  function gate() {
    for (const side of [-1, 1]) {
      const z = d * side;
      for (const k of [-1, 1]) {
        const x = 2.46 * k;
        box(x, wall * 0.5, z + 1.14 * side, 0.36, wall, 0.4, oak);
        box(x, wall * 0.48, z + 1.34 * side, 0.19, wall * 0.91, 0.077, cedar);
        for (let j = 0; j < 4; j++) {
          box(x, 0.34 + j * 0.6, z + 1.35 * side, 0.42, 0.07, 0.127, 0x443830);
          put(2, x, 0.34 + j * 0.6, z + 1.42 * side, 0.053, 0.052, 0.046, bronze);
        }
        for (let j = 0; j < 3; j++)
          box(x, wall - 0.24 + j * 0.12, z + 1.3 * side, 0.61 + j * 0.22, 0.129, 0.54 + j * 0.12, oak);
        lantern(k * 2.94, wall - 0.89, z + 1.66 * side, 1.58);
        const foot = k * 3.69,
          plinth = z + 1.43 * side;
        box(foot, 0.094, plinth, 1.08, 0.183, 1.11, 0x736950);
        box(foot, 0.211, plinth, 0.955, 0.067, 1.016, 0xa0947f);
        box(foot, 0.318, plinth, 0.799, 0.172, 0.928, 0x675c46);
        box(foot, 0.416, plinth, 0.894, 0.045, 0.96, 0x554735);
        box(foot, 0.489, plinth, 0.976, 0.113, 1.028, 0x988670);
        for (let n = -2; n <= 2; n++)
          box(foot + n * 0.145, 0.314, plinth + side * 0.468, 0.083, 0.075, 0.018, 0xb39b74, Math.PI / 4);
      }
      box(0, wall - 0.105, z + 1.44 * side, 5.48, 0.18, 0.32, oak);
      box(0, wall - 0.17, z + 1.62 * side, 5.48, 0.04, 0.059, bronze);
      for (let j = -7; j <= 7; j++)
        if (Math.abs(j) > 3) {
          box(j * 0.39, wall + 0.23, z + 1.62 * side, 0.265, 0.29, 0.2, 0x493324);
          box(j * 0.39, wall + 0.22, z + 1.737 * side, 0.18, 0.17, 0.04, 0xe1ab5e);
          box(j * 0.39, wall + 0.22, z + 1.768 * side, 0.13, 0.122, 0.038, 0x274039);
        }
    }
  }
  const cloth = [],
    signs = [];
  const awningDyes = [0x913c2c, 0xb89a62, 0x355853, 0x7b492f, 0x425568, 0xa25e30];
  function market(x, z, side, style) {
    const top = 1.18 + seed() * 0.12;
    const front = x + side * 1.27,
      edge = x + side * 1.03;
    const tint = awningDyes[style];
    const theme = style % 6;
    for (const k of [-1, 1]) {
      const end = z + k * 1.09;
      pillar(front, 0.666, end, 0.028, 0.959, oak);
      pillar(x, top * 0.5 + 0.11, end, 0.031, top - 0.14, oak);
      beam([x, top, end], [front, 1.012, end], 0.028, oak);
      box(edge, 0.285, z + k * 0.899, 0.35, 0.18, 0.084, oak);
    }
    box(front, 1.002, z, 0.061, 0.049, 2.34, oak);
    box(edge, 0.385, z, 0.43, 0.047, 2.04, 0x7c5534);
    for (let k = 0; k < 9; k++)
      box(edge + 0.185 * side, 0.277, z + (k - 4) * 0.218, 0.028, 0.146, 0.211, k % 3 ? 0x684529 : 0x775034);
    cloth.push({ x, z, side, top, front, tint, style });
    const jar = (a, b, y, r, h, tone) => {
      put(2, a, y + h * 0.43, b, r, h * 0.45, r, tone);
      pillar(a, y + h * 0.82, b, r * 0.61, h * 0.28, tone);
      pillar(a, y + h * 0.981, b, r * 0.73, h * 0.073, 0xc2a072);
      pillar(a, y + h * 1.025, b, r * 0.59, 0.005, 0x291e17);
    };
    function basket(a, b, y, r) {
      pillar(a, y + 0.049, b, r, 0.092, 0x8a5529);
      for (const v of [0.01, 0.035, 0.06, 0.089]) pillar(a, y + v, b, r + 0.006, 0.009, 0xd39e59);
      for (let j = 0; j < 8; j++) {
        const angle = (j * Math.PI) / 4;
        pillar(a + r * Math.cos(angle), y + 0.049, b + r * Math.sin(angle), 0.005, 0.09, 0x55351c);
      }
    }
    for (let k = 0; k < 5; k++) {
      const u = z + (k - 2) * 0.384;
      const h = 0.411;
      if (k === 2) continue;
      if (theme === 2 || theme === 5) {
        for (let j = 0; j < 3; j++) {
          const a = edge + side * (j - 1) * 0.124;
          const b = u + seed() * 0.086;
          const c = [0x944026, 0x7c8a80, 0xaf815c, 0x622d16, 0xb4a281][(j + k + style) % 5];
          jar(a, b, h, 0.051, 0.097 + seed() * 0.071, c);
        }
      } else if (theme === 3) {
        for (let j = 0; j < 3; j++) {
          const a = edge + side * (j - 1) * 0.116;
          const dye = [0xb16746, 0xe2c894, 0x51646b, 0x846343][(j + style + k) % 4];
          beam([a, h + 0.053, u - 0.131], [a, h + 0.053, u + 0.131], 0.051, dye);
          beam([a, h + 0.053, u - 0.04], [a, h + 0.053, u - 0.014], 0.053, 0xd9b478);
          if (j < 2)
            beam(
              [a + side * 0.058, h + 0.14, u - 0.128],
              [a + side * 0.058, h + 0.14, u + 0.128],
              0.048,
              dye,
            );
        }
      } else {
        basket(edge, u, h, 0.161);
        const produce = [0xe78d26, 0xa83620, 0x98a046, 0xb8ac7a, 0x686635, 0xab6033][(theme + k) % 6];
        for (let j = 0; j < (low ? 9 : 18); j++) {
          const angle = j * 2.39996;
          const r = 0.137 * Math.sqrt(j / 18);
          const s = 0.023 + seed() * 0.012;
          put(
            2,
            edge + Math.sin(angle) * r,
            h + 0.134 - r * 0.38 + seed() * 0.016,
            u + Math.cos(angle) * r,
            s,
            s * 0.92,
            s,
            produce,
          );
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const a = edge - side * (0.12 + k * 0.181),
        b = z + 1.206;
      if (k === 2) basket(a, b, 0.201, 0.15);
      else jar(a, b, 0.202, 0.084 + seed() * 0.042, 0.234 + seed() * 0.14, k === 0 ? 0x723c28 : 0xa17245);
    }
    // Counter scales, shallow bowls and a rustic plank rack behind the seller.
    const tray = edge + side * 0.026;
    pillar(tray, 0.423, z, 0.124, 0.016, 0x9b713b);
    pillar(tray, 0.44, z, 0.106, 0.024, 0x583d24);
    for (let q = 0; q < 5; q++)
      put(
        2,
        tray + 0.08 * Math.cos(q * 1.25),
        0.457,
        z + 0.08 * Math.sin(q * 1.25),
        0.025,
        0.017,
        0.025,
        0xb9934b,
      );
    for (const level of [0.46, 0.74, 0.98]) {
      box(x + 0.186 * side, level, z, 0.244, 0.042, 2.04, 0x5c321d);
      for (let k = -3; k <= 3; k++) {
        const z0 = z + k * 0.274;
        if (style === 3) {
          const dye = [0x923421, 0xc99a5a, 0x44677a, 0x7e805f][(k + 3) % 4];
          for (let l = 0; l < 3; l++)
            box(x + 0.213 * side, level + 0.047 + l * 0.049, z0, 0.185, 0.043, 0.205, dye);
        } else
          jar(
            x + 0.216 * side,
            z0,
            level + 0.023,
            0.061,
            0.119 + seed() * 0.072,
            seed() > 0.52 ? 0x995338 : 0x739285,
          );
      }
    }
    const poleY = 1.46;
    beam([x, poleY, z + 0.957], [front + 0.39 * side, poleY, z + 0.957], 0.018, oak);
    pillar(front, poleY - 0.18, z + 0.957, 0.017, 0.45, oak);
    pillar(front, 0.965, z + 1.107, 0.005, 0.135, oak);
    signs.push({ x: front + side * 0.215, y: poleY - 0.366, z: z + 0.957, style, side });
    for (let k = 0; k < 5; k++) {
      const u = z - 0.88 + k * 0.422;
      const c = [0x783422, 0xb58248, 0x3c4e42, 0x8b7560][(k + style) % 4];
      box(x + 0.12 * side, 0.81, u, 0.054, 0.67, 0.388, c);
      box(x + 0.159 * side, 0.524, u, 0.023, 0.033, 0.378, 0xd1a269);
    }
  }
  function streetscape() {
    const vertices = [],
      colors = [],
      indices = [],
      flow = [],
      texcoords = [];
    const tone = new T.Color();
    function fabricPoint(x, y, z, tint, wind, u, v) {
      vertices.push(x, y, z);
      tone.setHex(tint);
      colors.push(tone.r, tone.g, tone.b);
      flow.push(wind);
      texcoords.push(u, v);
    }
    for (const { x, z, side, top, front, tint, style } of cloth) {
      for (let k = 0; k < 19; k++) {
        for (let m = 0; m < 9; m++) {
          const a = Math.min(1, m / 6),
            b = k / 18,
            valance = m > 6;
          const u = x + (front - x) * a + side * (m > 6 ? 0.022 : 0.0);
          const y =
            top * (1 - a) +
            1.039 * a -
            0.114 * Math.sin(a * Math.PI) * (0.36 + 0.64 * Math.sin(Math.PI * b)) +
            0.012 * Math.sin(b * 39) -
            Math.max(0, m - 6) * 0.075;
          const start = vertices.length / 3;
          const dye = m === 7 ? 0xd4b47e : style === 1 && k % 4 < 2 ? 0x987551 : tint;
          fabricPoint(
            u,
            y,
            z + (b - 0.5) * 2.39,
            dye,
            valance ? (m - 6) * 0.018 : 0.014 * Math.sin(Math.PI * a),
            a * 6,
            b * 12,
          );
          if (m && k) indices.push(start - 10, start - 1, start, start - 10, start, start - 9);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(texcoords, 2));
    geo.setAttribute('flutter', new T.Float32BufferAttribute(flow, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const textile = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: T.DoubleSide });
    textile.onBeforeCompile = (s) => {
      s.uniforms.wind = uniforms.breeze;
      s.vertexShader =
        'attribute float flutter; uniform float wind; varying vec2 thread;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        thread=uv;
        transformed.x+=flutter*sin(position.z*5.7+wind*2.9);
        transformed.y+=flutter*.37*sin(position.z*9.8+wind*3.4);
      `,
        );
      s.fragmentShader =
        'varying vec2 thread;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float grain=fract(sin(dot(floor(thread*29.),vec2(73.612,93.173)))*4144.);
        diffuseColor.rgb*=.84+.18*grain+.091*cos(thread.y*4.63)+.062*sin(thread.y*14.81);
      `,
        );
    };
    const canopy = new T.Mesh(geo, textile);
    canopy.castShadow = canopy.receiveShadow = true;
    group.add(canopy);
    // Split a single shared calligraphy atlas across the shop pennants.
    const xyz = [],
      uv = [],
      tri = [];
    for (const { x, y, z, style } of signs) {
      const i = xyz.length / 3;
      for (let k = 0; k <= 8; k++)
        for (let side = 0; side < 2; side++) {
          const v = k / 8;
          xyz.push(x + (side - 0.5) * 0.296, y + 0.347 - v * 0.694, z + 0.012 * Math.sin(v * 10));
          uv.push((style + 0.01 + side * 0.98) / 6, 1 - v);
          const j = i + k * 2;
          if (k && side) tri.push(j - 2, j, j + 1, j - 2, j + 1, j - 1);
        }
    }
    const banners = new T.BufferGeometry();
    banners.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    banners.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    banners.setIndex(tri);
    banners.computeVertexNormals();
    const silk = new T.MeshLambertMaterial({ map: signAtlas, side: T.DoubleSide });
    silk.onBeforeCompile = (s) => {
      s.uniforms.wind = uniforms.breeze;
      s.vertexShader =
        'uniform float wind;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float t=1.-uv.y;
        transformed.z+=t*(.066*sin(5.*t-wind*2.55+position.x)+.032*sin(13.*t-wind*4.6));
        transformed.x+=t*.030*cos(wind*1.69+position.z);
      `,
        );
    };
    const pennants = new T.Mesh(banners, silk);
    pennants.castShadow = true;
    group.add(pennants);
  }
  // Rope length and sag are evaluated in local space. All pendants hang
  // from the same curve; a shared clock drives firelight and the tassels.
  function marketLights() {
    const bulbs = [];
    const wire = (x, z) => (z > 8 ? 2.49 : 2.17) + 0.029 * x * x + 0.036 * Math.sin(z);
    for (const z of [6.73, d < 16 ? 8.92 : 9.65]) {
      for (const s of [-1, 1]) {
        const a = s * 2.68;
        const top = wire(a, z);
        pillar(a, (top + 0.188) * 0.5, z, 0.035, top - 0.188, oak);
        box(a, wire(a, z) - 0.085, z, 0.21, 0.082, 0.11, cedar);
        pillar(a, wire(a, z), z, 0.067, 0.16, bronze);
        beam([a, top - 0.42, z], [s * 2.27, top - 0.094, z], 0.022, oak);
      }
      for (let j = -15; j < 15; j++) {
        const a = j * 0.18;
        beam([a, wire(a, z), z], [a + 0.18, wire(a + 0.18, z), z], 0.0085, 0x372716);
      }
      for (let j = -3; j <= 3; j++) {
        if (j === 0) continue;
        const x = j * 0.732,
          y = wire(x, z) - 0.176;
        const radius = 0.081 + seed() * 0.016;
        const height = radius * 1.44;
        pillar(x, y + height + 0.031, z, 0.005, 0.088, oak);
        for (const sign of [-1, 1]) pillar(x, y + height * sign, z, radius * 0.69, 0.017, 0x4f2415);
        pillar(x, y - height - 0.053, z, 0.014, 0.11, 0xb44a1e);
        pillar(x, y - height - 0.02, z, 0.021, 0.026, bronze);
        bulbs.push({ x, y, z, radius, height });
      }
    }
    for (const { front, z } of cloth)
      bulbs.push({ x: front, y: 0.839, z: z + 1.107, radius: 0.056, height: 0.077 });
    const silk = new T.MeshStandardMaterial({
      color: 0xcc3410,
      emissive: 0xff6b1f,
      emissiveIntensity: 1.2,
      roughness: 0.75,
    });
    silk.onBeforeCompile = (s) => {
      s.uniforms.night = uniforms.blue;
      s.uniforms.clock = uniforms.breeze;
      s.vertexShader =
        'varying float wick;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        wick=instanceMatrix[3].x*3.6+instanceMatrix[3].z;
      `,
        );
      s.fragmentShader =
        'uniform float night,clock;varying float wick;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        float band=1.-.68*smoothstep(.41,.49,abs(fract(vUv.y*9.)-.5));
        float rib=1.-.43*smoothstep(.4,.49,abs(fract(vUv.x*13.)-.5));
        float center=pow(max(.0,sin(vUv.y*3.14159)),1.27);
        float light=band*rib*center*(.42+night*1.88)*(.92+.08*sin(clock*3.14+wick));
        totalEmissiveRadiance*=light;
        diffuseColor.rgb*=band*rib;
      `,
        );
    };
    silk.defines = { USE_UV: '' };
    const lanterns = new T.InstancedMesh(new T.SphereGeometry(1, 18, 16), silk, bulbs.length);
    const glow = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        uniforms: { night: uniforms.blue },
        vertexShader: `varying vec2 xy;
        void main(){xy=2.*uv-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.z+=.107;p.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
        fragmentShader: `varying vec2 xy;uniform float night;
      void main(){float a=pow(max(0.,1.-length(xy)),2.8);
        gl_FragColor=vec4(1.,.24,.025,a*(.12+.49*night));}`,
      }),
      bulbs.length,
    );
    const m = new T.Matrix4();
    bulbs.forEach(({ x, y, z, radius, height }, i) => {
      lanterns.setMatrixAt(i, m.makeScale(radius, height, radius).setPosition(x, y, z));
      glow.setMatrixAt(i, m.makeScale(radius * 8.8, radius * 8.8, 1).setPosition(x, y, z));
    });
    glow.frustumCulled = false;
    glow.renderOrder = 3;
    group.add(lanterns, glow);
  }

  function finish() {
    gate();
    const guardians = gateGuardians(group, d, low, surfaces);
    streetscape();
    marketLights();
    marketGate(city, group, { box, pillar, beam, lantern }, uniforms, surfaces);
    const shapes = [
      new T.BoxGeometry(),
      new T.CylinderGeometry(1, 1, 1, low ? 6 : 9),
      new T.SphereGeometry(1, 9, 7),
    ];
    for (let i = 0; i < shapes.length; i++) {
      const geo = shapes[i];
      const items = batches[i];
      const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.73 }), items.length);
      items.forEach(([matrix, tint], j) => {
        mesh.setMatrixAt(j, matrix);
        mesh.setColorAt(j, new T.Color(tint));
      });
      if (i < 2) {
        mesh.material.map = surfaces.load('rough_wood_Diffuse');
        mesh.material.color.setRGB(1.97, 2.05, 2.17);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return (eye) => {
      const range = (eye.x - group.position.x) ** 2 + (eye.z - group.position.z) ** 2 + eye.y ** 2;
      group.visible = range < (low ? 63 : 94) ** 2;
      guardians.visible = range < (low ? 52 : 59) ** 2;
    };
  }
  return { ridge, balcony, market, finish, box, beam, lantern };
}

export function shopSigns() {
  const canvas = document.createElement('canvas');
  canvas.width = 6 * 192;
  canvas.height = 448;
  const c = canvas.getContext('2d');
  const labels = ['果行', '米穀', '酒肆', '錦坊', '茶舍', '陶坊'];
  const pigments = ['#853128', '#b38143', '#264942', '#753830', '#335062', '#a86937'];
  const noise = random(341);
  for (let j = 0; j < 6; j++) {
    c.save();
    c.translate(j * 192, 0);
    c.fillStyle = pigments[j];
    c.fillRect(0, 0, 192, 448);
    c.strokeStyle = '#efd5a0';
    c.lineWidth = 6;
    c.strokeRect(9, 9, 174, 430);
    c.lineWidth = 2;
    c.strokeRect(18, 18, 156, 412);
    c.fillStyle = '#f7e4b6';
    c.font = 'bold 123px "Kaiti SC","STKaiti","Songti SC",serif';
    c.textAlign = 'center';
    c.fillText(labels[j][0], 96, 189);
    c.fillText(labels[j][1], 96, 335);
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = noise() > 0.5 ? '#180d0725' : '#fff6ce16';
      c.fillRect(noise() * 192, noise() * 448, 2, 1.65);
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
