// An original set of city dioramas. The names describe the scenery, not
// claims about the location or survival of real historical buildings.
// Halls: x, z, footprint including eaves, storeys, podium, roof, facing.
// h hip, g gable, o octagonal, p open gallery, s silo, t high terrace.
// Each building has its own footprint in a 13 by 13 local courtyard.
export const sites = {
  xuchang: {
    name: '连阙府',
    color: 0x304352,
    accent: 0x993624,
    garden: 'stone',
    crest: 'twin',
    halls: [
      [-4.28, -1.42, 3.86, 4.48, 4, 1.36, 'h'],
      [4.28, -1.42, 3.86, 4.48, 4, 1.36, 'h'],
      [0, -1.42, 4.9, 2.67, 1, 4.46, 'p'],
      [0, -4.96, 9.2, 2.35, 1, 0.62, 'g'],
      [-4.47, 3.61, 2.92, 3.97, 1, 0.54, 'p', 1],
      [4.47, 3.61, 2.92, 3.97, 1, 0.54, 'p', 1],
    ],
  },
  ye: {
    name: '三台院',
    color: 0x394b4a,
    accent: 0x914330,
    garden: 'stone',
    crest: 'step',
    halls: [
      [0, -2.33, 5.38, 6.32, 3, 3.54, 't'],
      [-4.53, -1.2, 3.13, 4.14, 2, 1.97, 'h'],
      [4.53, -1.2, 3.13, 4.14, 2, 1.97, 'h'],
      [0, 4.35, 7.98, 2.32, 1, 0.58, 'p'],
    ],
  },
  luoyang: {
    name: '重檐正殿',
    color: 0x5f5035,
    accent: 0xa23920,
    garden: 'court',
    crest: 'crown',
    halls: [
      [0, -2.2, 12.3, 7.87, 2, 2.28, 't'],
      [-4.92, 4.29, 2.52, 3.65, 1, 0.64, 'p', 1],
      [4.92, 4.29, 2.52, 3.65, 1, 0.64, 'p', 1],
    ],
  },
  wan: {
    name: '商旅会馆',
    color: 0x484640,
    accent: 0x88472b,
    garden: 'market',
    crest: 'street',
    halls: [
      [-3.71, -2.5, 4.58, 6.27, 2, 0.57, 'g', 1],
      [2.69, -3.54, 7.29, 4.41, 1, 0.51, 'g'],
      [4.38, 1.69, 3.61, 5.57, 2, 0.43, 'p', 1],
      [-2.84, 4.42, 6.56, 2.89, 1, 0.56, 'p'],
    ],
  },
  runan: {
    name: '穗仓',
    color: 0x6a583c,
    accent: 0x88422a,
    garden: 'grain',
    crest: 'street',
    halls: [
      [-4.19, -3.48, 3.68, 3.66, 1, 0.64, 's'],
      [0, -3.56, 4.03, 4.07, 1, 0.74, 's'],
      [4.2, -3.48, 3.7, 3.69, 1, 0.64, 's'],
      [-4.21, 1.18, 3.58, 3.58, 1, 0.51, 's'],
      [2.12, 1.09, 7.61, 3.69, 2, 0.64, 'g'],
      [0.22, 5.08, 9.7, 1.96, 1, 0.38, 'p'],
    ],
  },
  xiangyang: {
    name: '临汉双楼',
    color: 0x303f44,
    accent: 0x89291b,
    garden: 'stone',
    crest: 'pass',
    halls: [
      [-2.36, -2.4, 7.54, 7.37, 3, 2.53, 't'],
      [4.13, -2.37, 4.23, 4.6, 3, 1.3, 'o'],
      [-4.12, 3.92, 3.85, 4, 1, 0.78, 'h'],
      [2.41, 4.26, 7.35, 3.17, 1, 0.84, 'g'],
    ],
  },
  hefei: {
    name: '望津台',
    color: 0x314e51,
    accent: 0x563d2e,
    garden: 'pool',
    crest: 'pass',
    halls: [
      [1.72, -2.02, 7.54, 7.05, 3, 1.96, 'o'],
      [-4.25, -2.31, 3.7, 6.59, 2, 0.67, 'g', 1],
      [-3.95, 3.74, 4.31, 4.47, 2, 0.92, 'o'],
    ],
  },
  shouchun: {
    name: '曲水长廊',
    color: 0x344e45,
    accent: 0x8d4325,
    garden: 'pool',
    crest: 'open',
    halls: [
      [-3.31, -3.28, 5.4, 5.83, 3, 1.61, 'h'],
      [3.14, -4.03, 6.07, 3.54, 1, 0.37, 'p'],
      [4.99, 0.58, 2.1, 5.33, 1, 0.42, 'p', 1],
      [-4.89, 2.75, 2.1, 5.44, 1, 0.42, 'p', 1],
      [3.83, 4.74, 4.59, 2.45, 1, 0.57, 'h'],
    ],
  },
  chengdu: {
    name: '锦苑',
    color: 0x304941,
    accent: 0xa43720,
    garden: 'lotus',
    crest: 'crown',
    halls: [
      [-0.9, -3.23, 10.26, 5.78, 2, 1.16, 'h'],
      [-4.95, 2.34, 2.28, 5.08, 1, 0.48, 'p', 1],
      [5.21, 1.23, 1.82, 2.96, 1, 0.54, 'p', 1],
      [3.75, 4.46, 4.47, 3.26, 2, 0.51, 'o'],
    ],
  },
  guanghan: {
    name: '织彩坊',
    color: 0x4a4a45,
    accent: 0x985536,
    garden: 'silk',
    crest: 'street',
    halls: [
      [-3.46, -3.87, 5.51, 4.71, 1, 0.59, 'g'],
      [2.63, -3.87, 6.02, 4.67, 2, 0.57, 'h'],
      [-4.62, 2.72, 2.89, 6.58, 1, 0.49, 'p', 1],
      [4.21, 2.73, 3.52, 6.51, 1, 0.49, 'p', 1],
    ],
  },
  zitong: {
    name: '杉岭驿',
    color: 0x45403a,
    accent: 0x784028,
    garden: 'pines',
    crest: 'pass',
    halls: [
      [2.42, -2.6, 7.18, 6.49, 2, 2.58, 'g'],
      [-4.05, -3.5, 3.94, 4.35, 3, 1.04, 'p'],
      [-2.12, 3.52, 7.01, 4.24, 1, 0.63, 'g'],
    ],
  },
  hanzhong: {
    name: '群峰阁',
    color: 0x3b454d,
    accent: 0x833926,
    garden: 'pines',
    crest: 'pass',
    halls: [
      [0, -2.98, 5.03, 5.8, 4, 1.79, 'h'],
      [-4.48, -2.85, 3.4, 4.25, 3, 0.94, 'h'],
      [4.48, -2.85, 3.4, 4.25, 3, 0.94, 'h'],
      [0, 3.65, 9.54, 3.6, 1, 0.52, 'p'],
    ],
  },
  ba: {
    name: '山居叠院',
    color: 0x544437,
    accent: 0x6c3425,
    garden: 'pines',
    crest: 'step',
    halls: [
      [-3.91, -3.45, 4.24, 4.87, 3, 2.31, 'g'],
      [2.54, -4.25, 6.63, 3.59, 2, 1.47, 'h'],
      [3.78, 0.65, 4.45, 5.21, 2, 0.76, 'g', 1],
      [-3.78, 1.91, 4.27, 5.16, 1, 1.12, 'p'],
    ],
  },
  yongan: {
    name: '山门阙',
    color: 0x363e47,
    accent: 0x6c3326,
    garden: 'pines',
    crest: 'twin',
    halls: [
      [0, -4.29, 10.57, 3.68, 2, 2.64, 'g'],
      [-3.78, 1.51, 4.47, 5.77, 3, 1.35, 't'],
      [3.78, 1.51, 4.47, 5.77, 3, 1.35, 't'],
    ],
  },
  jiangling: {
    name: '江仓转运院',
    color: 0x524737,
    accent: 0x803b21,
    garden: 'grain',
    crest: 'open',
    halls: [
      [-2.65, -3.14, 6.68, 5.49, 1, 1.14, 'g'],
      [4.11, -3.34, 3.87, 3.82, 1, 0.8, 's'],
      [4.11, 1.28, 3.87, 3.97, 1, 0.8, 's'],
      [-2.72, 2.81, 6.8, 4.8, 2, 0.7, 'h'],
    ],
  },
  wuling: {
    name: '林中鼓楼',
    color: 0x41452e,
    accent: 0x833620,
    garden: 'pines',
    crest: 'open',
    halls: [
      [0, -1.24, 6.9, 7.09, 4, 1.13, 'o'],
      [-4.79, 3.42, 2.67, 4.74, 1, 0.69, 'p', 1],
      [4.79, 3.42, 2.67, 4.74, 1, 0.69, 'p', 1],
    ],
  },
  jianye: {
    name: '江上重阁',
    color: 0x234b4a,
    accent: 0x9d3621,
    garden: 'lotus',
    crest: 'twin',
    halls: [
      [2.26, -2.48, 7.51, 7.22, 4, 1.56, 'o'],
      [-4.06, -3, 3.69, 5.95, 2, 1.09, 'h'],
      [-4.17, 2.14, 3.36, 3.89, 2, 0.69, 'o'],
      [4.76, 3.56, 2.3, 4.55, 1, 0.38, 'p', 1],
    ],
  },
  guangling: {
    name: '运河货栈',
    color: 0x40414a,
    accent: 0x70402b,
    garden: 'market',
    crest: 'street',
    halls: [
      [-4.39, -0.86, 3.16, 9.31, 2, 0.7, 'g', 1],
      [1.82, -4.27, 7.93, 3.21, 2, 0.62, 'h'],
      [4.39, 1.96, 3.19, 7.46, 1, 0.55, 'p', 1],
    ],
  },
  lujiang: {
    name: '湖畔长轩',
    color: 0x48473a,
    accent: 0x84402c,
    garden: 'pool',
    crest: 'open',
    halls: [
      [-2.24, -3.96, 7.64, 4.11, 2, 0.84, 'g'],
      [4.13, -0.77, 3.78, 9.83, 2, 1.34, 'h', 1],
      [-4.2, 1.02, 3.63, 4.5, 1, 0.61, 'p'],
    ],
  },
  chaisang: {
    name: '帆影楼',
    color: 0x324952,
    accent: 0x793921,
    garden: 'stone',
    crest: 'step',
    halls: [
      [-2.4, -2.5, 6.97, 6.91, 3, 1.12, 'g'],
      [4, -2.88, 3.9, 5.55, 2, 0.63, 'h', 1],
      [0, 4.22, 11.62, 3.44, 1, 0.76, 'p'],
    ],
  },
  changsha: {
    name: '百工坊',
    color: 0x574544,
    accent: 0x9e482b,
    garden: 'silk',
    crest: 'street',
    halls: [
      [0, -4, 11.83, 4.03, 1, 0.74, 'h'],
      [-4.37, 2.08, 3.4, 7.68, 2, 0.69, 'g', 1],
      [4.18, 2.11, 3.68, 7.51, 1, 0.69, 'g', 1],
      [0, 3.19, 3.92, 3.98, 2, 0.75, 'o'],
    ],
  },
  yuzhang: {
    name: '书院双斋',
    color: 0x373d45,
    accent: 0x8a4c33,
    garden: 'court',
    crest: 'twin',
    halls: [
      [-3.14, -2.06, 5.61, 7.76, 2, 0.71, 'g', 1],
      [3.14, -2.06, 5.61, 7.76, 2, 0.71, 'g', 1],
      [0, 4.31, 8.78, 3.06, 1, 0.43, 'p'],
    ],
  },
  wujun: {
    name: '水榭花园',
    color: 0x384e4d,
    accent: 0xa05438,
    garden: 'lotus',
    crest: 'open',
    halls: [
      [-2.83, -3.76, 6.57, 4.45, 2, 0.68, 'h'],
      [4.17, -3.42, 3.72, 4.98, 2, 0.55, 'o'],
      [-4.85, 1.98, 2.1, 5.74, 1, 0.46, 'p', 1],
      [3.95, 4.06, 4.18, 3.79, 1, 0.43, 'p'],
    ],
  },
  kuaiji: {
    name: '云岭高台',
    color: 0x464039,
    accent: 0x843728,
    garden: 'pines',
    crest: 'step',
    halls: [
      [0, -2.79, 8.67, 6.56, 3, 3.44, 'o'],
      [-4.32, 3.26, 3.71, 4.91, 1, 0.61, 'g', 1],
      [4.32, 3.26, 3.71, 4.91, 1, 0.61, 'g', 1],
    ],
  },
};

