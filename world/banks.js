import * as T from '../vendor/three/three.module.min.js';

// Water, roots and rocks use the terrain actually drawn on this device.
// The mesh has two triangles per quad. Sampling its diagonal matters on
// steep banks, especially at the lower terrain resolution on phones.
export function riverBed(plane) {
  const { width, height, widthSegments: nx, heightSegments: nz } = plane.parameters;
  const y = plane.attributes.position;
  const bytes = new Uint8Array(y.count);
  for (let i = 0; i < y.count; i++) bytes[i] = Math.round(255 * T.MathUtils.clamp((y.getY(i) + 3) / 4, 0, 1));
  const map = new T.DataTexture(bytes, nx + 1, nz + 1, T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const size = new T.Vector2(nx + 1, nz + 1);
  function level(x, z) {
    const u = T.MathUtils.clamp(((x - 500) / width + 0.5) * nx, 0, nx - 0.0001);
    const v = T.MathUtils.clamp(((z - 365) / height + 0.5) * nz, 0, nz - 0.0001);
    const a = Math.floor(u),
      b = Math.floor(v);
    const i = b * (nx + 1) + a,
      s = u - a,
      t = v - b;
    return s + t <= 1
      ? (1 - s - t) * y.getY(i) + s * y.getY(i + 1) + t * y.getY(i + nx + 1)
      : (s + t - 1) * y.getY(i + nx + 2) + (1 - s) * y.getY(i + nx + 1) + (1 - t) * y.getY(i + 1);
  }
  return { map, size, level };
}

// Static vegetation exclusion. This mask does not participate in routing.
export function clearings(cities, edges) {
  const mask = document.createElement('canvas');
  mask.width = 1152;
  mask.height = 832;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  ctx.translate(64, 48);
  ctx.lineWidth = 5.7;
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(a.position.x, a.position.y);
    ctx.lineTo(b.position.x, b.position.y);
    ctx.stroke();
  }
  for (const c of cities) {
    ctx.beginPath();
    ctx.arc(c.position.x, c.position.y, 33, 0, Math.PI * 2);
    ctx.fill();
  }
  const alpha = ctx.getImageData(0, 0, mask.width, mask.height).data;
  return (x, z) => alpha[4 * ((Math.floor(z) + 48) * 1152 + Math.floor(x) + 64) + 3] > 0;
}

// Erode abrupt cliffs where a channel was cut through high ground.
// Two sweeps bound the gradient relative to lower adjacent samples.
// Only remove land above the bank. Never fill in water or raise roads.
export function gradeBanks(plane, noise) {
  const { width, height, widthSegments: nx, heightSegments: nz } = plane.parameters;
  const pos = plane.attributes.position,
    stride = nx + 1;
  const dx = width / nx,
    dz = height / nz;
  const fall = new Float32Array(pos.count);
  const diagonal = Math.hypot(dx, dz);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    fall[i] = noise
      ? noise(x * 0.059, z * 0.066) * 0.28 + 0.41 + noise(x * 0.017 + 2, z * 0.018) * 0.44
      : 0.68;
  }
  for (const dir of [1, -1]) {
    for (let j = 0; j <= nz; j++)
      for (let k = 0; k <= nx; k++) {
        const i = dir > 0 ? j * stride + k : pos.count - 1 - j * stride - k;
        let y = pos.getY(i);
        if (y <= 0) continue;
        if (k) y = Math.min(y, Math.max(0, pos.getY(i - dir)) + dx * fall[i]);
        if (j) y = Math.min(y, Math.max(0, pos.getY(i - dir * stride)) + dz * fall[i]);
        if (j && k) y = Math.min(y, Math.max(0, pos.getY(i - dir * (stride + 1))) + diagonal * fall[i]);
        if (j && k < nx) y = Math.min(y, Math.max(0, pos.getY(i - dir * (stride - 1))) + diagonal * fall[i]);
        pos.setY(i, y);
      }
  }
  // Rounded contours replace the regular diamond terraces left by
  // orthogonal height limiting. Leave water, streets and level ground fixed.
  for (let j = 1; j < nz; j++)
    for (let i = 1; i < nx; i++) {
      const k = j * stride + i;
      const v = pos.getY(k);
      if (v <= 0.22) continue;
      const surround =
        (pos.getY(k - 1) + pos.getY(k + 1) + pos.getY(k - stride) + pos.getY(k + stride)) * 0.25;
      const edge = v - Math.max(0.0, surround);
      const rough = v / (v + 6);
      pos.setY(
        k,
        Math.max(0.0, v - Math.max(0.0, edge) * 0.71 - 0.16 * rough * (1 + Math.cos(i * 2.16 + j * 1.71))),
      );
    }
}
