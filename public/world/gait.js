import { motionData } from './motion-data.js';
const cycles = motionData.map((clip) => clip.map((row) => new Float32Array(row)));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
export function soleHeight(thigh, knee, foot) {
  return (
    87 -
    41 * Math.cos(thigh) -
    38 * Math.cos(thigh + knee) -
    8 * Math.cos(foot) -
    Math.max(-7 * Math.sin(foot), 17.6 * Math.sin(foot))
  );
}
// Interpolate captured joint rotations once per person, with independent
// phases, and retarget the support foot to this character's boot length.
export const strideRate = (id) => ((0.96 + 0.083 * ((id * 0.31830989) % 1)) * 120) / 130;
export const strideCycle = (time, id) => time * strideRate(id) + id * 0.38196601125;
export function gaitAt(time, id, amount, run, out = new Float32Array(12)) {
  const phase = strideCycle(time, id) * 64;
  const index = Math.floor(phase),
    f = phase - index;
  const i = index & 63,
    j = (index + 1) & 63;
  const w = cycles[0],
    r = cycles[1];
  const blend = clamp01(run);
  for (let k = 0; k < 12; k++)
    out[k] = lerp(lerp(w[i][k], w[j][k], f), lerp(r[i][k], r[j][k], f), blend) * amount;
  for (let s = 0; s <= 4; s += 4) {
    out[s + 3] = (out[s + 3] - amount * lerp(s === 0 ? 0.14 : 0.03, 0.43, blend)) * 0.62;
    out[s + 2] = Math.min(1.16, Math.max(-0.41, out[s + 2]));
  }
  const lowest = Math.min(soleHeight(out[0], out[1], out[2]), soleHeight(out[4], out[5], out[6]));
  out[11] = -lowest + blend * amount * clamp01((out[11] + 0.85) / 5.1) * 3.9;
  return out;
}

// Add an asymmetric weight transfer to the captured walk. Solve both
// soles again after the knee angles change so the pelvis cannot float.
export function groundStance(out, id, weight, acting, clock) {
  if (weight <= 0) return out;
  const bias = ((id * 0.834) % 1) - 0.5;
  const phase = clock * (2.41 + ((id * 0.682) % 1)) + id * 1.618;
  const transfer = 0.08 * Math.sin(phase) + 0.11 * acting.advance - 0.086 * acting.recoil;
  const bend = 0.166 + 0.08 * acting.brace + 0.11 * acting.recoil + 0.035 * Math.cos(phase * 0.81);
  for (let k = 0; k <= 4; k += 4) {
    const sign = k === 0 ? 1 : -1;
    out[k] += weight * (-sign * (0.262 + 0.104 * bias) - bend + transfer);
    out[k + 1] += weight * (2 * bend + 0.073 * (1 - sign * acting.advance));
    out[k + 2] *= 1 - 0.66 * weight;
  }
  const left = soleHeight(out[0], out[1], out[2]),
    right = soleHeight(out[4], out[5], out[6]);
  out[11] = -Math.min(left, right);
  return out;
}

// Distance travelled per leg cycle is measured in centimetres here.
// The captured arm and torso curves stay intact. For the legs, solve
// the two bones against the planted footprint and a shared pelvis height.
// The leading boot takes weight just before the opposite foot releases.
// Keeping both complete soles still for that overlap prevents a small
// forward skid that anchoring just the lowest ankle would leave behind.
export const stanceStart = 0.15;
export function plantMarch(out, time, id, pace) {
  const rate = strideRate(id);
  const cycle = strideCycle(time, id) - stanceStart;
  const stride = pace / (rate * 0.00273);
  const reach = stride * 0.275;
  const minimum = 79 - Math.sqrt(Math.max(1, 79 * 79 - reach * reach));
  const dip = 0.5 + 0.5 * Math.cos((cycle - 0.025) * 4 * Math.PI);
  const drop = 2.18 + (minimum - 0.75) * dip;
  out[11] = -drop;
  for (let k = 0; k <= 4; k += 4) {
    const shift = cycle - (k === 0 ? 0 : 0.5);
    const phase = shift - Math.floor(shift);
    const swing = clamp01((phase - 0.55) / 0.45);
    const progress = swing * swing * (3 - 2 * swing);
    const foot = stride * (0.275 - phase + progress);
    const lift = Math.sin(Math.PI * swing);
    const toe = out[k + 2] * 0.76 * Math.min(1, lift * lift * 4.4);
    const gap = lift * lift * (4.84 + 4.15 * Math.cos(Math.PI * swing));
    const sole = 8 * Math.cos(toe) + Math.max(-7 * Math.sin(toe), 17.6 * Math.sin(toe));
    const height = Math.min(87 - drop - sole - gap, Math.sqrt(Math.max(1, 78.96 ** 2 - foot * foot)));
    const knee = Math.acos(
      Math.max(-1, Math.min(1, (foot * foot + height * height - 41 * 41 - 38 * 38) / (2 * 41 * 38))),
    );
    const hip = -Math.atan2(foot, height) - Math.atan2(38 * Math.sin(knee), 41 + 38 * Math.cos(knee));
    out[k] = hip;
    out[k + 1] = knee;
    out[k + 2] = toe;
  }
  out[11] = -Math.min(soleHeight(out[0], out[1], out[2]), soleHeight(out[4], out[5], out[6]));
  return out;
}
