import * as T from '../vendor/three/three.module.min.js';

// Original mythic animal carved in the round. A continuous signed field
// joins the chest, flanks, hide, paws, swept ears and the paired wings.
// +Z is out of the gate. The bottom of the feet meets the moulded base.
const blend = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - k * h * h * 0.25;
};
const ell = (x, y, z, a, b, c) =>
  (Math.sqrt((x * x) / (a * a) + (y * y) / (b * b) + (z * z) / (c * c)) - 1) * Math.min(a, b, c);

function carve(x, y, z) {
  x = Math.abs(x);
  let body = ell(x, y - 0.291, z + 0.077, 0.202, 0.243, 0.279);
  body = blend(body, ell(x, y - 0.422, z - 0.105, 0.195, 0.297, 0.174), 0.094);
  body = blend(body, ell(x - 0.145, y - 0.196, z + 0.169, 0.118, 0.188, 0.171), 0.047);
  body = blend(body, ell(x - 0.141, y - 0.068, z + 0.168, 0.102, 0.078, 0.184), 0.029);
  // Front legs and broad, separated toes.
  body = blend(body, ell(x - 0.133, y - 0.224, z - 0.177 + y * 0.066, 0.073, 0.222, 0.094), 0.051);
  body = blend(body, ell(x - 0.141, y - 0.055, z - 0.238, 0.088, 0.069, 0.133), 0.022);
  const toe = ell(Math.abs(x - 0.143) - 0.049, y - 0.041, z - 0.324, 0.036, 0.051, 0.046);
  body = blend(body, toe, 0.008);
  body = blend(body, ell(x - 0.142, y - 0.046, z - 0.335, 0.036, 0.053, 0.049), 0.006);
  const neck = ell(x, y - 0.569, z - 0.112, 0.215, 0.171, 0.197);
  body = blend(body, neck, 0.034);
  // Raised feathers sweep backwards. Relief cuts separate the layers.
  for (let feather = 0; feather < 3; feather++) {
    const u = z + 0.098 + feather * 0.008;
    const wing = ell(
      x - 0.201 + u * 0.073,
      y - 0.462 + 0.51 * u + feather * 0.057,
      u,
      0.047,
      0.048,
      0.19 - feather * 0.018,
    );
    body = blend(body, wing, 0.012);
  }
  let head = ell(x, y - 0.659, z - 0.191, 0.201, 0.185, 0.195);
  const ear = ell(
    x - 0.155 - (y - 0.76) * 0.21,
    y - 0.779,
    z - 0.092 + (y - 0.76) * 0.77,
    0.054,
    0.143,
    0.059,
  );
  head = blend(head, ear, 0.021);
  head = blend(head, ell(x - 0.147, y - 0.615, z - 0.259, 0.074, 0.091, 0.089), 0.036);
  head = blend(head, ell(x - 0.071, y - 0.616, z - 0.355, 0.096, 0.068, 0.096), 0.02);
  head = blend(head, ell(x, y - 0.656, z - 0.4, 0.076, 0.046, 0.069), 0.013);
  head = blend(head, ell(x, y - 0.54, z - 0.319, 0.14, 0.049, 0.109), 0.013);
  head = blend(
    head,
    ell(x - 0.106, y - 0.732 - 0.187 * (x - 0.11), z - 0.332 + 0.4 * (x - 0.11), 0.1, 0.041, 0.072),
    0.017,
  );
  head = Math.max(head, -ell(x - 0.104, y - 0.689, z - 0.354 + 0.3 * (x - 0.1), 0.058, 0.034, 0.042));
  head = Math.min(head, ell(x - 0.099, y - 0.689, z - 0.337, 0.029, 0.021, 0.031));
  head = Math.max(head, -ell(x, y - 0.568 + 0.084 * (z - 0.39), z - 0.428, 0.153, 0.015, 0.105));
  head = Math.max(head, -ell(x - 0.035, y - 0.663, z - 0.463, 0.017, 0.014, 0.02));
  for (let i = 0; i < 4; i++) {
    const t = i * 0.052;
    const mane = ell(x - 0.188 - t * 0.036, y - 0.717 + t, z - 0.165 + t * 0.73, 0.05, 0.051, 0.094);
    head = blend(head, mane, 0.01);
  }
  const carved = blend(head, body, 0.024);
  return Math.max(carved, -y);
}

