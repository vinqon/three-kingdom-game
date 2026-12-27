// The four cuts are visual choices only. Stable scene IDs survive a change
// of camera, movement through the ranks and a replay of the same command.
export const styles = ['guard', 'wrapped', 'coat', 'mantle'];
export const leadFile = 6;
export function wardrobe(id, featured = false) {
  if (featured) return 3;
  let x = Math.imul(id ^ (id >>> 8), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  const ticket = ((x ^ (x >>> 16)) >>> 0) % 100;
  return ticket < 41 ? 0 : ticket < 69 ? 1 : 2;
}
export function uniformSlot(style, level) {
  return style === 0 ? level : 9 + (style - 1) * 3 + level;
}
export const fabric = { mantle: 11, wrap: 12, edge: 13, plume: 14, quilt: 15, fringe: 17 };

// Reuse the same sculpting space, joint numbers and material palette as
// the base character. Pieces that move with the skull use joint 3.
export function dressUniform(style, { loft, oval, line, patch, rich, standard }) {
  const trim = 6,
    hide = 3,
    hair = 7;
  const ochre = 0xc89c57,
    ecru = 0xc6a678,
    brown = 0x432617,
    smoke = 0x211c19;
  const n = rich ? 36 : standard ? 18 : 9;
  const ball = (x, y, z, r, mat, color) => oval(x, y, z, r, r, r, 3, mat, color, rich ? 9 : 5);
  function cord(route, r, joint, mat, color) {
    for (let i = 1; i < route.length; i++) line(route[i - 1], route[i], r, joint, mat, color, rich ? 7 : 4);
  }
  function band(y, w, d, h, mat, c, fold = 0) {
    loft(
      0,
      1,
      [
        [y, w, d],
        [y + h * 0.42, w + 0.14, d + 0.13],
        [y + h, w, d],
      ],
      3,
      mat,
      c,
      n,
      fold,
    );
  }
  function clothHair() {
    // Draw the dark hair below the band around the ears and neck only.
    loft(
      0,
      0.63,
      [
        [149.5, 6.73, 9.71],
        [152.6, 7.69, 10.62],
        [155.2, 8.56, 11.29],
        [164.4, 9.15, 11.87],
        [167.5, 8.98, 11.2],
      ],
      3,
      hair,
      smoke,
      n,
      0.021,
      4.52,
      0.882,
    );
    loft(
      0,
      0.67,
      [
        [163.38, 9.13, 11.73],
        [167, 9.32, 11.35],
        [170.6, 8.47, 10.35],
        [173.42, 6.17, 7.27],
        [175.31, 0.3, 0.45],
      ],
      3,
      hair,
      0x29201a,
      n,
      0.027,
    );
    oval(0, 175.2, -2.9, 4.2, 4.77, 4.95, 3, hair, smoke, rich ? 18 : 10);
    band(172.15, 4.65, 6.32, 1.73, fabric.wrap, brown, 0.06);
    if (standard) {
      for (const s of [-1, 1]) {
        oval(8.26 * s, 157.52, 0.08, 1.08, 2.54, 1.28, 3, 4, 0xab7652, 10);
        oval(8.78 * s, 157.62, 0.34, 0.55, 1.49, 0.85, 3, 4, 0x82412e, 8);
        line([s * 6.75, 163.7, 8.14], [s * 7.44, 155.64, 5.85], 0.62, 3, hair, smoke, 6);
      }
      for (let i = 0; i < (rich ? 21 : 8); i++) {
        const t = (i / ((rich ? 21 : 8) - 1) - 0.5) * 2.77;
        cord(
          [
            [9.08 * Math.sin(t), 166, 1 + 11.81 * Math.cos(t)],
            [7.92 * Math.sin(t), 171.34, 0.68 + 9.48 * Math.cos(t)],
            [3.7 * Math.sin(t), 174, 0.1 + 4.6 * Math.cos(t)],
          ],
          rich ? 0.103 : 0.18,
          3,
          hair,
          i % 3 ? 0x352722 : 0x1c1716,
        );
      }
    }
  }
  if (style === 'wrapped') {
    clothHair();
    loft(
      0,
      0.81,
      [
        [162.8, 9.55, 12.05],
        [163.56, 9.92, 12.37],
        [165.31, 9.72, 12.13],
        [166.22, 10.01, 12.32],
        [167.68, 9.59, 11.82],
        [168.1, 9.29, 11.23],
      ],
      3,
      fabric.wrap,
      0xffffff,
      n,
      0.021,
    );
    oval(-6.23, 163.55, -8.93, 3.94, 2.57, 2.62, 3, fabric.wrap, 0xffffff, 10);
    if (standard) {
      for (const sign of [-1, 1]) {
        patch(
          4,
          9,
          (u, t) => [
            -6.2 - 4.6 * t + sign * t * 4.2 + (u - 0.5) * 3.17,
            163 - t * (sign > 0 ? 23 : 18),
            -9 - t * 11 - 0.8 * Math.sin(u * 5 + t * 8),
          ],
          3,
          fabric.fringe,
          0xffffff,
        );
      }
    }
  }
  if (style === 'coat') {
    clothHair();
    loft(
      0,
      0.36,
      [
        [162.45, 9.83, 12.39],
        [164, 10.45, 12.83],
        [167, 10.52, 12.52],
        [170.25, 10.1, 11.89, 0, -1.3],
        [172.5, 9.45, 11.96, 0, -2.37],
        [174.1, 8.63, 10.51, 0, -3.74],
        [176.71, 6.7, 7.61, 0, -5.94],
        [180.3, 3.57, 3.8, 0, -5.11],
        [181.21, 0.16, 0.31, 0, -5.05],
      ],
      3,
      fabric.quilt,
      0x38312b,
      n,
      0.051,
    );
    band(162.69, 10.51, 12.45, 2.51, hide, brown, 0.024);
    if (standard) band(163.42, 10.71, 12.72, 0.38, trim, ecru);
  }
  if (style === 'wrapped' || style === 'coat') {
    const sash = style === 'coat';
    // Overlapping lapels and a gathered belt. The short jacket leaves
    // room at the knees when running. Quilting follows the garment UVs.
    loft(
      0,
      0,
      [
        [135, 15.8, 13.4],
        [139.4, 14.08, 12.88],
        [144, 11.35, 10.94],
        [148, 8.97, 9.39],
        [149.4, 7.48, 7.6],
        [148.6, 6, 6],
      ],
      0,
      sash ? fabric.wrap : fabric.quilt,
      sash ? 0xffffff : 0x513729,
      n,
      0.06,
    );
    loft(
      0,
      0,
      [
        [92.2, 22.8, 17.8],
        [93.9, 23.33, 18.42],
        [96.81, 23.29, 18.06],
        [99.37, 23.38, 18.3],
        [102.4, 22.83, 17.57],
        [103.16, 22.18, 17.21],
      ],
      0,
      sash ? fabric.quilt : fabric.wrap,
      sash ? 0x362b26 : 0xffffff,
      n,
      0.024,
    );
    if (!standard) return;
    const sign = sash ? -1 : 1;
    const edge = [
      [10, 144, 7.92],
      [9, 140, 12.26],
      [5, 135, 15.34],
      [1, 130, 17.65],
      [-6, 123, 17.02],
      [-12, 116, 14.55],
      [-16.83, 109, 10.32],
      [-18.9, 103, 8.2],
    ].map(([x, y, z]) => [x * sign, y, z]);
    cord(edge, 2.16, 0, hide, 0x583120);
    cord(
      edge.map(([x, y, z]) => [x + 0.82 * sign, y, z + 1.92]),
      0.281,
      0,
      trim,
      ecru,
    );
    oval(12 * sign, 96.65, 15.91, 3.28, 3.82, 3.4, 0, hide, brown);
    for (let k = 0; k < 2; k++) {
      patch(
        4,
        10,
        (u, t) => [
          (11.3 + 8.31 * t + k * 2.31 + (u - 0.5) * 4.78) * sign,
          96.8 - (18.21 + 10 * k) * t,
          16.6 + t * 2.1 + 1.25 * Math.sin(t * 8 + u * 3),
        ],
        0,
        fabric.wrap,
        0xffffff,
      );
    }
    if (sash)
      for (const s of [-1, 1]) {
        loft(
          18.6 * s,
          8.2,
          [
            [80.1, 4.11, 3.2],
            [82.34, 5.7, 4.57],
            [91, 5.63, 4.15],
            [93.5, 4.08, 3.67],
          ],
          0,
          hide,
          0x593726,
          10,
          0.058,
        );
        oval(18.6 * s, 89, 12.53, 1.13, 1.05, 0.59, 0, trim, ochre);
      }
  }
  if (style === 'guard') {
    band(174.09, 3.37, 4.31, 0.77, trim, ochre);
    if (standard) ball(0, 174.89, 1, 1.68, trim, 0x846036);
  }
  if (style !== 'mantle') return;
  // Folded mantle. Back and shoulder yoke are two-sided surfaces, with
  // their free ends advanced by the same clock as the body and shadow.
  const back = (u, t) => {
    const a = (u - 0.5) * 2;
    const fold = Math.cos(a * 17 + t * 0.83) + 0.46 * Math.sin(a * 29 - t * 2.4);
    return [
      a * (24.5 + t * 6),
      143 - 85 * t + 4.61 * t * a * a + fold * t * 1.28,
      -10.8 - 11.4 * Math.sin(Math.min(1, t * 2) * 1.57) - 9.3 * t + fold * (1.91 + 1.47 * t) + a * a * 4.51,
    ];
  };
  patch(rich ? 40 : standard ? 23 : 9, rich ? 25 : standard ? 12 : 5, back, 0, fabric.mantle, 0xffffff);
  const rows = [
    [147.52, 11.27, 11.76],
    [146.06, 19.83, 14.41],
    [145.24, 27.47, 16.58],
    [143.36, 32.61, 18.9],
    [139.83, 35.32, 21.32],
    [135.64, 36.77, 22.45],
    [131.42, 37.33, 23.77],
    [126.14, 38.25, 24.24],
  ];
  const cape = (u, t) => {
    const a = -1.114 + u * (Math.PI + 2.228);
    const x = Math.cos(a),
      z = -Math.sin(a);
    const wave = Math.sin(22 * a + 0.83 * t) + Math.sin(37 * a - 2.45 * t) * 0.42;
    const row = Math.min(6, Math.floor(t * 7)),
      v = t * 7 - row;
    const [y, w, d] = rows[row].map((q, j) => q + (rows[row + 1][j] - q) * v);
    return [
      x * (w + wave * t * 0.62),
      y + 1.26 * wave * t * t - 1.3 * t * Math.cos(2 * a),
      z * (d + wave * t * 0.96) - 1.2 * t,
    ];
  };
  patch(rich ? 64 : standard ? 33 : 14, rich ? 21 : standard ? 14 : 7, cape, 0, fabric.mantle, 0xffffff);
  if (standard) {
    for (const s of [-1, 1]) {
      const x = 15.98 * s,
        y = 136.1,
        z = 19.63;
      oval(x, y, z - 0.95, 3.17, 3.26, 1.62, 0, hide, brown, 16);
      oval(x, y, z, 2.96, 2.97, 0.85, 0, trim, 0xaa7c38, 16);
      oval(x, y, z + 0.36, 2.35, 2.35, 0.68, 0, hide, 0x48341d, 16);
      oval(x, y, z + 0.79, 1.75, 1.75, 0.71, 0, trim, 0xb99058, 12);
      oval(x, y, z + 1.22, 0.91, 0.91, 0.51, 0, hide, 0x56251a);
      if (rich)
        for (let j = 0; j < 12; j++) {
          const a = (Math.PI * j) / 6;
          oval(
            x + 2.25 * Math.cos(a),
            y + 2.25 * Math.sin(a),
            z + 0.81,
            0.195,
            0.195,
            0.146,
            0,
            trim,
            ochre,
            5,
          );
        }
      for (let k = 0; k < 2; k++) {
        const row = [];
        for (let j = 0; j <= 14; j++) {
          const u = j / 14;
          row.push([s * 15.91 * u, 129.6 + 6.3 * u * u - k * 1.51 * (1 - u), 18.04 + u * u * 2.18]);
        }
        cord(row, 0.262, 0, trim, k === 0 ? ochre : 0x996739);
      }
    }
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4,
        route = [];
      for (const [y, w, d] of [
        [164, 10.1, 12.2],
        [166.6, 9.75, 11.72],
        [169.55, 8.71, 10.27],
        [172, 7.28, 8.61],
        [173.7, 5.36, 6.37],
        [175, 3.31, 4.31],
      ]) {
        route.push([w * Math.sin(a), y, 1.08 + d * Math.cos(a)]);
      }
      cord(route, 0.234, 3, trim, 0xb68c54);
    }
    band(163.21, 10.16, 12.25, 1.49, fabric.edge, 0xb7975b);
    for (const s of [-1, 1]) {
      cord(
        [
          [0, 163.86, 13.42],
          [s * 1.91, 166.01, 13.06],
          [s * 1.06, 167.37, 12.44],
          [0, 170.35, 11.32],
        ],
        0.401,
        3,
        trim,
        ochre,
      );
      for (let j = 1; j < 8; j++) {
        const a = j * 0.38;
        ball(s * 10.28 * Math.sin(a), 164.2, 1 + 12.52 * Math.cos(a), 0.245, trim, ecru);
      }
    }
    ball(0, 166.21, 13.25, 0.977, trim, 0xe3b970);
    ball(0, 166.26, 13.94, 0.642, 3, 0x702a1c);
  }
  loft(
    0,
    0.72,
    [
      [174, 4.4, 4.71],
      [175.84, 3.13, 3.1],
      [178.08, 2.14, 2.16],
      [179.13, 2.47, 2.54],
    ],
    3,
    trim,
    ochre,
    n,
  );
  const tails = rich ? 36 : standard ? 17 : 5;
  for (let j = 0; j < tails; j++) {
    const a = j * 2.4,
      offset = (j % 7) / 7;
    patch(
      3,
      rich ? 14 : standard ? 8 : 4,
      (u, t) => {
        const wave = 0.82 + Math.sin(t * 3.14159) * 1.52;
        return [
          (u - 0.5) * (1.14 - 1.096 * t) + Math.sin(a) * wave * 1.52 + t * t * (2.59 + Math.cos(a) * 3.45),
          178.55 +
            Math.sin(t * 3.4) * (8.48 + offset * 3.3) -
            (9 + offset * 9) * t * t +
            Math.cos(a) * wave * 1.42,
          0.78 - (22 + offset * 12) * t * t + Math.cos(a) * wave,
        ];
      },
      3,
      fabric.plume,
      0xffffff,
    );
  }
}

// Cast the whole company before it leaves town. Avoid repeating a run of
// identical silhouettes, including when the two outer files meet.
export function castUniforms(rosters, attackerSeed, defenderSeed) {
  const cast = rosters.map(({ initial }, side) => {
    const result = new Uint8Array(initial);
    const base = side ? defenderSeed : attackerSeed;
    for (let i = 0; i < initial; i++) {
      let style = wardrobe(base + i, i === leadFile);
      if (i >= 2 && result[i - 2] === style && result[i - 1] === style)
        style = (style + 1 + ((base + i) % 2)) % 3;
      result[i] = style;
    }
    return result;
  });
  if (cast.length === 2) {
    const { columns } = rosters[0];
    const left = rosters[0].performers[columns - 1].id;
    const right = rosters[1].performers[columns - 1].id;
    if (cast[0][left] === cast[1][right] && right !== leadFile) cast[1][right] = (cast[1][right] + 1) % 3;
  }
  return cast;
}
