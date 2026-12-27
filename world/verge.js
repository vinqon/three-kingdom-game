import * as T from '../vendor/three/three.module.min.js';
import { random } from './land.js';

// Small field details at the edge of the road are anchored in world space.
// One batch per material, rebuilt only if the destination changes.
export function verge(scene, weather, low) {
  const count = low ? 1400 : 3800;
  const stones = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.87 }),
    count,
  );
  const blades = new T.BufferGeometry();
  const pts = [],
    rand = random(170);
  for (let i = 0; i < 7; i++) {
    const angle = rand() * Math.PI * 2,
      s = Math.sin(angle),
      c = Math.cos(angle);
    const r = rand() * 0.35,
      h = 0.36 + 0.54 * rand(),
      x = c * r,
      z = s * r;
    const midX = x + c * 0.19,
      midZ = z + s * 0.19;
    const a = [x - s * 0.042, 0, z + c * 0.042],
      b = [x + s * 0.042, 0, z - c * 0.042];
    const left = [midX - s * 0.028, h * 0.58, midZ + c * 0.028],
      right = [midX + s * 0.028, h * 0.58, midZ - c * 0.028];
    pts.push(...a, ...b, ...right, ...right, ...left, ...a, ...left, ...right, x + c * 0.63, h, z + s * 0.63);
  }
  blades.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  blades.computeVertexNormals();
  const leaves = new T.MeshLambertMaterial({ side: T.DoubleSide });
  leaves.onBeforeCompile = (s) => {
    s.uniforms.wind = weather.breeze;
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=position.y*position.y*.26*sin(wind*2.85+instanceMatrix[3].x*3.+instanceMatrix[3].z*.7);
    `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      diffuseColor.rgb*=gl_FrontFacing?1.:.69;
    `,
    );
  };
  const sprigs = new T.InstancedMesh(blades, leaves, count);
  const obj = new T.Object3D(),
    color = new T.Color();
  for (const mesh of [stones, sprigs]) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  let last = null;
  return (f, dist) => {
    stones.visible = sprigs.visible = !!f?.attack && dist < 45;
    if (!stones.visible || last === f.attackerSeed) return;
    last = f.attackerSeed;
    const sample = random(Math.floor(f.a.position.x * 73 + f.b.position.y * 511));
    const ux = Math.sin(f.routeAngle),
      uz = Math.cos(f.routeAngle);
    for (let i = 0; i < count; i++) {
      const forward = 29 + (sample() - 0.5) * 7;
      const side = (i % 2 ? 1 : -1) * (2.34 + sample() * 8.9);
      const x = f.b.position.x - ux * forward + uz * side,
        z = f.b.position.y - uz * forward - ux * side;
      const size = 0.004 + 0.018 * sample() ** 3;
      obj.position.set(x, 0.0003, z);
      obj.scale.set(size, size * (0.24 + sample() * 0.34), size * (0.39 + sample() * 0.66));
      obj.rotation.set(0.34 * sample(), sample() * 6.28, 0.48 * sample());
      obj.updateMatrix();
      stones.setMatrixAt(i, obj.matrix);
      stones.setColorAt(i, color.setHex(i % 4 ? 0x83705a : 0x544332).multiplyScalar(0.31 + sample() * 0.81));
      const edge = Math.min(1, Math.abs(side) / (f.cols * 0.1525 + 0.3));
      const h = (0.013 + sample() ** 3 * 0.08) * (0.26 + 0.74 * edge);
      obj.position.set(x + 0.037, -0.002, z + 0.05);
      obj.rotation.set(0, sample() * 6.28, 0);
      obj.scale.set(h, h, h);
      obj.updateMatrix();
      sprigs.setMatrixAt(i, obj.matrix);
      sprigs.setColorAt(
        i,
        color.setHex([0x80733a, 0x575a24, 0x998147, 0x59562c][i % 4]).multiplyScalar(0.26 + sample() * 1.03),
      );
    }
    for (const m of [stones, sprigs]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  };
}
