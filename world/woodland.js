import * as T from '../vendor/three/three.module.min.js';

// Lower slopes get mixed stands. Keep individual origins unchanged so
// switching between the strategic and field views cannot move trees.
export function deciduous(tree, noise) {
  const [x, y, z, , r] = tree;
  return r < 0.13 + 0.55 * noise(x * 0.031 + 9, z * 0.037) - Math.min(0.34, y / 47);
}

function sprayGeometry(random, low) {
  const xyz = [],
    uv = [],
    tri = [],
    tones = [],
    normals = [];
  const count = low ? 17 : 33;
  for (let k = 0; k < count; k++) {
    const arc = k * 2.39996 + 0.35 * random();
    const theta = arc + random() * 0.62 - 0.31;
    const u = Math.cos(arc),
      v = Math.sin(arc);
    const r = 0.095 + random() * 0.61;
    const y = random() * 0.78 - 0.34;
    const size = (0.279 + 0.287 * random()) * (low ? 1.13 : 1);
    const pitch = (0.13 + random() * 0.63) * Math.PI;
    const right = [Math.cos(theta) * size, 0, -Math.sin(theta) * size];
    const high = [
      Math.sin(theta) * Math.cos(pitch) * size,
      Math.sin(pitch) * size,
      Math.cos(theta) * Math.cos(pitch) * size,
    ];
    const index = xyz.length / 3;
    const tone = 0.71 + random() * 0.32;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const h = y + high[1] * b;
      xyz.push(u * r + right[0] * a + high[0] * b, h, v * r + right[2] * a + high[2] * b);
      const value = tone * (0.82 + h * 0.39);
      tones.push(value, value, value * 0.94);
      normals.push(u * 0.68, 0.55 + 0.43 * h, v * 0.68);
    }
    uv.push(0.016, 0.306, 0.796, 0.306, 0.796, 0.99, 0.016, 0.99);
    tri.push(index, index + 1, index + 2, index, index + 2, index + 3);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  mesh.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  mesh.setAttribute('color', new T.Float32BufferAttribute(tones, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setIndex(tri);
  return mesh;
}

export function mixedWoods(scene, trees, uniforms, surfaces, random, low, soil, free, noise) {
  const leaf = new T.MeshLambertMaterial({
    map: surfaces.load('tree_small_02_leaves_diff'),
    alphaMap: surfaces.load('tree_small_02_leaves_alpha'),
    vertexColors: true,
    alphaTest: 0.24,
    side: T.DoubleSide,
  });
  leaf.onBeforeCompile = (s) => {
    s.uniforms.clock = uniforms.breeze;
    s.uniforms.rain = uniforms.rain;
    s.vertexShader =
      'uniform float clock,rain;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float wave=clock*1.72+instanceMatrix[3].x*.24-instanceMatrix[3].z*.68;
     float toss=(.024+.047*rain)*(sin(wave)+.39*sin(wave*1.39+position.y*3.));
     transformed.x+=(toss+.035*rain)*(.58+.75*uv.y);
     transformed.z+=.028*cos(wave*.81+.27*position.x)*uv.y;
     transformed.y+=.012*sin(6.*uv.x+wave*2.15)*uv.y;
   `,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
     vec3 texel=texture2D(map,vMapUv).rgb;
     diffuseColor.rgb*=.196+1.36*texel.g+.17*texel.r;
   `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
     outgoingLight+=diffuseColor.rgb*.096;
     #include <opaque_fragment>
   `,
      );
  };
  const seed = random(750613),
    obj = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0);
  const bark = new T.MeshStandardMaterial({ map: surfaces.load('rough_wood_Diffuse'), roughness: 0.91 });
  const lowMat = new T.MeshLambertMaterial();
  const trunk = new T.CylinderGeometry(0.64, 1, 1, 6);
  const sprays = sprayGeometry(seed, low);
  const distant = new T.DodecahedronGeometry(0.96, 0);
  const fruit = new T.Color(),
    tint = new T.Color();
  const stands = new Map();
  for (const [x, y, z, size, r] of trees) {
    const key = 8192 * Math.floor(x / 74) + Math.floor(z / 74);
    if (!stands.has(key)) stands.set(key, { x, z, stems: [], canopy: [], mass: [] });
    const area = stands.get(key);
    const autumn = noise(x * 0.089 - 12, z * 0.077) + r * 0.54;
    const tone = autumn > 1.06 ? 0xd68a3c : autumn > 0.93 ? 0xbfa341 : autumn > 0.64 ? 0x899842 : 0x567239;
    const lean = seed() * 0.42 - 0.21;
    const high = 1.52 + seed() * 0.83;
    function branch(a, b, r0) {
      obj.position.lerpVectors(a, b, 0.5);
      obj.scale.set(r0 * size, a.distanceTo(b) + 0.016, r0 * size);
      obj.quaternion.setFromUnitVectors(axis, b.clone().sub(a).normalize());
      obj.updateMatrix();
      area.stems.push([obj.matrix.clone(), 0x704830]);
    }
    function branchlet(u, v, w, rx, ry, paint, slope) {
      obj.position.set(u, v, w);
      obj.scale.set(rx, ry, rx * 0.86);
      obj.rotation.set(slope, seed() * 6.28, seed() * 0.48 - 0.24);
      obj.updateMatrix();
      area.canopy.push([obj.matrix.clone(), paint]);
    }
    const root = new T.Vector3(x, y - 0.18 * size, z);
    const fork = new T.Vector3(x + lean * size, y + high * size * 0.56, z + 0.056 * size);
    branch(root, fork, 0.084);
    for (let i = 0; i < 6; i++) {
      const theta = i * 2.4 + r * 12.31,
        extent = i < 5 ? (0.51 + seed() * 0.52) * size : 0;
      const point = new T.Vector3(
        fork.x + Math.sin(theta) * extent,
        y + (high + (i === 5 ? 0.48 : seed() * 0.44 - 0.32)) * size,
        fork.z + Math.cos(theta) * extent,
      );
      branch(fork, point, 0.032);
      const width = (0.51 + 0.35 * seed()) * size;
      const colour = fruit.setHex(tone).multiplyScalar(0.86 + seed() * 0.69);
      branchlet(
        point.x,
        point.y,
        point.z,
        width,
        width * (0.89 + 0.46 * seed()),
        colour.getHex(),
        0.33 * seed(),
      );
      if (i % 2 === 0) {
        obj.position.set(point.x, point.y, point.z);
        obj.scale.set(width * 1.47, width * 1.26, width * 1.43);
        obj.rotation.set(0.18, theta, 0.17);
        obj.updateMatrix();
        area.mass.push([obj.matrix.clone(), tint.copy(colour).multiplyScalar(0.63).getHex()]);
      }
    }
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const theta = seed() * 6.283,
        reach = (1.32 + 1.71 * seed()) * size;
      const u = x + reach * Math.sin(theta),
        v = z + reach * Math.cos(theta);
      const ground = soil(u, v);
      if (ground < -0.075 || free(u, v)) continue;
      const d = 0.22 + seed() * 0.38;
      branchlet(u, ground + 0.35 * d, v, d * 0.92, d * 0.66, i % 2 ? 0x88903c : 0x566830, seed() * 0.34);
    }
  }
  const groups = [];
  for (const area of stands.values()) {
    const meshes = [
      [area.mass, distant, lowMat],
      [area.stems, trunk, bark],
      [area.canopy, sprays, leaf],
    ].map(([items, geometry, material], i) => {
      const mesh = new T.InstancedMesh(geometry, material, items.length);
      items.forEach(([m, paint], k) => {
        mesh.setMatrixAt(k, m);
        mesh.setColorAt(k, tint.setHex(paint));
      });
      mesh.castShadow = i > 0 && !low;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
    groups.push({ x: area.x, z: area.z, meshes });
  }
  return (focus, dist) => {
    for (const { x, z, meshes } of groups) {
      const range = Math.hypot(x - focus.x, z - focus.z);
      const near = dist < 145 && range < (low ? 122 : 155) + dist * 0.36;
      meshes[0].visible = !near;
      meshes[1].visible = meshes[2].visible = near;
    }
  };
}
