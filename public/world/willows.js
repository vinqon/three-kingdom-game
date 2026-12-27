import * as T from '../vendor/three/three.module.min.js';

// A forked, leaning trunk, compound sprays and long flexible tips. Trees
// share geometry but retain their own orientation, tint, scale and wind.
export function willows(scene, seeds, random, low, weather, surfaces) {
  const sprays = [],
    uv = [],
    tints = [],
    twigs = [],
    wood = [];
  const obj = new T.Object3D(),
    vertical = new T.Vector3(0, 1, 0);
  const branch = (a, b, r) => {
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.set(r, a.distanceTo(b) + r * 0.43, r);
    obj.quaternion.setFromUnitVectors(vertical, b.clone().sub(a).normalize());
    obj.updateMatrix();
    wood.push(obj.matrix.clone());
  };
  const origin = new T.Vector3(0, -0.18, 0),
    trunk = new T.Vector3(0.19, 0.69, -0.02),
    fork = new T.Vector3(0.08, 1.42, 0.02);
  branch(origin, trunk, 0.154);
  branch(trunk, fork, 0.128);
  const leaf = (x, y, z, width, h, theta, tone, lean) => {
    const i = sprays.length / 3,
      dx = Math.cos(theta) * width,
      dz = Math.sin(theta) * width;
    sprays.push(
      x - dx,
      y - h,
      z - dz,
      x + dx,
      y - h,
      z + dz,
      x + dx + lean,
      y + h,
      z + dz,
      x - dx + lean,
      y + h,
      z - dz,
    );
    uv.push(0.015, 0.1, 0.828, 0.1, 0.828, 0.982, 0.015, 0.982);
    for (let j = 0; j < 4; j++) tints.push(0.83 * tone, tone, 0.73 * tone);
    twigs.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a);
    const bend = new T.Vector3(c * 0.58, 1.69 + random() * 0.32, s * 0.58);
    const end = new T.Vector3(c * 1.2, 2.17 + random() * 0.51, s * 1.18);
    branch(i % 2 ? trunk : fork, bend, 0.073);
    branch(bend, end, 0.045);
    for (let k = 0; k < (low ? 5 : 10); k++) {
      const angle = a + (random() - 0.5) * 0.94;
      const u = Math.cos(angle),
        v = Math.sin(angle);
      const radius = 0.68 + random() * 0.78;
      const x = u * radius,
        z = v * radius;
      const y = end.y + (random() - 0.54) * 0.76;
      const shade = 0.61 + 0.52 * random();
      leaf(x, y, z, 0.47, 0.42, angle + 1.57, shade, 0.19);
      if (k % 2 === 0) {
        const tip = new T.Vector3(x, y, z);
        branch(end, tip, 0.014);
        const length = 0.39 + 1.27 * random();
        for (let j = 0; j < 3; j++) {
          const t = (j + 0.5) / 3;
          leaf(
            x + u * 0.19 * t,
            y - t * length,
            z + v * 0.19 * t,
            0.253 - 0.114 * t,
            length * 0.259,
            angle + 1.27 + 0.79 * random(),
            shade * (1 - 0.38 * t),
            0.04,
          );
        }
      }
    }
    leaf(c * 0.43, 2.56, s * 0.42, 0.62, 0.59, a, 0.95, 0.12);
  }
  const leafMesh = new T.BufferGeometry();
  leafMesh.setAttribute('position', new T.Float32BufferAttribute(sprays, 3));
  leafMesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  leafMesh.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
  leafMesh.setIndex(twigs);
  leafMesh.computeVertexNormals();
  const cover = new T.MeshLambertMaterial({
    map: surfaces.load('tree_small_02_leaves_diff'),
    alphaMap: surfaces.load('tree_small_02_leaves_alpha'),
    alphaTest: 0.28,
    side: T.DoubleSide,
    vertexColors: true,
  });
  cover.onBeforeCompile = (s) => {
    s.uniforms.breeze = weather.breeze;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float gust=breeze*1.79+instanceMatrix[3].x*.66+position.y*.83;
      transformed.x+=(.047*sin(gust)+.022*cos(gust*1.54+position.z))*(1.2-.7*uv.y);
    `,
      );
  };
  const greens = new T.InstancedMesh(leafMesh, cover, seeds.length);
  const stems = new T.InstancedMesh(
    new T.CylinderGeometry(0.63, 1, 1, 5),
    new T.MeshLambertMaterial({ color: 0x523925 }),
    seeds.length * wood.length,
  );
  const product = new T.Matrix4(),
    tint = new T.Color();
  seeds.forEach(([x, y, z, size], i) => {
    scene.userData.sight?.add(x, z, y + size * 3.12, size * 1.8);
    obj.position.set(x, y, z);
    obj.rotation.set(0.031 * Math.sin(i), i * 2.399, 0.042 * Math.cos(i));
    obj.scale.set(size, size * (0.79 + 0.46 * random()), size);
    obj.updateMatrix();
    greens.setMatrixAt(i, obj.matrix);
    greens.setColorAt(
      i,
      tint.setHex([0xb3b475, 0x9bac72, 0xcdb369, 0x7b9555][i % 4]).multiplyScalar(0.87 + 0.52 * random()),
    );
    wood.forEach((m, k) => stems.setMatrixAt(i * wood.length + k, product.multiplyMatrices(obj.matrix, m)));
  });
  greens.receiveShadow = stems.receiveShadow = true;
  stems.castShadow = greens.castShadow = !low;
  scene.add(greens, stems);
  return (dist) => {
    greens.visible = stems.visible = dist < 380;
  };
}
