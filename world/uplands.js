// A gently folded range with nested ridges. The outer ranges are higher.
// The input is continuous in map coordinates so both mesh resolutions
// have the same ridgelines. Riverbeds, roads and towns are applied separately.
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
export function uplands(x, z, noise) {
  const a = noise(0.0104 * x + 13.1, z * 0.0126) - 0.5;
  const b = noise(0.0137 * x, z * 0.0081 - 31.6) - 0.5;
  const u = x + 56 * a + 11 * (noise(x * 0.034, z * 0.042) - 0.5);
  const v = z + 53 * b + 13 * (noise(z * 0.033, x * 0.041) - 0.5);
  const outside = ease(Math.max(83 - x, x - 945, 91 - z, z - 624) / 147);
  const region = noise(u / 137 + 21, v / 90) + outside * 0.594 + 0.162 * ease((396 - x) / 228);
  const mass = ease((region - 0.356) * 1.57);
  let strength = 1,
    total = 0;
  let p = u * 0.0151 + v * 0.0082,
    q = v * 0.0132 - u * 0.0036;
  for (let i = 0; i < 5; i++) {
    const crest = 1 - Math.abs(noise(p, q) * 2 - 1);
    const ridge = crest * crest;
    total += strength * ridge;
    strength *= 0.47 * (0.77 + 0.38 * crest);
    const t = p;
    p = p * 1.74 + q * 0.86 + 7.29;
    q = q * 1.76 - t * 0.86 - 23.51;
  }
  const foothills = 1.52 * noise(x * 0.086, z * 0.071) + 0.62 * noise(u * 0.276, v * 0.283);
  return foothills + mass * (0.33 + mass * 0.67) * (8.1 + 29.8 * total + 11.2 * noise(u * 0.013, v * 0.018));
}

// Islands and tidal inlets are confined to the open ocean. The river
// mouths and the original mainland passages keep their fixed locations.
export function littoral(x, z, noise) {
  const shelf = ease((x - 953) / 55);
  const fold =
    noise(x * 0.02, z * 0.027) * 0.58 +
    noise(x * 0.047, z * 0.052) * 0.29 +
    noise(x * 0.132, z * 0.11) * 0.13;
  const bars = 18.7 * (fold - 0.43) + 4.8 * (noise(x * 0.0097, z * 0.011) - 0.55);
  return shelf * bars;
}
