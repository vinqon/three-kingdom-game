import { growBeard } from './groom.js';
import { dressUniform, fabric } from './wardrobe.js';
import * as T from '../vendor/three/three.module.min.js';

// Sculpting coordinates in centimetres. The same proportions and joint
// pivots are used in every level of detail. A 176 cm adult stands .48 units.
const unit = 0.00273;
const CLOTH = 1,
  METAL = 2,
  LEATHER = 3,
  SKIN = 4,
  FACE = 5,
  TRIM = 6,
  HAIR = 7,
  SILK = 8,
  EYE = 9,
  MOUTH = 10;
const ink = 0x251e19,
  brass = 0xb29157,
  hide = 0x563929,
  iron = 0x465053,
  skin = 0xb77a58;
export function costume(level, portrait, resident = -1, style = 'guard') {
  const wrapped = style === 'wrapped',
    padded = style === 'coat',
    featured = style === 'mantle';
  const points = [],
    colors = [],
    parts = [],
    uvs = [],
    triangles = [],
    morphs = [];
  const rich = level === 2,
    standard = level > 0;
  const segments = rich ? 30 : standard ? 14 : 8;
  const color = new T.Color();
  function vertex(x, y, z, u, v, joint, material, hex) {
    points.push(x * unit, y * unit, z * unit);
    uvs.push(u, v);
    parts.push(joint, material);
    color.setHex(hex);
    colors.push(color.r, color.g, color.b);
    morphs.push(0, 0, 0, -1);
  }
  // Each horizontal section defines height, half-width, half-depth and
  // optional offsets. Irregular sections keep folded cloth off the body.
  function loft(x, z, sections, joint, material, hex, n = segments, fold = 0, arc = 2 * Math.PI, turn = 0) {
    const first = points.length / 3;
    sections.forEach(([y, w, d, dx = 0, dz = 0], row) => {
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * arc + turn;
        const ripple = 1 + fold * (Math.cos(a * 7 + y * 0.024) * 0.68 + Math.sin(a * 11 - y * 0.106) * 0.32);
        const sx = x + dx + Math.sin(a) * w * ripple,
          sz = z + dz + Math.cos(a) * d * ripple;
        vertex(sx, y, sz, k / n, y, joint, material, hex);
        if (k === 0 || row === 0) continue;
        const i = first + row * (n + 1) + k;
        triangles.push(i - n - 2, i - n - 1, i, i - n - 2, i, i - 1);
      }
    });
  }
  function patch(width, height, position, joint, mat, hex) {
    // Separate back-face vertices avoid cancelling the front surface normal.
    for (const reverse of [false, true]) {
      for (let j = 0; j <= height; j++)
        for (let i = 0; i <= width; i++) {
          const u = i / width,
            v = j / height;
          const [x, y, z] = position(u, v);
          vertex(x, y, z, u, v, joint, mat, hex);
          if (!i || !j) continue;
          const k = points.length / 3 - 1;
          if (reverse) triangles.push(k, k - 1, k - width - 2, k - width - 1, k, k - width - 2);
          else triangles.push(k - width - 2, k - 1, k, k - width - 2, k, k - width - 1);
        }
    }
  }
  function oval(x, y, z, w, h, d, joint, material, hex, n = standard ? 8 : 5) {
    const steps = n >= 20 ? 13 : n > 8 ? 7 : 4;
    const rows = [];
    for (let k = 0; k <= steps; k++) {
      const a = Math.PI * (k / steps - 0.5);
      rows.push([y + Math.sin(a) * h, Math.cos(a) * w, Math.cos(a) * d]);
    }
    loft(x, z, rows, joint, material, hex, n);
  }
  function line(a, b, r, joint, material, hex, n = 6) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const tangent = end.clone().sub(start).normalize();
    const axis = new T.Vector3(0, 0, 1);
    if (Math.abs(tangent.z) > 0.88) axis.set(1, 0, 0);
    const x = axis.cross(tangent).normalize(),
      z = x.clone().cross(tangent).normalize();
    const first = points.length / 3;
    for (const center of [start, end])
      for (let k = 0; k <= n; k++) {
        const theta = (k / n) * Math.PI * 2;
        const pos = center
          .clone()
          .addScaledVector(x, Math.sin(theta) * r)
          .addScaledVector(z, Math.cos(theta) * r);
        vertex(pos.x, pos.y, pos.z, k / n, pos.y, joint, material, hex);
        if (center === start || !k) continue;
        const i = first + n + 1 + k;
        triangles.push(i - n - 2, i - n - 1, i, i - n - 2, i, i - 1);
      }
  }
  for (const s of [-1, 1]) {
    const x = 10 * s;
    // Trousers with gathered knees, leg wraps and upturned boot toes.
    loft(
      x,
      0,
      [
        [7, 4.7, 5.2],
        [36, 6.7, 7],
        [45, 7.4, 8, 0, 1.3],
        [52, 8.6, 8],
        [76, 9.6, 10],
        [91, 8, 9],
      ],
      s,
      LEATHER,
      0x43382e,
      standard ? 10 : 6,
      0.072,
    );
    loft(
      x,
      0,
      [
        [0, 5.5, 12, 0, 5],
        [2.5, 6, 12.6, 0, 5],
        [6, 5.5, 11.5, 0, 5.7],
        [10, 5.1, 6.8],
        [29, 6.4, 6.6],
        [32, 6.7, 6.9],
      ],
      s,
      LEATHER,
      0x2e2522,
      standard ? 10 : 6,
    );
    if (standard) {
      for (const k of [10, 20, 29])
        loft(
          x,
          0,
          [
            [k, 6.4, 6.9],
            [k + 1.25, 6.6, 7.2],
          ],
          s,
          TRIM,
          0x886347,
          9,
        );
      loft(
        x,
        0,
        [
          [43, 6.8, 8.7, 0, 1],
          [47, 7.9, 9, 0, 1],
          [52, 7.2, 8.4, 0, 1],
        ],
        s,
        CLOTH,
        0xffffff,
        10,
      );
    }
    if (resident >= 0) {
      const ax = 21.8 * s;
      loft(
        ax,
        0,
        [
          [76, 9.8, 10.6, s * 3],
          [83, 10.9, 11.8, s * 3],
          [100, 10.2, 10.4, 2.4 * s],
          [109, 10.5, 11, 2 * s],
          [131, 8.5, 9],
          [137, 6, 6],
          [139, 1, 1],
        ],
        s * 2,
        CLOTH,
        0xffffff,
        12,
        0.13,
      );
      loft(
        ax,
        0,
        [
          [76, 10.4, 11.1, s * 3],
          [81, 11.4, 12.3, s * 3],
        ],
        s * 2,
        LEATHER,
        0x483834,
        12,
        0.07,
      );
      oval(24.5 * s, 72, 3, 4.1, 7.5, 4.6, s * 2, SKIN, skin);
      continue;
    }
    // The sleeve bends at the elbow, separately from the hanging shoulder scales.
    const ax = s * 23.2;
    loft(
      ax,
      0,
      [
        [83, 4.2, 4.4, 3 * s, 1.4],
        [103, 6, 6.3, 3.1 * s],
        [108, 7.9, 8.2, 2.3 * s],
        [112, 7, 7.8, 2 * s],
        [130, 8.5, 9, 0.6 * s],
        [138, 7.5, 8],
        [141, 1, 3],
      ],
      s * 2,
      CLOTH,
      0xffffff,
      standard ? 12 : 6,
      0.091,
    );
    loft(
      ax,
      0,
      [
        [84, 4.9, 5, 3 * s, 1],
        [86, 5.7, 5.5, 3 * s, 1],
        [103, 6.6, 6.7, 3 * s],
      ],
      s * 2,
      LEATHER,
      hide,
      standard ? 10 : 6,
    );
    oval(s * 26.3, 80, 2.8, 4.5, 6.8, 4.8, s * 2, SKIN, skin);
    if (rich) {
      for (let k = 0; k < 4; k++) oval(s * 27, 76.7, 5.9 - k * 2.28, 3.6, 3.4, 1.24, s * 2, SKIN, skin);
      oval(s * 23.6, 80.5, 5, 1.9, 3.5, 2.5, s * 2, SKIN, skin);
    }
    const layers = padded ? 0 : wrapped ? (standard ? 2 : 1) : rich ? 5 : standard ? 3 : 1;
    for (let j = 0; j < layers; j++) {
      const q = j / layers,
        y = (wrapped ? 127 : 119) + q * (wrapped ? 11 : featured ? 16 : 19),
        ww = 9.85 - q * 1.1,
        dd = 12.7 - q * 2;
      loft(
        ax,
        0,
        [
          [y, ww, dd, 2 * s],
          [y + (wrapped ? 11 : 19) / layers + 1, ww - 1, dd - 0.9, s],
        ],
        s * 2,
        METAL,
        iron,
        standard ? 12 : 6,
      );
      if (standard)
        loft(
          ax,
          0,
          [
            [y - 0.32, ww + 0.12, dd + 0.16, 2 * s],
            [y + 0.5, ww + 0.14, dd + 0.2, 2 * s],
          ],
          s * 2,
          TRIM,
          j === 0 ? brass : 0x796646,
          12,
        );
    }
    if (!padded)
      oval(
        ax,
        featured ? 135.15 : 137,
        0,
        9.2,
        featured ? 4.21 : 5.7,
        10.7,
        s * 2,
        wrapped ? LEATHER : METAL,
        wrapped ? hide : iron,
      );
    else {
      loft(
        ax,
        0,
        [
          [116, 9.5, 9.31, 2.1 * s],
          [125, 9.42, 10.28, s],
          [136, 9.47, 10.43],
          [140, 7.26, 8.88],
          [143, 2, 3],
        ],
        s * 2,
        fabric.quilt,
        0x634031,
        standard ? 14 : 7,
        0.077,
      );
      if (standard)
        loft(
          ax,
          0,
          [
            [115.29, 9.76, 10.18, 2.1 * s],
            [117.25, 9.92, 10.21, 2.1 * s],
          ],
          s * 2,
          LEATHER,
          hide,
          14,
        );
    }
    if (standard)
      for (const j of [85, 100])
        loft(
          ax,
          0,
          [
            [j, 6.35, 6.1, 3 * s, 1],
            [j + 1, 6.32, 6.1, 3 * s, 1],
          ],
          s * 2,
          TRIM,
          brass,
          10,
        );
  }
  if (resident >= 0) {
    const hem = resident === 1 ? 42 : resident === 2 ? 18 : 28;
    loft(
      0,
      0,
      [
        [hem, 28, 24],
        [hem + 3, 28.7, 23.6],
        [53, 25.5, 20.1],
        [70, 23, 17.2],
        [91, 18.2, 13.3],
        [99, 17.2, 12.6],
        [108, 18, 13.8],
        [123, 21.2, 15.4],
        [133, 22.2, 13.9],
        [139, 17.5, 10.5],
        [145, 7.3, 7.5],
      ],
      0,
      CLOTH,
      0xffffff,
      26,
      0.072,
    );
    loft(
      0,
      0,
      [
        [hem - 0.4, 28.7, 24.8],
        [hem + 3, 29, 24.3],
      ],
      0,
      LEATHER,
      0x4a3425,
      26,
      0.072,
    );
    loft(
      0,
      0,
      [
        [95, 19.8, 15.2],
        [100, 18.9, 15.2],
        [105, 19.4, 15.6],
      ],
      0,
      LEATHER,
      0x402c22,
      18,
      0.035,
    );
    line([-9, 143, 8.1], [7, 123, 16.2], 2.49, 0, TRIM, 0xe7d3b2);
    line([10, 143, 7], [-12, 113, 14], 2.52, 0, TRIM, 0xd5bd95);
    line([10, 143, 8.6], [-12, 113, 15.6], 1.18, 0, LEATHER, 0x5e4639);
    oval(-5, 100, 15.4, 3.6, 3.1, 1.85, 0, LEATHER, 0x594234);
    line([-5, 99, 16], [-8, 76, 17], 1.85, 0, LEATHER, 0x503b28);
    if (resident === 1) {
      loft(
        0,
        -22,
        [
          [79, 9, 8],
          [92, 15, 11],
          [119, 17, 11.8],
          [125, 18.2, 12.3],
        ],
        0,
        LEATHER,
        0x956644,
        17,
        0.055,
      );
      for (let y = 88; y < 126; y += 4) {
        const w = 15 + (y - 92) * 0.11;
        loft(
          0,
          -22,
          [
            [y, w, 11.7],
            [y + 1.01, w + 0.22, 12.4],
          ],
          0,
          TRIM,
          0xc39761,
          16,
          0.04,
        );
      }
      for (const side of [-1, 1]) line([side * 14, 123, -22], [side * 14, 138, 5], 1.72, 0, LEATHER, hide);
      for (let j = -1; j <= 1; j++)
        oval(j * 9, 126, -21, 5.9, 6.3, 6.7, 0, LEATHER, j === 0 ? 0x596538 : 0xb4732e);
    }
  } else {
    loft(
      0,
      0,
      [
        [padded ? 44 : wrapped ? 61 : 56, 26.6, 20],
        [padded ? 49 : wrapped ? 62 : 59, 26.3, 19.7],
        [65.4, 24.8, 18.1],
        [67.5, 22.7, 16.3],
        [84, 19.6, 14.1],
        [97, 16.3, 12.1],
        [115, 17.1, 12.3],
        [131, 19.8, 11.4],
        [139, 14.5, 9.1],
        [144, 7.8, 8.4],
      ],
      0,
      CLOTH,
      0xffffff,
      segments,
      0.076,
    );
    // Overlapping rows of lamellae on the long coat. Narrow oxhide edging
    // is real geometry at portrait distance; lacing is shaded in the material.
    const sections = [
      [66, 25.8, 19.3],
      [74, 24.8, 18.8],
      [82, 23.2, 17.3],
      [90, 21, 15.4],
      [98, 20, 15.1],
      [106, 19.7, 15],
      [114, 20.6, 15.9],
      [122, 22.6, 16.2],
      [130, 23.8, 15.7],
      [138, 22.5, 13],
      [142, 18.2, 11.2],
    ];
    if (padded || wrapped) {
      const jacket = sections.slice(wrapped ? 4 : 3);
      loft(0, 0, jacket, 0, padded ? fabric.quilt : LEATHER, padded ? 0x78503a : 0x4e3826, segments, 0.032);
      if (standard) {
        for (const [y, w, d] of jacket.slice(0, -1)) {
          if (padded && y > 109) continue;
          loft(
            0,
            0,
            [
              [y, w + 0.41, d + 0.42],
              [y + 1.4, w + 0.51, d + 0.58],
            ],
            0,
            LEATHER,
            hide,
            segments,
            0.026,
          );
        }
        if (rich)
          for (let i = 0; i < 6; i++)
            for (let j = 0; j < 11; j++) {
              const a = (j - 5) * 0.26 + (i % 2) * 0.077;
              const [y, w, d] = sections[4 + i];
              if (y < 106) continue;
              oval(
                (w + 0.48) * Math.sin(a),
                y + 0.87,
                (d + 0.64) * Math.cos(a),
                0.394,
                0.39,
                0.381,
                0,
                TRIM,
                padded ? 0x8c673c : brass,
                5,
              );
            }
      }
    } else if (rich) {
      for (let i = 1; i < sections.length; i++) {
        const [a, w, d] = sections[i - 1],
          [b, ww, dd] = sections[i];
        loft(
          0,
          0,
          [
            [a - 0.5, w + 1, d + 1],
            [b + 0.6, ww, dd],
          ],
          0,
          METAL,
          iron,
          32,
        );
        loft(
          0,
          0,
          [
            [a - 0.55, w + 1.15, d + 1.15],
            [a + 0.23, w + 1.15, d + 1.15],
          ],
          0,
          TRIM,
          0x93734a,
          32,
        );
      }
    } else
      loft(
        0,
        0,
        sections.filter((_, i) => i % 2 === 0),
        0,
        METAL,
        iron,
      );
    loft(
      0,
      0,
      [
        [94, 22.6, 17.4],
        [98, 22.4, 17.2],
        [103, 22.2, 17],
      ],
      0,
      LEATHER,
      0x45281d,
    );
    oval(0, 98, 17.2, 5.6, 3.86, 1.42, 0, TRIM, brass, rich ? 24 : 8);
    if (rich) {
      oval(0, 98, 18.24, 4.33, 2.84, 0.65, 0, LEATHER, 0x522f1b, 18);
      oval(0, 98, 18.7, 1.45, 1.45, 0.53, 0, TRIM, brass, 12);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        oval(3.05 * Math.sin(a), 98 + 2.14 * Math.cos(a), 18.6, 0.29, 0.29, 0.29, 0, TRIM, brass, 6);
      }
    }
    if (standard && !padded && !wrapped) {
      for (const s of [-1, 1]) {
        // Follow the curved torso instead of passing through it.
        const fasten = [
          [14, 104, 12.4],
          [14, 115, 13.1],
          [15, 124, 13.55],
          [15, 131, 13.24],
          [14, 138, 11.02],
          [13, 141.6, 8.9],
        ];
        for (let i = 1; i < fasten.length; i++) {
          const edge = ([x, y, z]) => [s * x, y, z];
          line(edge(fasten[i - 1]), edge(fasten[i]), 1.31, 0, LEATHER, 0x653820, 9);
        }
        line([s * 15, 137, -10], [s * 14, 104, -12], 1.35, 0, LEATHER, 0x623e27);
        line([s * 15, 141, 7], [s * 16, 141, -8], 2, 0, TRIM, 0x9a7140);
        for (const [x, y, z] of fasten.slice(0, -1))
          oval(s * x, y, z + 1.11, 0.75, 0.756, 0.47, 0, TRIM, brass);
        if (rich) {
          for (const y of [71, 78, 86, 108, 117, 125, 132]) {
            const radius = y < 90 ? 18.9 - (y - 71) * 0.208 : 16.8 - Math.abs(y - 123) * 0.058;
            const z = radius + 0.11;
            line([s * 0.82, y - 2.35, z], [s * 3.52, y + 0.1, z - 0.14], 0.354, 0, LEATHER, 0x835435);
            line([s * 3.52, y + 0.1, z - 0.14], [s * 0.91, y + 2.29, z - 0.16], 0.354, 0, LEATHER, 0x997347);
            oval(3.65 * s, y, z - 0.23, 0.56, 0.54, 0.41, 0, TRIM, 0xa58752, 7);
          }
          for (let k = 0; k < 9; k++)
            oval(
              s * (7 + k * 1.52),
              98,
              Math.sqrt(1 - ((7 + k * 1.52) / 22.4) ** 2) * 17.22,
              0.37,
              0.37,
              0.4,
              0,
              TRIM,
              brass,
              6,
            );
        }
      }
      loft(
        0,
        0,
        [
          [56, 27, 20.3],
          [57.43, 26.92, 20.3],
        ],
        0,
        TRIM,
        0xaa834e,
        segments,
        0.076,
      );
    }
    loft(
      0,
      0,
      [
        [138, 13.4, 11],
        [144, 10, 10],
        [148, 8.8, 9.6],
      ],
      0,
      CLOTH,
      0xffffff,
      segments,
      0.05,
    );
  }
  loft(
    0,
    0,
    [
      [143, 7.1, 7],
      [156, 6.8, 7.1],
    ],
    3,
    SKIN,
    skin,
  );
  if (standard && portrait) {
    const vertices = portrait.vertices;
    const indices = rich ? portrait.indices : portrait.mid;
    const lookup = new Map();
    const offset = points.length / 3;
    for (const index of indices) {
      if (lookup.has(index)) continue;
      lookup.set(index, lookup.size);
      const i = 8 * index;
      const [x, y, z, dx, dy, dz, u, v] = vertices.subarray(i, i + 8);
      vertex(
        x * 10.4,
        161 + (y - 6.96) * 10,
        1.7 + (z - 0.43) * 10,
        u,
        v,
        3,
        u >= 0 ? (featured ? 19 : FACE) : SKIN,
        skin,
      );
      morphs.splice(morphs.length - 4, 4, dx * unit * 10, dy * unit * 10, dz * unit * 10, index);
    }
    for (const idx of indices) triangles.push(lookup.get(idx) + offset);
    if (featured)
      growBeard(portrait, rich, (id, tint, point) => {
        const root = id * 8 + 3;
        const start = morphs.length;
        patch(1, rich ? 3 : 2, point, 3, 18, tint);
        for (let j = start; j < morphs.length; j += 4) {
          for (let c = 0; c < 3; c++) morphs[j + c] = vertices[root + c] * unit * 10;
          morphs[j + 3] = id;
        }
      });
    // The iris, pupil and glint are painted in the local coordinates of
    // a single globe, so the eyelid geometry always occludes them together.
    for (const s of [-1, 1]) {
      const start = points.length / 3;
      oval(3.04 * s, 161.08, 9.21, 1.56, 1.49, 1.49, 3, EYE, 0xbfaea5, rich ? 22 : 10);
      for (let k = start; k < points.length / 3; k++) {
        morphs[k * 4] = -0.1 * s * unit;
        morphs[k * 4 + 1] = -1.69 * unit;
        morphs[k * 4 + 2] = -0.435 * unit;
      }
    }
    // A dark mouth cavity sits behind the moving lips.
    const start = points.length / 3;
    oval(0, 154.07, 10.28, 2.14, 1.33, 0.85, 3, MOUTH, 0x371619, 12);
    for (let k = start; k < points.length / 3; k++) {
      morphs[k * 4 + 1] = -1.83 * unit;
      morphs[k * 4 + 2] = -0.43 * unit;
    }
  } else {
    loft(
      0,
      1,
      [
        [149, 4.8, 7.1, 0, 3],
        [155, 6.6, 9.45, 0, 1.4],
        [162, 7.6, 9.98, 0, 0.5],
        [169, 7.1, 9.2],
      ],
      3,
      SKIN,
      skin,
      standard ? 12 : 7,
    );
    if (standard) {
      for (const s of [-1, 1]) oval(s * 3.3, 160.9, 10.57, 1.18, 0.36, 0.35, 3, HAIR, ink);
      oval(0, 158.8, 11.18, 1.15, 2, 1.21, 3, SKIN, skin);
    }
  }
  if (resident >= 0) {
    loft(
      0,
      1,
      [
        [163.4, 8.72, 10.68],
        [169, 8.71, 10.9],
        [172.7, 6.64, 8.7],
        [174.5, 1, 2],
      ],
      3,
      HAIR,
      0x281d19,
      16,
    );
    loft(
      0,
      1,
      [
        [150, 7.5, 9.58],
        [158, 8.9, 11.2],
        [165, 8.82, 11.1],
      ],
      3,
      HAIR,
      0x271e1a,
      18,
      0,
      4.01,
      1.136,
    );
    if (resident === 1) {
      loft(
        0,
        1,
        [
          [164.6, 23.4, 23.4],
          [166.8, 23.7, 23.7],
          [178, 4, 4],
          [179, 0.3, 0.3],
        ],
        3,
        LEATHER,
        0xb29656,
        24,
        0.01,
      );
      for (let i = 0; i < 16; i++) {
        const t = (Math.PI * i) / 8;
        line([0, 179, 1], [Math.sin(t) * 23, 166.8, 1 + Math.cos(t) * 23], 0.37, 3, LEATHER, 0x826237, 4);
      }
    } else {
      oval(0, 175, -3, 5.18, 5.6, 5.56, 3, HAIR, ink);
      loft(
        0,
        -3,
        [
          [172.5, 5.35, 5.5],
          [174.15, 5.7, 5.45],
        ],
        3,
        TRIM,
        0x927445,
        10,
      );
      if (resident === 2) line([7, 176, -2], [-8, 174, -3], 0.58, 3, TRIM, 0xba9d4e);
    }
  } else {
    // Ornamental front-rank silhouettes. They share the forearm pose and
    // faction dyes; none of the costume pieces participates in the rules.
    const panel = (rows, joint, material, hex) => {
      const j0 = points.length / 3;
      for (const [x, y, z, width] of rows) {
        for (const side of [-1, 0, 1])
          vertex(x + side * width, y, z + (side === 0 ? 0.75 : 0), side, y, joint, material, hex);
      }
      for (let j = 1; j < rows.length; j++)
        for (let k = 0; k < 2; k++) {
          const a = j0 + (j - 1) * 3 + k;
          triangles.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 4, a + 1, a, a + 3, a + 4, a);
        }
    };
    const faceX = 25,
      faceZ = 12;
    const shield = [
      [51, 4],
      [59, 15],
      [92, 15],
      [105, 10],
      [109, 3],
    ];
    panel(
      shield.map(([y, w]) => [faceX, y, faceZ, w]),
      2,
      LEATHER,
      0x61311f,
    );
    panel(
      shield.map(([y, w]) => [faceX, y, faceZ + 0.78, w - 2]),
      2,
      SILK,
      0xffffff,
    );
    if (standard) {
      for (const dir of [-1, 1]) {
        for (let j = 1; j < shield.length; j++) {
          const [ya, wa] = shield[j - 1],
            [yb, wb] = shield[j];
          line([faceX + dir * wa, ya, faceZ], [faceX + dir * wb, yb, faceZ], 0.89, 2, TRIM, brass);
        }
        for (const end of [-1, 1]) {
          line(
            [faceX, 80 + end * 15, faceZ + 1.8],
            [faceX + dir * 9.4, 80, faceZ + 1.8],
            0.87,
            2,
            TRIM,
            brass,
          );
        }
        if (rich)
          for (let k = 0; k < 6; k++)
            oval(faceX + dir * 12.2, 61 + k * 6, faceZ + 1.15, 0.65, 0.65, 0.45, 2, TRIM, brass);
      }
      oval(faceX, 80, faceZ + 2, 5.55, 5.55, 2.55, 2, TRIM, brass);
      oval(faceX, 80, faceZ + 4, 3.15, 3.15, 1.68, 2, METAL, iron);
    }
    line([-26, 76, -9], [-26, 84, 13], 1.58, -2, LEATHER, hide);
    line([-26, 78, 14], [-26, 90, 10], 1.65, -2, TRIM, brass);
    const edge = points.length / 3;
    for (const [y, z, w] of [
      [84, 11, 2.35],
      [101, 53, 1.93],
      [107, 64, 0.03],
    ]) {
      for (const [u, v] of [
        [0, -1],
        [0.57, 0],
        [0, 1],
        [-0.57, 0],
      ])
        vertex(-26 + u * w, y + v * w, z, 0, 0, -2, METAL, 0x9b9c94);
    }
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 4; k++) {
        const a = edge + j * 4 + k,
          b = edge + j * 4 + ((k + 1) % 4);
        triangles.push(a, b, b + 4, a, b + 4, a + 4);
      }
    // Real inner lining, overlapping rim and folded collar. The lining is
    // closed on the inside as well, even when the camera passes either ear.
    if (!wrapped && !padded) {
      const neckN = rich ? 36 : standard ? 18 : 9;
      loft(
        0,
        1.1,
        [
          [162.73, 9.67, 11.16],
          [164.04, 9.81, 11.85],
          [166.6, 9.62, 11.59],
          [169.55, 8.58, 10.14],
          [171.96, 7.12, 8.43],
          [173.69, 5.23, 6.24],
          [174.8, 3.25, 4.2],
          [175.4, 0.08, 0.12],
        ],
        3,
        METAL,
        0x394041,
        neckN,
      );
      loft(
        0,
        1.1,
        [
          [162.83, 9.81, 11.79],
          [163.14, 10.05, 12.02],
          [163.78, 10.02, 12.03],
          [164, 9.84, 11.85],
        ],
        3,
        TRIM,
        0x82673c,
        neckN,
      );
      // Double-sided skirting with a leather interior and stitched binding.
      const rim = [
        [147.2, 10.33, 12.21],
        [152.7, 9.98, 11.86],
        [158.3, 9.1, 11.44],
        [163.46, 9.6, 11.52],
      ];
      const inner = triangles.length;
      loft(
        0,
        1,
        rim.map(([y, w, d]) => [y, w - 0.26, d - 0.34]),
        3,
        LEATHER,
        0x301f1a,
        neckN,
        0,
        4.82,
        0.732,
      );
      for (let k = inner; k < triangles.length; k += 3) {
        const temp = triangles[k];
        triangles[k] = triangles[k + 2];
        triangles[k + 2] = temp;
      }
      loft(0, 1, rim, 3, METAL, 0x373d40, neckN, 0, 4.82, 0.732);
      if (standard) {
        for (const [y, w, d] of rim.slice(0, 3))
          loft(
            0,
            1,
            [
              [y, w + 0.12, d + 0.12],
              [y + 0.32, w + 0.12, d + 0.12],
            ],
            3,
            TRIM,
            0x80613a,
            neckN,
            0,
            4.82,
            0.732,
          );
        for (const s of [-1, 1]) {
          for (let i = 1; i < rim.length; i++) {
            const pt = ([y, w, d]) => [s * w * Math.sin(0.732), y, 1 + d * Math.cos(0.732)];
            line(pt(rim[i - 1]), pt(rim[i]), 0.32, 3, LEATHER, 0x493425);
          }
          if (rich)
            for (let i = 0; i < 8; i++) {
              const angle = 0.13 + i * 0.378;
              oval(
                10.04 * Math.sin(angle) * s,
                163.47,
                1.1 + 12.04 * Math.cos(angle),
                0.167,
                0.166,
                0.167,
                3,
                TRIM,
                0xbd9553,
                6,
              );
            }
        }
        // One continuous rolled scarf: the same surface turns inward under
        // the collar, closing the silhouette from above and behind.
        const scarfStart = points.length / 3;
        const rings = rich ? 40 : 18;
        const wrap = [];
        for (let j = 0; j <= 24; j++) {
          const u = j / 24;
          const radius = 14.42 - 3.28 * u + Math.sin(u * 7 * Math.PI) * 0.64;
          wrap.push([139.18 + u * 10.9, radius, radius * 0.852]);
        }
        wrap.push([150.1, 9.2, 8.7], [149.7, 6.9, 6.2], [143.1, 5.4, 5.2]);
        loft(0, 0.42, wrap, 0, CLOTH, 0xffffff, rings, 0.031);
        for (let v = scarfStart; v < points.length / 3; v++) {
          const x = points[v * 3] / unit,
            z = points[v * 3 + 2] / unit;
          const h = points[v * 3 + 1] / unit;
          const u = Math.min(1, (h - 139) / 11);
          points[v * 3 + 1] +=
            unit * ((0.08 - u * 0.17) * x - (0.094 - u * 0.076) * z + 0.27 * Math.sin(x * 0.28 + 0.15 * h));
        }
        for (const s of [-1, 1]) {
          line([s * 6.59, 161.58, 9.12], [s * 5.67, 154.28, 8.71], 0.351, 3, LEATHER, 0x533925);
          line([s * 5.67, 154.28, 8.71], [s * 2.89, 149.72, 8.69], 0.366, 3, LEATHER, 0x50331c);
          line([s * 2.89, 149.72, 8.69], [0, 148.97, 8.57], 0.34, 3, LEATHER, 0x50331c);
          oval(s * 6.63, 161.27, 9.08, 0.45, 0.44, 0.39, 3, TRIM, brass);
        }
      }
    }
    dressUniform(style, { loft, oval, line, patch, rich, standard, segments });
  }
  const g = new T.BufferGeometry();
  for (const [key, array, stride] of [
    ['position', points, 3],
    ['color', colors, 3],
    ['joint', parts, 2],
    ['uv', uvs, 2],
    ['ageDelta', morphs, 4],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(array, stride));
  g.userData.costume = resident < 0 ? style : 'resident';
  g.userData.detail = level;
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export async function loadPortrait(signal) {
  const [response, reduced, profiles, expressions] = await Promise.all(
    ['portrait.bin', 'mid.idx', 'profiles.bin', 'expressions.bin'].map((file) =>
      fetch('./assets/people/' + file, { signal }),
    ),
  );
  if (!response.ok) throw Error('面部模型加载失败');
  const bytes = await response.arrayBuffer();
  const [count, indices] = new Uint32Array(bytes, 0, 2);
  if (8 + count * 32 + indices * 2 !== bytes.byteLength) throw Error('面部数据不完整');
  const mid = new Uint16Array(await reduced.arrayBuffer());
  if (!reduced.ok || !mid.length || mid.length % 3 || mid.some((n) => n >= count))
    throw Error('中景数据不完整');
  const shapeData = new Int16Array(await profiles.arrayBuffer());
  if (!profiles.ok || shapeData.length !== count * 3 * 6) throw Error('脸型数据不完整');
  const expressionData = new Int16Array(await expressions.arrayBuffer());
  if (!expressions.ok || expressionData.length !== count * 3 * 5) throw Error('表情数据不完整');
  const atlas = new Int16Array(shapeData.length + expressionData.length);
  atlas.set(shapeData);
  atlas.set(expressionData, shapeData.length);
  return {
    shapeData: atlas,
    vertices: new Float32Array(bytes, 8, count * 8),
    indices: new Uint16Array(bytes, 8 + count * 32, indices),
    mid,
  };
}

// A single atlas holds the six localized shape targets in centimetres.
// Their IDs survive the remap performed by the mid-distance simplifier.
export function profileAtlas(src) {
  const width = 512;
  const height = Math.ceil(src.length / 3 / width);
  const pixels = new Float32Array(width * height * 4);
  for (let i = 0; i < src.length; i += 3) {
    const base = (i / 3) * 4;
    for (let k = 0; k < 3; k++) pixels[base + k] = src[i + k] * 0.001;
  }
  const atlas = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.FloatType);
  atlas.needsUpdate = true;
  return atlas;
}

