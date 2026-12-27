import * as T from '../vendor/three/three.module.min.js';

// Accumulate the portable lanterns in a camera-local grid. Each texel
// stores irradiance and the weighted altitude of its light sources. A
// depth comparison at resolve time prevents a roof above a column from
// catching light through the ceiling.
const side = 128,
  perUnit = 4;
export function lanternField() {
  const pixels = new Uint8Array(side * side * 2);
  const data = new T.DataTexture(pixels, side, side, T.RGFormat);
  data.minFilter = data.magFilter = T.LinearFilter;
  const center = new T.Vector2();
  const work = new Float32Array(pixels.length);
  let active = false;
  return {
    data,
    center,
    get active() {
      return active;
    },
    update(focus, lights, count, time, brightness) {
      active = false;
      if (!count || brightness <= 0) return;
      center.set(Math.round(focus.x * perUnit) / perUnit, Math.round(focus.z * perUnit) / perUnit);
      work.fill(0);
      for (let k = 0; k < count; k++) {
        const { location: p, watch } = lights[k];
        if (watch) continue;
        const u = (p.x - center.x) * perUnit + side * 0.5 - 0.5;
        const v = (p.z - center.y) * perUnit + side * 0.5 - 0.5;
        if (u < -5 || v < -5 || u > side + 5 || v > side + 5) continue;
        const power = (0.79 + 0.096 * Math.sin(6.18 * time + p.z * 3)) * (0.52 + 0.48 * brightness);
        active = true;
        for (let j = Math.max(0, Math.ceil(v - 5)); j <= Math.min(side - 1, v + 5); j++) {
          for (let i = Math.max(0, Math.ceil(u - 5)); i <= Math.min(side - 1, u + 5); i++) {
            const r2 = (i - u) ** 2 + (j - v) ** 2;
            if (r2 >= 25) continue;
            const value = (power * (1 - r2 / 25) ** 2) / (1 + r2 * 0.22);
            const q = 2 * (i + j * side);
            work[q] += value;
            work[q + 1] += value * p.y;
          }
        }
      }
      if (!active) return;
      for (let i = 0; i < pixels.length; i += 2) {
        pixels[i] = Math.min(255, Math.round(work[i] * 225));
        pixels[i + 1] = Math.min(
          255,
          Math.max(0, Math.round((255 * (work[i] > 0.0001 ? work[i + 1] / work[i] : 0)) / 4)),
        );
      }
      data.needsUpdate = true;
    },
    dispose() {
      data.dispose();
    },
  };
}
export const localLight = `
uniform sampler2D handLights;
uniform vec2 handLightCenter;
uniform float handLightWeight;
vec3 lampBounce(vec3 colour,vec3 point){
  if(handLightWeight<.001)return colour;
  vec2 uv=(point.xz-handLightCenter)*.03125+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.499)return colour;
  vec2 power=texture2D(handLights,uv).rg;
  float elevation=power.y*4.-point.y;
  float attenuation=1.-smoothstep(.24,1.28,abs(elevation));
  float radial=power.x*attenuation*handLightWeight;
  vec3 bounce=vec3(.205,.087,.023)*(.16+2.8*min(colour,vec3(.32)));
  return colour+radial*bounce;
}
`;
