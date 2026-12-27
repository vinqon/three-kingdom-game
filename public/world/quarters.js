// Four corner compounds, clockwise from the south-west (map +z).
// These are gameplay layouts, not archaeological site plans.
export const quarters = {
  xuchang: ['parade', 'archive', 'court', 'residences'],
  ye: ['terrace', 'parade', 'drum', 'kilns'],
  luoyang: ['court', 'gallery', 'court', 'garden'],
  wan: ['arcade', 'kilns', 'archive', 'inn'],
  runan: ['granary', 'granary', 'garden', 'kilns'],
  xiangyang: ['drum', 'terrace', 'barracks', 'parade'],
  hefei: ['barracks', 'parade', 'drum', 'garden'],
  shouchun: ['gallery', 'granary', 'garden', 'terrace'],
  chengdu: ['garden', 'court', 'gallery', 'silk'],
  guanghan: ['silk', 'garden', 'kilns', 'arcade'],
  zitong: ['barracks', 'kilns', 'drum', 'terrace'],
  hanzhong: ['terrace', 'parade', 'barracks', 'drum'],
  ba: ['garden', 'inn', 'terrace', 'residences'],
  yongan: ['drum', 'barracks', 'gallery', 'terrace'],
  jiangling: ['arcade', 'granary', 'granary', 'residences'],
  wuling: ['inn', 'barracks', 'garden', 'parade'],
  jianye: ['gallery', 'garden', 'terrace', 'court'],
  guangling: ['arcade', 'inn', 'garden', 'silk'],
  lujiang: ['barracks', 'residences', 'parade', 'granary'],
  chaisang: ['granary', 'terrace', 'inn', 'kilns'],
  changsha: ['silk', 'arcade', 'garden', 'inn'],
  yuzhang: ['residences', 'kilns', 'garden', 'archive'],
  wujun: ['garden', 'silk', 'gallery', 'archive'],
  kuaiji: ['terrace', 'residences', 'kilns', 'garden'],
};