const motionAttributes = `
      attribute vec2 joint;
      attribute vec4 ageDelta;
      uniform sampler2D profiles;
      uniform int headSize;
      vec3 morph(int profile){
        int idx=profile*headSize+int(ageDelta.w);
        return texelFetch(profiles,ivec2(idx%512,idx/512),0).xyz;
      }
      attribute vec4 pose, strideL, strideR, weightShift, acting;
      uniform float clock;
      mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`;
const poseParameters = `

      float phase=clock*8.7+pose.w;
      bool civilian=pose.z<0.;
      float gesture=max(0.,-pose.z-.01);
      float f=max(0.,pose.z);
      float moving=max(0.,pose.y);
      float drop=max(0.,-pose.y);
      float side=sign(joint.x);
      float limb=abs(joint.x);
      vec4 leg=side>0.?strideL:strideR;

      float beat=clock*(4.15+fract(pose.x*.456)*1.4)+pose.w;
      float intention=acting.x, guardBeat=acting.y, recoil=acting.z;
      float thrust=.24*sin(beat+.45*sin(beat*1.93))+.97*intention-.73*recoil;
      float pivot=limb==1.?87.:136.;
      float hinge=limb==1.?46.:108.;
      float stance=fract(pose.x*.834)-.5;
      float swing=leg.x;
      float curl=leg.y;
      if(limb==2.){
        if(side>0.){swing=-.19-.29*f+stance*.14+.59*leg.w-.31*guardBeat;curl=-.22-.24*f-.33*leg.w-.46*guardBeat;}
        else {swing=-.11+.78*leg.w-f*(.74+.81*thrust);curl=.19-.31*f-.28*leg.w+.07*stance;}
      }
      if(civilian&&limb==2.){
        swing=leg.w*.87-.08-.38*gesture;
        curl=-.21-gesture*(1.+side*.31);
      }
      if(limb==1.){
        swing-=drop*(.93+.22*side);
        curl+=drop*1.74;
      }
      float twist=f*.43*thrust+weightShift.x*1.43+.053*sin(clock*1.7+pose.w)+.11*stance;
      float roll=weightShift.z*.91+acting.w*.77+recoil*.14;
      float pitch=.062*moving+weightShift.y*.72+f*(.121+.068*thrust+.029*sin(beat+pose.w))-recoil*.207;
      float ankle=limb==1.?(leg.z-leg.x-leg.y)*(1.-smoothstep(7.,13.,position.y/.00273)):0.;
      float attention=sin(1.31*clock+pose.w*.717);
      float glance=moving*(1.-f)*smoothstep(.59,.96,abs(attention))*sign(attention);
      float neck=.184*glance+.093*sin(clock*1.31+pose.w)-.66*twist+.084*sin(beat*.39+pose.w)+f*.078*cos(beat*.57)+guardBeat*.085;
      float nod=-.027*abs(glance)+.019*sin(phase*.69)+.13*drop+.059*f*thrust-.18*recoil;
      float blinkTime=mod(clock+pose.w*1.72,2.48+seed*2.37);
      float blink=smoothstep(.0,.072,blinkTime)*(1.-smoothstep(.081,.191,blinkTime));
      float strain=clamp(.13+.20*moving+.39*f+.37*drop+.13*guardBeat+.46*recoil+.1*sin(clock*1.7+pose.w),0.,1.);
      float breath=.045+.066*moving+.041*sin(clock*3.5+pose.w);
      float shout=clamp(.9*intention+.59*recoil+.29*drop,0.,1.);
      float talk=gesture*(.5+.44*sin(clock*12.+pose.w));
      float gape=clamp(breath+shout*.83+talk*.78,.0,1.);
`;
const poseNormals = `      if(limb==3.){objectNormal.xz=turn(neck)*objectNormal.xz;objectNormal.yz=turn(nod)*objectNormal.yz;}
      if(limb==1.||limb==2.)objectNormal.yz=turn(ankle+swing+curl*(1.-smoothstep(hinge-4.,hinge+4.,position.y/.00273)))*objectNormal.yz;
      if(limb!=1.){
        objectNormal.xz=turn(twist)*objectNormal.xz;
        objectNormal.yz=turn(pitch)*objectNormal.yz;
        objectNormal.xy=turn(roll)*objectNormal.xy;
      }
    `;