export function courtFrame(plan) {
  const [w, d] = plan;
  const s = (Math.min(w, d) - 5.4) / 13;
  return { x: -w * 0.5 - 0.21, z: -d * 0.5 - 0.21, s, h: 0.46 + 0.54 * s };
}
export function landmarkView(city, plan, aspect, time = 0.55) {
  const { x, z, s, h } = courtFrame(plan);
  const site = sites[city.id];
  const top = ([, , , , n, base, kind]) =>
    base +
    (kind === 's'
      ? 4.66
      : kind === 't'
        ? n * 3.29 + 1.06
        : kind === 'p'
          ? n * 1.93 + 0.56
          : kind === 'o'
            ? n * 2.41 + 1.7
            : n * 2.44 + 0.92);
  const high = Math.max(...site.halls.map(top));
  const narrow = aspect < 0.95;
  const u = time * time * (3 - 2 * time);
  const r = plan[5],
    a = -0.37 + u * 0.94;
  const pitch = (narrow ? 0.52 : 0.285) + 0.239 * u;
  const cx = x + 0.1 * s,
    cz = z - 0.63 * s,
    y = high * h * 0.486;
  // Fit the eaves and the podium in the frustum, even in portrait.
  // Corners at the front are closer to the lens than the ridge line.
  let dist = 8;
  const fit = (dx, dz, height) => {
    const horizontal = dx * s * Math.cos(a) - (dz + 0.63) * s * Math.sin(a);
    const along = dx * s * Math.sin(a) + (dz + 0.63) * s * Math.cos(a);
    const up = height * h - y;
    const vertical = up * Math.cos(pitch) - along * Math.sin(pitch);
    const near = along * Math.cos(pitch) + up * Math.sin(pitch);
    dist = Math.max(dist, near + Math.max(Math.abs(horizontal) / aspect, Math.abs(vertical)) / 0.362);
  };
  for (const hall of site.halls) {
    const [gx, gz, w, d, n, base, kind] = hall;
    const cap = top(hall);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        fit(gx + i * w * 0.436, gz + j * d * 0.44, Math.min(base, 0.33));
        fit(gx + i * w * 0.42, gz + j * d * 0.41, cap - 1.28);
        fit(gx + i * w * (kind === 'o' ? 0.015 : 0.32), gz + j * d * 0.09, cap);
      }
  }
  return {
    name: '地标',
    x: city.position.x + cx * Math.cos(r) + cz * Math.sin(r),
    z: city.position.y + cz * Math.cos(r) - cx * Math.sin(r),
    y,
    yaw: r + a,
    pitch,
    distance: dist,
  };
}

// Local lamp locations are shared by the masonry and lighting passes.
export function courtLights(id) {
  const hall = sites[id].halls.find((item) => item[6] !== 's' && !item[7]) || sites[id].halls[0];
  const [x, z, w, d, , base, kind, turn] = hall;
  const width = turn ? d : w,
    depth = turn ? w : d;
  const result = [];
  for (const side of [-1, 1]) {
    if (kind === 'o') {
      result.push([x + side * w * 0.261, base + 1.32, z + d * 0.342, 2.02]);
    } else {
      result.push([
        x + side * width * 0.338,
        base + (kind === 't' ? 1.45 : 1.06),
        z + depth * 0.36 + 0.44,
        2.65,
      ]);
    }
    result.push([side * 1.72, 1.07, 5.91, 1.43]);
  }
  return result;
}
