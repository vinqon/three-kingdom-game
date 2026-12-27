// Grow small tapered groups of hair from indices on the actual face.
// Each strand carries the root's age delta and expression index. There is
// no second head mesh or extra draw pass. Coordinates are in centimetres.
export function beardRoots(vertices, indices) {
  const roots = [];
  for (const id of new Set(indices)) {
    const i = id * 8;
    const x = vertices[i] * 10.4,
      y = 161 + (vertices[i + 1] - 6.96) * 10,
      z = 1.7 + (vertices[i + 2] - 0.43) * 10;
    if (vertices[i + 6] < 0 || y < 149.6 || y > 156.5 || z < 7.13) continue;
    const w = Math.abs(x);
    const lip = w < 2.65 && z > 10.4 && Math.abs(y - 155.29 + 0.09 * w * w) < 0.397;
    const chin = y < 152.39 - 0.044 * w * w && z > 9.52;
    const jaw = w > 2.25 && w < 6.42 && y < 151.69 + w * 0.75 && z > 7.33;
    if ((lip || chin || jaw) && !(w < 1.68 && y > 152.35 && y < 154.97))
      roots.push({ id, x, y, z, lip, chin });
  }
  return roots;
}
export function growBeard(portrait, rich, emit) {
  const roots = beardRoots(portrait.vertices, portrait.indices);
  let seed = 841;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const p of roots) {
    const side = Math.sign(p.x) || 1,
      inner = Math.abs(p.x);
    const count = rich ? (p.lip ? 5 : 3) : 1;
    for (let k = 0; k < count; k++) {
      const offset = (rand() - 0.5) * 0.38;
      const len = p.lip
        ? 0.26 + rand() * 0.47 + 0.17 * inner
        : p.chin
          ? 1.63 + rand() * 2.09
          : 0.52 + rand() * 1.67;
      const sweep = p.lip
        ? 0.77 + rand() * 0.91
        : p.chin
          ? -0.106 * inner + rand() * 0.25
          : -0.25 - rand() * 0.53;
      const tip = rand() * 0.22 - 0.11;
      const tint = [0x201611, 0x2e211b, 0x39291f, 0x151210, 0x271e18][Math.floor(rand() * 5)];
      const halfWidth = rich ? 0.024 + rand() * 0.061 : 0.119;
      emit(p.id, tint, (u, t) => {
        const w = (u - 0.5) * 2 * halfWidth * (1 - t * 0.94);
        const x = p.x + w + offset + side * t * sweep + Math.sin(t * 5.41) * tip;
        const y = p.y - 0.035 + offset * 0.56 - t * len;
        const z =
          p.z -
          0.113 +
          0.22 * Math.sin(Math.min(1, t * 3.7) * 1.57) +
          (p.lip ? 0.21 : p.chin ? 0.61 : 0.7) * t +
          Math.sin(t * 3.1) * 0.13 +
          w * side * 0.42;
        return [x, y, z];
      });
    }
  }
}