const poseVertices = `
      vec3 body=(position+ageDelta.xyz*seed)/.00273;
      if(ageDelta.w>=0.){
        int id=int(pose.x);
        vec3 a=morph((id*17+id/7)%6);
        vec3 b=morph((id*7+id/11+3)%6);
        float faceMask=(1.-smoothstep(162.,166.,body.y))*smoothstep(145.,150.,body.y);
        body+=(a*(.53+.43*fract(pose.x*.731))+b*.24)*faceMask;
        if(body.y>156.){
          body+=morph(6)*blink+morph(7)*strain*(1.-blink);
        }
        if(body.y<160.)body+=morph(8)*gape;
        body+=morph(9)*(.32*f+.16*moving)*(1.-gape);
        if(civilian)body+=morph(10)*gesture;
      } else if(joint.y==9.){
        body.z-=.14*blink;
      } else if(joint.y==10.){
        body.y-=.88*gape;
        body.z-=.36*gape;
      }
      if(joint.y==11.){
        float tail=1.-smoothstep(61.,140.,body.y);
        body.z-=tail*(3.1+6.36*moving+4.12*sin(clock*3.2+pose.w+body.x*.131+body.y*.09));
        body.x+=tail*tail*(3.82*sin(clock*2.5+body.y*.093+pose.w)+1.27*sin(clock*4.62+body.x*.133));
        body.y+=tail*(2.53*moving+1.83*sin(clock*3.+body.x*.087+pose.w));
      }
      if(joint.y==14.){
        float sweep=smoothstep(179.,186.,body.y);
        body.y-=sweep*fract(pose.x*.513)*2.41;
        body.x+=sweep*(fract(pose.x*.778)-.5)*2.12;
      }
      if(joint.y==14.||joint.y==17.){
        float loose=smoothstep(10.,24.,-body.z);
        body.x+=loose*(2.8*sin(clock*3.3+body.z*.21+pose.w)+1.7*moving);
        body.y+=loose*(1.61*sin(phase*.7+body.z*.22)+2.71*moving);
      }
      if (joint.y==18.){
        body.x+=uv.y*uv.y*.17*sin(clock*2.65+pose.w);
        body.z+=uv.y*.075*sin(phase*.5+body.x);
      }
      if(limb==3.) {
        body.xz=turn(neck)*body.xz;
        body.yz=turn(nod)*(body.yz-vec2(146.,0.))+vec2(146.,0.);
        float jawline=1.-smoothstep(151.,159.5,body.y);
        body.x*=.91+.17*fract(pose.x*.136)+jawline*(fract(pose.x*.483)-.5)*.31;
        body.z+=jawline*(fract(pose.x*.762)-.5)*2.04;
        float nose=(1.-smoothstep(.0,2.6,abs(body.x)))*(1.-smoothstep(0.,3.1,abs(body.y-157.3)));
        body.z+=nose*.74*stance;
        body.y+=.48*sin(pose.x*37.)*(1.-smoothstep(0.,2.4,abs(body.y-154.7)));

        if(joint.y==8.){
          body.z-=max(0.,body.y-173.)*(.07+.51*seed+.14*sin(phase));
          body.y=175.+(body.y-175.)*(.33+1.15*fract(pose.x*.876));
        }
        body.y+=.45*sin(clock*2.+pose.w);
      }
      if(limb==1.||limb==2.){
        float blend=1.-smoothstep(hinge-4.,hinge+4.,body.y);
        if(limb==1.)body.yz=turn(ankle)*(body.yz-vec2(8.,0.))+vec2(8.,0.);
        body.yz=turn(curl*blend)*(body.yz-vec2(hinge,0.))+vec2(hinge,0.);
        body.yz=turn(swing)*(body.yz-vec2(pivot,0.))+vec2(pivot,0.);
        if(limb==2.)body.x+=side*(1.8+f*3.)*max(0.,136.-body.y)/55.;
      }
      if(limb!=1.){
        body.xz=turn(twist*smoothstep(65.,105.,body.y))*body.xz;
        body.yz=turn(pitch)*(body.yz-vec2(92.,0.))+vec2(92.,0.);
        body.xy=turn(roll)*(body.xy-vec2(0.,90.))+vec2(0.,90.);
        body.y+=.5*sin(clock*1.65+pose.w);
      }
      // Trail the outer tunic behind the knee. Each half follows its
      // corresponding leg with the hip pinned above the belt.
      if(limb==0.&&body.y<92.&&joint.y!=11.) {
        float hem=1.-smoothstep(54.,92.,body.y);
        float lifted=abs(strideL.x-strideR.x)*.76;
        float legMotion=mix(strideR.x,strideL.x,smoothstep(-8.,8.,body.x));
        body.z+=hem*(-legMotion*(civilian?34.:13.)+sign(body.z)*(7.8*moving+f*7.)+sin(clock*2.+pose.w));
        body.y+=hem*(2.5*lifted+f);
        if(civilian) {
          body.x+=hem*1.7*sin(clock*3.9+pose.w+body.y*.066);
          body.z+=hem*4.2*sin(phase*.65+body.x*.24);
        }
        float swish=sin(phase*.54+pose.x*.04+body.y*.069);
        float breeze=sin(clock*2.18+body.x*.084+pose.w);
        body.x+=hem*hem*(.93*breeze+1.51*swish*moving);
        body.z+=hem*hem*(.84*breeze+2.33*swish*moving);
        body.x*=1.+hem*.054;
      }
      body.y+=weightShift.w;
      body.y-=drop*drop*29.;
      if(limb!=1.){
        body.yz=turn(drop*(.72+.33*stance))*(body.yz-vec2(58.,0.))+vec2(58.,0.);
        body.xy=turn(stance*drop*.64)*(body.xy-vec2(0.,50.))+vec2(0.,50.);
      }
      body.y=max(.04,body.y)*(.94+.117*seed);
      body.x*=.87+.22*fract(pose.x*.765);
      body.z+=f*4.8*thrust;
      vec3 transformed=body*.00273;
    `;