// Surface nets: one shared vertex per intersected cell. A sign change
// along an edge connects its four incident cells, forming a closed shell.
export function guardianGeometry(low = false) {
  const n = low ? 29 : 51;
  const nx = Math.ceil(n * 0.68) + 1,
    ny = n + 1,
    nz = n + 1;
  const step = [1, nx, nx * ny],
    count = nx * ny * nz;
  const data = new Float32Array(count);
  const slots = new Int32Array(count).fill(-1);
  const xyz = [],
    triangles = [],
    uv = [],
    color = [];
  const index = (x, y, z) => x + nx * (y + ny * z);
  const offset = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) data[index(x, y, z)] = carve(x / n - 0.34, y / n - 0.031, z / n - 0.461);
  const sums = [0, 0, 0];
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        const at = index(x, y, z);
        let mask = 0;
        for (let i = 0; i < 8; i++) if (data[at + offset[i]] < 0) mask |= 1 << i;
        if (mask === 0 || mask === 255) continue;
        let edges = 0;
        sums.fill(0);
        for (let i = 0; i < 8; i++)
          for (let axis = 0; axis < 3; axis++) {
            if (i & (1 << axis)) continue;
            const a = data[at + offset[i]],
              b = data[at + offset[i] + step[axis]];
            if (a < 0 === b < 0) continue;
            for (let k = 0; k < 3; k++) sums[k] += k === axis ? a / (a - b) : (i >> k) & 1;
            edges++;
          }
        const px = (x + sums[0] / edges) / n - 0.34,
          py = (y + sums[1] / edges) / n - 0.031,
          pz = (z + sums[2] / edges) / n - 0.461;
        const slot = (slots[at] = xyz.length / 3);
        xyz.push(px, py, pz);
        uv.push(px * 0.91 + pz * 0.6, py - pz * 0.33);
        let cavity = 0;
        for (const h of [-0.055, 0.055]) {
          cavity +=
            Math.max(0, -carve(px + h, py, pz)) +
            Math.max(0, -carve(px, py + h, pz)) +
            Math.max(0, -carve(px, py, pz + h));
        }
        const shade = Math.min(1.2, 0.53 + 5.9 * cavity) * (0.63 + 0.4 * Math.min(1, py * 3));
        color.push(shade, shade * 0.98, shade * 0.91);
        for (let axis = 0; axis < 3; axis++) {
          if (data[at] < 0 === data[at + step[axis]] < 0) continue;
          const u = step[(axis + 1) % 3],
            v = step[(axis + 2) % 3];
          const b = slots[at - u],
            c = slots[at - u - v],
            d = slots[at - v];
          if (b < 0 || c < 0 || d < 0) throw Error('Open sculpture boundary');
          if (data[at] < 0) triangles.push(slot, b, c, slot, c, d);
          else triangles.push(slot, d, c, slot, c, b);
        }
      }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

const stonework = new WeakMap();
export function gateGuardians(group, depth, low, surfaces) {
  if (!stonework.has(surfaces))
    stonework.set(surfaces, {
      geometry: guardianGeometry(low),
      material: new T.MeshStandardMaterial({
        color: 0xbfc3c2,
        map: surfaces.load('castle_brick_01_Diffuse'),
        vertexColors: true,
        roughness: 0.84,
        normalMap: surfaces.load('castle_brick_01_nor_gl'),
        normalScale: new T.Vector2(0.21, 0.21),
      }),
    });
  const { geometry, material } = stonework.get(surfaces);
  const mesh = new T.InstancedMesh(geometry, material, 4);
  const obj = new T.Object3D();
  let i = 0;
  for (const flank of [-1, 1])
    for (const side of [-1, 1]) {
      obj.position.set(3.69 * flank, 0.544, (depth + 1.43) * side);
      obj.rotation.y = (side < 0 ? Math.PI : 0) - side * flank * 0.26;
      obj.scale.setScalar(0.93);
      obj.updateMatrix();
      mesh.setMatrixAt(i++, obj.matrix);
    }
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
