import * as T from '../vendor/three/three.module.min.js';

// Four adjoining skirts share the exact edge vertices of the high-detail
// landscape. Spacing increases progressively away from playable country.
// This leaves its original sample grid, street and river heights intact.
export function surroundingRanges(plane, low, height, paint) {
  const { width, height: depth, widthSegments: nx, heightSegments: nz } = plane.parameters;
  const p = plane.attributes.position,
    normal = plane.attributes.normal,
    colour = plane.attributes.color;
  const stride = nx + 1;
  const sides = [
    [0, 1, nx],
    [nx, stride, nz],
    [p.count - 1, -1, nx],
    [stride * nz, -stride, nz],
  ];
  const rows = low ? 57 : 68;
  const step = (width / nx + depth / nz) * 0.5;
  // Keep the first two hundred units close to the source resolution.
  // Only expand rapidly past the mist, where the ground becomes flat.
  const scale = (r) => 1 + (r * step + 0.057 * r * r + 0.24 * Math.max(0, r - rows + 22) ** 3) / 660;
  return sides.map(([first, inc, n]) => {
    const g = new T.BufferGeometry();
    const vertices = new Float32Array((n + 1) * (rows + 1) * 3);
    const colors = new Float32Array(vertices.length);
    const uv = new Float32Array((n + 1) * (rows + 1) * 2);
    const idx = [];
    for (let r = 0; r <= rows; r++) {
      const factor = scale(r);
      for (let j = 0; j <= n; j++) {
        const source = first + j * inc;
        const i = r * (n + 1) + j;
        const k = 3 * i;
        const x = 500 + (p.getX(source) - 500) * factor;
        const z = 365 + (p.getZ(source) - 365) * factor;
        let y = p.getY(source);
        if (r === 0) {
          colors[k] = colour.getX(source);
          colors[k + 1] = colour.getY(source);
          colors[k + 2] = colour.getZ(source);
        } else {
          const prior = k - 3 * (n + 1);
          const prev = vertices[prior + 1];
          const dr = Math.hypot(x - vertices[prior], z - vertices[prior + 2]);
          y = height(x, z);
          if (y > 0) y = Math.min(y, Math.max(0, prev) + dr * 0.73);
          const d = T.MathUtils.smoothstep(factor, 1.21, 1.75);
          y *= 1 - 0.96 * d;
          paint(x, y, z, colors, k);
          if (j > 0) {
            const a = i - (n + 1) - 1,
              b = a + 1;
            idx.push(a, b, i - 1, b, i, i - 1);
          }
        }
        vertices[k] = x;
        vertices[k + 1] = y;
        vertices[k + 2] = z;
        uv[2 * i] = (x - 500) / width + 0.5;
        uv[2 * i + 1] = 0.5 - (z - 365) / depth;
      }
    }
    // Limit cross-slope spikes as well as extending the grade outwards.
    // Both end points of a row are shared by adjacent patches.
    for (let r = 1; r <= rows; r++) {
      const at = r * (n + 1);
      const slope = step * scale(r) * 0.92;
      for (const dir of [1, -1])
        for (let j = 1; j < n; j++) {
          const i = 3 * (at + (dir === 1 ? j : n - j)) + 1;
          if (vertices[i] > 0.01)
            vertices[i] = Math.min(vertices[i], Math.max(0, vertices[i - 3 * dir]) + slope);
        }
    }
    g.setAttribute('position', new T.BufferAttribute(vertices, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    for (let i = 0; i <= n; i++) {
      const src = first + i * inc;
      g.attributes.normal.setXYZ(i, normal.getX(src), normal.getY(src), normal.getZ(src));
    }
    g.computeBoundingSphere();
    return g;
  });
}