export function costumeDepth(material) {
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.uniforms.clock = material.userData.clock;
    s.uniforms.profiles = material.userData.profiles;
    s.uniforms.headSize = material.userData.headSize;
    s.vertexShader =
      motionAttributes +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'float seed=fract(pose.x*.61803399);\n' + poseParameters + poseVertices,
      );
  };
  return depth;
}

// Per-instance pose = stable identity, gait, contact intensity, phase offset.
// All joints animate from the playback clock, so pause and replay are exact.
export function costumeMaterial(clock, faceTexture, young, old, profiles, headSize, surfaces, weather) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.07 });
  material.userData.clock = clock;
  material.userData.profiles = profiles;
  material.userData.headSize = headSize;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.uniforms.damp = weather.rain;
    for (const [unit, name] of [
      ['linen', 'rough_linen'],
      ['hide', 'brown_leather'],
      ['age', 'metal_plate_02'],
    ]) {
      shader.uniforms[unit + 'Color'] = { value: surfaces.load(name + '_Diffuse') };
      shader.uniforms[unit + 'Bumps'] = { value: surfaces.load(name + '_nor_gl') };
    }
    shader.uniforms.profiles = profiles;
    shader.uniforms.headSize = headSize;
    shader.uniforms.youngFace = { value: young };
    shader.uniforms.oldFace = { value: old };
    shader.uniforms.portrait = { value: faceTexture };
    const vary =
      'varying vec3 tintOfCompany;varying vec3 tailoring; varying vec2 skinUV; varying float surfaceKind; varying float variant; varying vec3 expression;\n';
    shader.vertexShader =
      vary +
      motionAttributes +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `
      float seed=fract(pose.x*.61803399);
      tintOfCompany=pose.z<0.?vec3(0.):instanceColor;
      variant=seed;
      surfaceKind=joint.y;
      skinUV=uv;
      tailoring=position/.00273;
      bool woven=joint.y==1.||joint.y==8.||joint.y==11.||joint.y==12.||joint.y==14.||joint.y==17.;
      vColor=(woven?instanceColor:color)*(.76+.36*seed);
      if(joint.y==8.)vColor*=1.19;
      if(woven){
        vColor*=vec3(.84,.71,.62)*(.56+.66*fract(pose.x*.347));
        vColor=mix(vColor,vec3(.049,.04,.028),.11+.23*fract(pose.x*.079));
      }
      if(joint.y==11.)vColor=instanceColor*.41+vec3(.014,.005,.002);
      if(joint.y==14.)vColor=instanceColor*.88+vec3(.042,.014,.009);
      if(joint.y==12.||joint.y==17.)vColor=instanceColor*(.47+seed*.59);
      if(joint.y==2.)vColor*=mix(vec3(.67,.72,.78),vec3(1.36,1.15,.84),fract(pose.x*.146));
      if(joint.y==6.)vColor*=.56+.47*seed;
      if(joint.y==2.){
        float finish=fract(pose.x*.733);
        vColor*=mix(vec3(.66,.72,.79),vec3(1.05,.96,.84),smoothstep(.15,.87,finish));
        if(finish>.81)vColor=mix(vColor,vec3(.12,.054,.023),.62);
      }
      if(joint.y==1.&&position.y>.354&&position.y<.417){
        float dye=fract(pose.x*.423);
        if(dye<.21)vColor=mix(vColor,vec3(.055,.048,.032),.82);
        if(dye>.93)vColor=mix(vColor,vec3(.39,.28,.15),.62);
      }
      if(joint.y==4.)vColor*=.8+.36*seed;
    `,
        )
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n' + poseParameters + poseNormals,
        )
        .replace(
          '#include <begin_vertex>',
          poseVertices +
            `
       expression=vec3(-.089*glance+sin(clock*1.9+pose.w)*.059+sin(pose.w*3.9)*.036,.023*sin(clock*2.7+pose.w),blink);
    `,
        );
    shader.fragmentShader =
      vary +
      'uniform float damp; uniform sampler2D portrait,youngFace,oldFace,linenColor,linenBumps,hideColor,hideBumps,ageColor,ageBumps;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 local=tailoring;
      float dist=length(vViewPosition);
      float details=1.-smoothstep(3.,9.,dist);
      float grain=fract(sin(dot(floor(local*4.),vec3(33.7,14.2,6.1)))*13976.);
      float patina=.5+.21*sin(local.x*.77+.32*local.z+variant*92.)+.18*cos(local.y*.61+local.z*.21)+.11*grain;
      float worn=smoothstep(.32,.91,patina);
      // Rest-space mapping keeps weave and scratches glued to the cloth
      // as the captured pose bends, including the shadow pass.
      vec2 grainUV=vec2(local.x+local.z*.61,local.y+local.z*.27)*.039+variant*2.43;
      vec3 relief=vec3(0.);
      float microsurface=0.;
      bool leadFace=surfaceKind==19.;
      if(surfaceKind==11.||surfaceKind==12.||surfaceKind==17.){
        vec2 textile=local.xy*.117+local.z*vec2(.036,.081);
        vec2 motif=vec2(textile.x+textile.y,textile.y-textile.x);
        vec2 diamond=abs(fract(motif)-.5);
        float damask=1.-smoothstep(.015,.063,abs(max(diamond.x,diamond.y)-.27));
        float edge=min(skinUV.x,1.-skinUV.x)*2.7;
        float hem=min(edge,1.-skinUV.y);
        float border=surfaceKind==11.?1.-smoothstep(.029,.038,hem):0.;
        float seam=1.-smoothstep(.004,.007,abs(hem-.016));
        float embroidery=.3+.073*cos(120.*(skinUV.x+skinUV.y)*3.14159)+.32*seam;
        float cords=sin(local.x*1.9+local.y*.52+local.z*1.3);
        diffuseColor.rgb*=.61+.17*cords+.21*patina+.23*damask;
        if(surfaceKind==11.)diffuseColor.rgb*=.56+.48*smoothstep(56.,138.,local.y);
        diffuseColor.rgb*=.48+.31*texture2D(linenColor,textile).g+.13*damask;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.491,.27,.076)*embroidery,border);
        relief=(texture2D(linenBumps,textile).rgb*2.-1.)*.43;
        microsurface=-.06+grain*.19;
      } else if(surfaceKind==13.){
        float studs=abs(fract(skinUV.x*24.)-.5);
        diffuseColor.rgb*=.61+.45*smoothstep(.06,.19,studs);
      } else if(surfaceKind==14.||surfaceKind==7.||surfaceKind==18.){
        float strand=sin(68.*skinUV.x+local.y*.72+local.z*.48);
        diffuseColor.rgb*=.48+.22*strand+.21*grain;
        if(surfaceKind==18.)diffuseColor.rgb*=.63+skinUV.y*.81;
        if(surfaceKind==14.)diffuseColor.rgb*=.69+.48*patina;
        microsurface=-.114;
      } else if(surfaceKind==15.){
        vec2 grid=vec2(local.x+local.z*.67,local.y)*.133;
        vec2 ribs=abs(fract(vec2(grid.x+grid.y,grid.x-grid.y))-.5);
        float seam=1.-smoothstep(.0,.043,min(ribs.x,ribs.y));
        float stain=texture2D(hideColor,grainUV*.64).r;
        diffuseColor.rgb*=(.28+stain*1.11)*(.89-.48*seam)*(.53+patina*.75);
        relief=(texture2D(linenBumps,grainUV).rgb*2.-1.)*.51;
        relief.xy+=.24*sin(grid*6.283);
      } else if(surfaceKind==9.){
        vec2 gaze=vec2(abs(local.x)-3.04,local.y-161.17)-expression.xy*vec2(sign(local.x),1.);
        float r=length(gaze)*.838;
        float fibers=sin(atan(gaze.y,gaze.x)*41.)*.04;
        vec3 iris=mix(vec3(.029,.013,.007),vec3(.077,.031,.008),smoothstep(.19,.44,r)+fibers);
        iris=mix(iris,vec3(.009,.005,.003),1.-smoothstep(.182,.238,r));
        iris*=1.-.72*smoothstep(.4,.543,r);
        vec3 globe=mix(iris,vec3(.286,.253,.219),smoothstep(.489,.553,r));
        float shine=1.-smoothstep(.028,.103,length(gaze-vec2(.195*sign(local.x),.17)));
        diffuseColor.rgb=globe*(1.-.73*smoothstep(.15,.44,gaze.y))+vec3(.98,.87,.77)*shine;
      } else if(surfaceKind==5.||leadFace){
        vec3 complexion=mix(texture2D(youngFace,skinUV).rgb,texture2D(portrait,skinUV).rgb,smoothstep(.05,.46,variant));
        complexion=mix(complexion,texture2D(oldFace,skinUV).rgb,smoothstep(.53,.97,variant));
        diffuseColor.rgb=complexion*mix(vec3(.53,.44,.37),vec3(.84,.75,.67),variant);
        float stubble=(1.-smoothstep(152.,156.,local.y))*(.73+.27*grain);
        diffuseColor.rgb*=1.-.43*stubble*fract(variant*18.);
        float beard=(1.-smoothstep(151.,155.5,local.y))*smoothstep(6.,9.,local.z);
        float brow=1.-smoothstep(0.,1.9,abs(local.y-161.5));
        diffuseColor.rgb*=1.-.38*brow*smoothstep(.6,2.6,abs(local.x));
        diffuseColor.rgb*=vec3(.92,.92,.95)*(.85+.15*(1.-smoothstep(155.,160.,local.y)));
        diffuseColor.rgb*=1.-beard*(.23+.71*variant);
        float x=abs(local.x);
        float front=smoothstep(7.,10.1,local.z);
        float dirt=.109*grain+.16*worn;
        float spot=texture2D(hideColor,local.xy*.043+variant).r;
        float chafe=texture2D(linenColor,local.xy*.061-variant).g;
        relief=(texture2D(hideBumps,local.xy*.036+variant).rgb*2.-1.)*.115;
        diffuseColor.rgb*=.89+.18*spot+.12*chafe;
        diffuseColor.rgb*=1.-dirt*smoothstep(.41,1.,variant);
        float temple=x*.23+sin(local.y*1.3+variant*9.)*.14;
        diffuseColor.rgb*=1.-smoothstep(.79,1.99,temple)*.26;
        // Brow and beard follow the skin UVs instead of detached cylinders.
        float browY=162.1+.43*sin((x-1.5)*.75)+.19*variant+.041*sin(local.x*15.);
        float hairGrain=fract(sin(dot(floor(local.xy*vec2(29.,14.)),vec2(17.77,76.54)))*1143.74);
        float ends=smoothstep(.75,1.65,x)*(1.-smoothstep(4.65,5.91,x));
        float thickness=.169+.156*variant+.134*hairGrain;
        float eyebrows=(1.-smoothstep(thickness*.27,thickness+.07,abs(local.y-browY)))*ends;
        float h=155.24-.082*x*x+.093*hairGrain;
        float mustache=(1.-smoothstep(.062,.56,abs(local.y-h)))*(.63+.37*smoothstep(.0,.32,x))*
          (1.-smoothstep(1.29,3.32,x))*(.69+.27*sin(27.*(local.y-h)+local.x*18.));
        float jawHair=(1.-smoothstep(151.65,153.44+.83*x,local.y))*smoothstep(2.1,3.77,x);
        jawHair=max(jawHair,1.-smoothstep(151.64,153.08,local.y+.047*x*x));
        float follicle=mix(.43,.97,hairGrain);
        float whisker=leadFace?.955:fract(variant*6.39);
        float density=max(eyebrows*.99,max(mustache*smoothstep(.24,.46,whisker),jawHair*smoothstep(.42,.98,whisker)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.011,.008),clamp(density*front*follicle*1.37,.0,.99));
        if(leadFace){
          float rootLine=152.09+.27*x+.083*x*x-.58*sin(.97*x)+.17*hairGrain;
          float beardLine=(1.-smoothstep(rootLine-.49,rootLine+.52,local.y))*smoothstep(5.48,8.23,local.z);
          float sideburn=smoothstep(4.19,5.7,x)*(1.-smoothstep(155.81,157.1,local.y))*smoothstep(3.1,6.45,local.z);
          float fuzz=max(beardLine,sideburn);
          float strand=sin(23.2*x+local.y*3.8+.35*sin(11.*x+local.y*3.36));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.013,.008)*(.66+.62*hairGrain+.22*strand),fuzz*.964);
        }
        diffuseColor.rgb*=1.-.42*smoothstep(161.,164.1,local.y)*front;
        float eyelid=160.99+.46*cos((x-3.1)*.93)+.047*(x-2.);
        float lidMask=smoothstep(.68,1.62,x)*(1.-smoothstep(4.45,5.41,x))*front;
        float crease=1.-smoothstep(.009,.122,abs(local.y-eyelid-.21));
        float lashes=1.-smoothstep(.015,.11,abs(local.y-eyelid));
        diffuseColor.rgb*=1.-lidMask*(.38*crease+.55*lashes);
        float hollow=1.-smoothstep(.11,.62,abs(local.y-160.26+.07*cos((x-2.)*1.8)));
        diffuseColor.rgb*=1.-hollow*.14*lidMask;
        float socket=length((vec2(x,local.y)-vec2(3.,161.1))*vec2(.51,1.37));
        float chinShadow=1.-smoothstep(150.,152.2,local.y);
        diffuseColor.rgb*=1.-.31*(1.-smoothstep(.2,.86,socket))*front-.29*chinShadow;
        float lineOfMouth=1.-smoothstep(.06,.25,abs(local.y-154.09-.043*x*x));
        diffuseColor.rgb*=1.-lineOfMouth*(1.-smoothstep(1.64,2.39,x))*.41*front;
        float warmth=smoothstep(1.8,3.6,x)*(1.-smoothstep(158.,160.,local.y))*front;
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.03,.8,.75),.65*warmth);
        float weathering=smoothstep(.29,.46,spot+.08*hairGrain)*smoothstep(1.,4.2,x);
        diffuseColor.rgb*=1.-.21*weathering;
        float philtrum=(1.-smoothstep(.31,2.25,x))*(1.-smoothstep(.11,.93,abs(local.y-155.69)));
        diffuseColor.rgb*=1.-.38*front*philtrum;
        float cheek=x-1.43-.33*(157.-local.y);
        float creaseLine=(1.-smoothstep(.03,.36,abs(cheek)))*smoothstep(153.,154.5,local.y)*(1.-smoothstep(156.,157.31,local.y));
        diffuseColor.rgb*=1.-creaseLine*front*(.09+.11*variant);
        float noseTip=(1.-smoothstep(.4,1.49,x))*smoothstep(155.77,156.6,local.y)*(1.-smoothstep(157.5,158.84,local.y));
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.09,.86,.83),noseTip*front);
        float lipTint=(1.-smoothstep(.18,.712,abs(local.y-154.14+.023*x*x)))*(1.-smoothstep(1.5,2.54,x));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.87,.59,.58),lipTint*front);
        diffuseColor.rgb*=.95+.084*grain;
        relief.xy+=.025*(vec2(grain,hairGrain)-.5);
      } else if(surfaceKind==2.){
        grainUV=vec2(local.x+local.z*.71,local.y)*.012+variant*2.1;
        vec3 weathered=texture2D(ageColor,grainUV).rgb;
        relief=(texture2D(ageBumps,grainUV).rgb*2.-1.)*.89;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.49)+1.91*weathered,details);
        microsurface=(weathered.g-.25)*.43;
        float u=atan(local.x,local.z)*3.81972;
        float v=local.y*.206;
        vec2 plate=fract(vec2(u+.14*floor(v),v));
        float border=step(.91,plate.x)+step(.86,plate.y);
        float scaleLight=.56+.42*plate.y+.13*cos(plate.x*3.1415)-.26*border+.24*worn;
        float stitch=1.-smoothstep(.043,.095,length((plate-vec2(.39,.71))*vec2(1.,1.42)));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*scaleLight+vec3(.28,.15,.038)*stitch,details);
      } else if(surfaceKind==3.){
        float hideTone=texture2D(hideColor,grainUV).r;
        diffuseColor.rgb*=mix(1.,.28+hideTone*2.84,details);
        relief=(texture2D(hideBumps,grainUV).rgb*2.-1.)*.53;
        microsurface=hideTone*.42-.19;
      } else if(surfaceKind==1.||surfaceKind==8.){
        float fold=sin(local.x*1.12+local.z+sin(local.y*.19));
        float weave=(texture2D(linenColor,grainUV).g-.62)*1.52;
        relief=(texture2D(linenBumps,grainUV).rgb*2.-1.)*.46;
        microsurface=.05+weave*.18;
        diffuseColor.rgb*=.535+.091*fold+weave*details+.22*worn;
        if(local.y>130.&&local.y<151.)diffuseColor.rgb*=.79+.125*sin(local.y*1.66+local.x*.22);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.078,.043,.03),.32*(1.-smoothstep(42.,88.,local.y)));
      }
      if(surfaceKind==8.&&local.y<116.){
        // Faded woven crests. Variations are keyed by the wearer.
        vec2 q=(local.xy-vec2(25.,80.))*vec2(.083,.069);
        float radial=length(q);
        float angle=atan(q.y,q.x);
        float embroidery=0.;
        float motif=fract(13.618*variant);
        if(motif<.333){
          embroidery=abs(radial-(.68+.112*cos(angle*6.)));
        }else if(motif<.666){
          embroidery=abs(max(abs(q.x),abs(q.y))-.72);
        }else{
          embroidery=abs(radial-.76);
        }
        float detailsMask=1.-smoothstep(.015,.035,embroidery);
        float threads=smoothstep(.64,.7,radial)*(1.-smoothstep(.98,1.,radial))*step(.83,cos(angle*16.));
        float edge=1.-smoothstep(.012,.026,abs(radial-.94));
        float ageing=.69+.18*grain+.18*worn;
        diffuseColor.rgb*=.58+.23*variant+.31*patina;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.124,.031),clamp(.64*detailsMask+.28*threads+.55*edge,.0,.9)*ageing);
      }
      if(surfaceKind==4. && local.y>140.)diffuseColor.rgb*=mix(vec3(.39,.28,.21),vec3(.71,.59,.50),smoothstep(143.,159.,local.y));
      if(surfaceKind<9.&&surfaceKind!=5.&&surfaceKind!=4.){
        float soil=(1.-smoothstep(7.,94.,local.y))*details;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.08,.043),soil*worn*.54);
        diffuseColor.rgb*=.78+.39*patina;
      }
      diffuseColor.rgb*=1.+(grain-.5)*.099*details;
      if(surfaceKind!=5.&&!leadFace)diffuseColor.rgb*=1.-damp*.15;
      float wideView=smoothstep(2.9,10.,dist);
      if(dot(tintOfCompany,tintOfCompany)>.0001){
        float clothDye=surfaceKind==1.||surfaceKind==8.||surfaceKind==11.||surfaceKind==12.||surfaceKind==17.?1.:0.;
        float fabricBand=1.-smoothstep(.0,2.97,abs(local.y-143.1));
        float rimDye=surfaceKind==2.||surfaceKind==3.?(.087+.18*fabricBand):0.;
        diffuseColor.rgb+=wideView*tintOfCompany*(clothDye*.285+rimDye);
      }
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          vec3 slopeX=dFdx(-vViewPosition),slopeY=dFdy(-vViewPosition);
          vec2 du=dFdx(grainUV),dv=dFdy(grainUV);
          vec3 rx=cross(slopeY,normal),ry=cross(normal,slopeX);
          vec3 s0=rx*du.x+ry*dv.x,s1=rx*du.y+ry*dv.y;
          float inv=inversesqrt(max(1.e-13,max(dot(s0,s0),dot(s1,s1))));
          normal=normalize(normal+details*inv*(s0*relief.x+s1*relief.y));
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      if(surfaceKind==2.||surfaceKind==6.)roughnessFactor=.395+.18*grain;
      roughnessFactor=clamp(roughnessFactor+details*microsurface-.115*damp,.29,.95);
      if(surfaceKind==5.||leadFace) {
        float dew=smoothstep(.49,.67,texture2D(hideColor,local.xy*.149).r);
        roughnessFactor=.54+.125*grain-damp*(.14+dew*.18);
      }
      if(surfaceKind==9.)roughnessFactor=.54;
    `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
      #include <metalnessmap_fragment>
      if(surfaceKind==2.||surfaceKind==6.)metalnessFactor=.42;
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);
        vec3 rim=mix(vec3(.122,.078,.032),vec3(.075,.103,.14),damp);
        float facingUp=clamp(dot(normal,mat3(viewMatrix)*vec3(.17,.56,-.81)),.0,1.);
        outgoingLight+=wideView*rim*(.22+facingUp*.6)*grazing;
        outgoingLight+=tintOfCompany*wideView*.028;
        #include <opaque_fragment>
        `,
        );
  };
  return material;
}
