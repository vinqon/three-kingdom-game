import * as T from '../vendor/three/three.module.min.js';

// Sheltered stretches clear of the military crossings in every scenario.
// x, z, heading, hull scale, sail raised. These are scenery, not units.
export const moorings = [
  [70, 387, 1.28, 0.69, true],
  [138, 391, -1.36, 1.06, true],
  [149, 386, -1.1, 0.74, false],
  [206, 378, 1.38, 0.72, true],
  [287, 380, 1.73, 0.8, false],
  [351, 381, 1.22, 0.89, true],
  [420, 373, 1.67, 0.86, false],
  [441, 368, 1.26, 0.87, true],
  [482, 369, -1.98, 1.13, true],
  [490, 371, -1.75, 0.84, false],
  [504, 364, 2.12, 0.75, true],
  [666, 394, -1.17, 0.87, true],
  [772, 385, 1.2, 1.07, true],
  [841, 372, 1.49, 0.63, true],
  [947, 372, -1.7, 0.9, false],
];

function panels() {
  const pos = [],
    uv = [],
    index = [],
    color = [],
    tint = new T.Color();
  function cloth(nx, ny, point, tone) {
    const start = pos.length / 3;
    tint.setHex(tone);
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny;
        pos.push(...point(u, v));
        uv.push(u, v);
        color.push(tint.r, tint.g, tint.b);
        if (i === 0 || j === 0) continue;
        const k = start + j * (nx + 1) + i;
        index.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
      }
  }
  function mesh(material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { cloth, mesh };
}
function barge(raised, surfaces, weather) {
  const group = new T.Group(),
    hull = panels(),
    fabric = panels();
  const beams = [],
    obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  function spar(start, end, r, tone = 0x673e25) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.set(r, a.distanceTo(b), r);
    obj.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    obj.updateMatrix();
    beams.push([obj.matrix.clone(), tone]);
  }
  const rim = (u, x, v) => {
    const end = u * 2 - 1;
    return [
      x * (0.416 - 0.341 * end ** 4) * (0.65 + v * 0.35),
      -0.178 + 0.41 * v + (0.12 + 0.11 * v) * end ** 4,
      1.99 * end * (0.964 + v * 0.036),
    ];
  };
  hull.cloth(30, 3, (u, v) => rim(u, v * 2 - 1, 0.69), 0xb6874a);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      hull.cloth(32, 1, (u, v) => rim(u, side, (i + v) / 4), [0x4a281b, 0x6c442c, 0x512f20, 0x803925][i]);
    for (let j = 0; j < 16; j++) spar(rim(j / 16, side, 1), rim((j + 1) / 16, side, 1), 0.023, 0xb8995f);
    spar([side * 0.35, 0.19, -1.2], [side * 0.35, 0.49, -1.2], 0.033);
    spar([side * 0.362, 0.18, -0.22], [side * 0.362, 0.49, -0.22], 0.033);
    spar([side * 0.29, 0.21, 0.16], [side * 0.315, 0.47, 0.71], 0.025);
    spar([side * 0.37, 0.23, 0.22], [0, 1.83, 0.21], 0.006);
  }
  const canopy = (u, v) => [
    Math.cos(u * Math.PI) * 0.409,
    0.45 + Math.sin(u * Math.PI) * 0.403,
    v * 1.18 - 1.31,
  ];
  fabric.cloth(16, 6, canopy, 0xb89465);
  for (let k = 0; k <= 4; k++)
    for (let j = 0; j < 12; j++) spar(canopy(j / 12, k / 4), canopy((j + 1) / 12, k / 4), 0.014, 0x563a21);
  for (const z of [-1.66, -1.42, -0.05, 0.65, 0.94, 1.19, 1.45])
    spar([-0.31, 0.154, z], [0.31, 0.154, z], 0.028);
  if (raised) {
    spar([0, 0.14, 0.21], [0, 2.53, 0.21], 0.029, 0x654126);
    spar([0, 2.38, 0.21], [0, 0.36, 1.89], 0.007);
    spar([0, 2.33, 0.21], [0, 0.33, -1.83], 0.007);
    const sail = (u, v) => {
      const along = (u - 0.28) * (1.45 - 0.54 * v);
      return [
        0.58 * along + 0.13 * Math.sin(u * Math.PI) + 0.026 * Math.sin(v * 7 * Math.PI),
        0.65 + v * 1.63 + 0.17 * along,
        0.21 - 0.815 * along - 0.03 * v,
      ];
    };
    fabric.cloth(16, 28, sail, 0xf1d194);
    for (let k = 0; k <= 7; k++)
      for (let j = 0; j < 4; j++) spar(sail(j / 4, k / 7), sail((j + 1) / 4, k / 7), 0.011, 0x613a21);
    for (const edge of [0, 1]) spar(sail(edge, 1), sail(edge, 0), 0.009);
    fabric.cloth(7, 2, (u, v) => [u * 0.12, 2.48 - v * 0.109 - u * 0.035, 0.21 - u * 0.49], 0xb13519);
  }
  const oak = new T.MeshStandardMaterial({
    map: surfaces.load('rough_wood_Diffuse'),
    roughness: 0.76,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const linen = new T.MeshStandardMaterial({
    map: surfaces.load('rough_linen_Diffuse'),
    roughness: 0.86,
    vertexColors: true,
    side: T.DoubleSide,
  });
  linen.onBeforeCompile = (s) => {
    s.uniforms.breeze = weather.breeze;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      if(position.y>2.34)transformed.x+=.087*uv.x*sin(breeze*5.7-uv.x*5.);
    `,
      );
  };
  const wood = new T.InstancedMesh(
    new T.CylinderGeometry(0.92, 1, 1, 6),
    new T.MeshLambertMaterial(),
    beams.length,
  );
  beams.forEach(([m, col], i) => {
    wood.setMatrixAt(i, m);
    wood.setColorAt(i, new T.Color(col));
  });
  wood.castShadow = wood.receiveShadow = true;
  group.add(wood, hull.mesh(oak), fabric.mesh(linen));
  const lamp = new T.Mesh(
    new T.SphereGeometry(0.062, 8, 6),
    new T.MeshBasicMaterial({ color: new T.Color(3.1, 0.77, 0.129) }),
  );
  lamp.position.set(0.29, 0.54, 0.72);
  group.add(lamp);
  return group;
}
export function ferries(scene, surfaces, weather, level) {
  const variants = [barge(false, surfaces, weather), barge(true, surfaces, weather)];
  const craft = moorings.map(([x, z, r, size, sail]) => {
    const boat = variants[+sail].clone();
    boat.position.set(x, -0.51, z);
    boat.scale.setScalar(size);
    boat.rotation.order = 'YXZ';
    scene.add(boat);
    return { x, z, r, boat, wet: level(x, z) < -0.74 };
  });
  return (focus, dist) => {
    for (const { x, z, r, boat, wet } of craft) {
      boat.visible = wet && dist < 218 && Math.hypot(focus.x - x, focus.z - z) < 138 + dist;
      if (!boat.visible) continue;
      const t = weather.breeze.value,
        tilt = 1 + weather.rain.value * 0.82;
      boat.position.y = -0.513 + 0.016 * Math.sin(t * 1.86 + x) * tilt;
      boat.position.x = x + 0.21 * Math.sin(t * 0.33 + z);
      boat.rotation.set(
        0.017 * Math.sin(t * 1.71 + x) * tilt,
        r + 0.053 * Math.cos(t * 0.37 + z),
        0.026 * Math.sin(t * 2.13 + x) * tilt,
      );
    }
  };
}