export function buildCompound(id, index, x, z, sx, sz, { box, part, hall, roof, trim, seed, low }) {
  const type = quarters[id][index];
  const oak = 0x5d3927,
    plaster = 0xd5c59f,
    slate = 0x434b4f,
    red = 0x953e2d;
  const column = (u, v, y, r, h, tint = oak) => part(2, x + u, y, z + v, r, h, r, tint);
  function stage(y, w, d, h = 0.3) {
    box(x, y - h / 2, z, w, h, d, 0x837762);
    box(x, y + 0.025, z, w + 0.16, 0.095, d + 0.17, 0xb7a383);
  }
  function gallery(y, w, d) {
    stage(y, w, d, 0.25);
    for (const s of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        column(j * w * 0.218, s * d * 0.42, y + 0.81, 0.1, 1.62, red);
        column(j * w * 0.218, s * d * 0.42, y + 0.16, 0.15, 0.18, 0x90826a);
      }
      box(x, y + 1.51, z + s * d * 0.415, w + 0.26, 0.26, 0.23, oak);
      box(x, y + 0.54, z + s * d * 0.455, w, 0.092, 0.084, red);
      for (let j = -7; j <= 7; j++) box(x + w * 0.065 * j, y + 0.33, z + s * d * 0.455, 0.044, 0.53, 0.05, red);
    }
    roof(x, y + 1.72, z, w + 0.92, 1.12, d + 0.94, slate);
  }
  if (type === 'drum' || type === 'terrace') {
    const base = type === 'drum' ? 1.9 : 2.9;
    stage(base, 4.34, 4.1, base - 0.16);
    for (let j = 0; j < 4; j++)
      box(x, base * 0.5, z, 4.88 - j * 0.15, base * (j + 1) * 0.232, 4.63 - j * 0.13, 0x8b7965);
    gallery(base, 4.34, 4.1);
    if (type === 'drum') {
      column(0, 0, base + 0.88, 0.68, 1.12, red);
      for (const h of [0.36, 1.41]) column(0, 0, base + h, 0.72, 0.091, 0xceab74);
      gallery(base + 2.58, 3.45, 3.23);
    } else hall(x, z, base + 2.6, 2.47, 2.52, 2);
  } else if (type === 'court' || type === 'archive') {
    stage(0.63, 4.88, 5.2, 0.46);
    hall(x, z, 0.7, 3.86, 3.47, type === 'court' ? 2 : 1, true);
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) box(x + s * 2.1, 0.56, z + (1.36 + j * 0.33) * sz, 0.14, 0.72, 0.14, red);
  } else if (type === 'garden') {
    stage(0.28, 5.1, 5.5, 0.12);
    box(x, 0.36, z, 4.81, 0.06, 5.06, 0x366562);
    box(x, 0.48, z, 0.85, 0.19, 5.4, oak);
    for (const s of [-1, 1]) {
      const u = 1.74 * s;
      column(u, -s * 1.32, 1.42, 0.13, 2.2);
      for (let j = 0; j < 5; j++) {
        const r = 0.53 + seed() * 0.72;
        part(
          4,
          x + u + seed() - 0.5,
          2.26 + seed() * 1.21,
          z - s * 1.32 + seed() - 0.5,
          r,
          r * 0.74,
          r * 0.87,
          seed() > 0.4 ? 0x506137 : 0x829149,
        );
      }
    }
    roof(x, 1.83, z, 2.45, 1.05, 2.45, 0x38625b);
    for (const u of [-0.72, 0.72]) for (const v of [-0.72, 0.72]) column(u, v, 1.02, 0.056, 1.62, red);
  } else if (type === 'granary') {
    for (const v of [-1.73, 1.73]) {
      column(0, v, 1.61, 1.55, 2.93, 0xc5a574);
      part(3, x, 3.75, z + v, 1.91, 1.68, 1.91, 0x9f8247);
      for (const y of [0.52, 1.86, 2.83]) column(0, v, y, 1.58, 0.095, 0x674b33);
      for (let j = 0; j < 10; j++)
        column(1.51 * Math.cos(0.6283 * j), v + 1.51 * Math.sin(0.6283 * j), 1.56, 0.074, 2.8);
    }
  } else if (type === 'kilns') {
    for (const s of [-1, 1]) {
      const u = 1.25 * s;
      column(u, 0, 1.03, 1.04, 1.76, 0x966043);
      part(4, x + u, 1.82, z, 1.08, 1.18, 1.13, 0x9c6648);
      column(u, -0.4, 2.84, 0.38, 2.12, 0x675342);
      column(u, -0.4, 3.91, 0.47, 0.17, 0x514537);
      box(x + u, 0.93, z + 1, 0.74, 1.13, 0.22, 0x37271f);
    }
  } else if (type === 'gallery' || type === 'parade') {
    gallery(0.49, 4.27, type === 'gallery' ? 5.34 : 3.47);
    if (type === 'parade')
      for (const s of [-1, 1]) {
        column(s * 1.67, 2.52, 2.27, 0.053, 4.4);
        box(x + s * 1.67 + 0.39, 3.69, z + 2.52, 0.78, 1.25, 0.032, 0x944431);
      }
  } else if (type === 'barracks' || type === 'silk') {
    for (const s of [-1, 1]) {
      const v = s * 1.66;
      for (const u of [-1.72, 1.72]) for (const t of [-1, 1]) column(u, v + t * 0.91, 0.98, 0.063, 1.64);
      roof(x, 1.72, z + v, 4.15, 1.05, 2.61, type === 'barracks' ? 0x887453 : s === 1 ? 0x9d5941 : 0xae915f);
      box(x, 0.83, z + v, 3.4, 1.24, 1.46, type === 'silk' ? plaster : 0x796142);
      if (type === 'silk')
        for (let j = 0; j < 6; j++)
          box(
            x - 1.3 + j * 0.51,
            1.08,
            z + v + sz * 0.83,
            0.39,
            0.89,
            0.034,
            [0x8c3731, 0xbb9757, 0x325958][j % 3],
          );
    }
  } else {
    for (const v of [-1.58, 1.58]) {
      hall(x, z + v, 0.21, 3.47, 1.87, type === 'inn' && v < 0 ? 2 : 1);
    }
    if (type === 'arcade' || type === 'inn') trim.market(x - sx * 1.98, z, -sx, index);
  }
}
