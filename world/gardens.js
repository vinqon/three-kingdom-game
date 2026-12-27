import * as T from '../vendor/three/three.module.min.js';
import { sites, courtFrame, courtLights } from './sites.js';
import { random } from './land.js';

// Landmark planting plans. X and Z are local to the main courtyard.
// Tree palette: plum, bronze, pine, ivory, willow.
const trees = {
  xuchang: [
    [-2.3, 4.76, 1.08, 1],
    [2.35, 4.79, 0.96, 1],
  ],
  ye: [
    [-5.34, 4.32, 1.32, 2],
    [5.35, 4.4, 0.98, 1],
  ],
  luoyang: [
    [-3.05, 4.27, 0.94, 1],
    [3.05, 4.27, 0.94, 1],
  ],
  wan: [
    [-0.49, 2.04, 1.11, 1],
    [5.44, 5.24, 0.81, 4],
  ],
  runan: [[-5.4, 3.69, 0.98, 1]],
  xiangyang: [
    [-1.34, 4.72, 0.86, 2],
    [5.1, 1.48, 0.98, 2],
  ],
  hefei: [
    [-1.27, 0.61, 1.13, 4],
    [5.35, 4.6, 0.95, 1],
  ],
  shouchun: [
    [-1.74, 0.42, 1.42, 4],
    [3.71, -1.49, 0.81, 0],
    [-2.74, 4.88, 0.73, 0],
  ],
  chengdu: [
    [-3.31, 1.12, 1.41, 0],
    [3.18, 1.01, 1.31, 0],
    [-3.91, 5.12, 1.03, 3],
    [0.35, 5.42, 0.79, 0],
  ],
  guanghan: [
    [-2.24, 4.89, 1.1, 0],
    [1.28, 5.12, 1.05, 1],
  ],
  zitong: [
    [-5.16, 0.52, 1.25, 2],
    [3.57, 4.19, 1.51, 2],
  ],
  hanzhong: [
    [-5.23, 1.21, 1.42, 2],
    [5.1, 1.36, 1.52, 2],
  ],
  ba: [
    [-0.53, 2.3, 1.28, 2],
    [3.78, 4.84, 0.94, 1],
  ],
  yongan: [
    [-3.11, 5.14, 1.04, 1],
    [3.33, 5.15, 0.93, 2],
  ],
  jiangling: [
    [-5.68, 5.7, 1.05, 4],
    [2.34, 5.47, 0.91, 4],
  ],
  wuling: [
    [-2.94, 4.79, 1.01, 2],
    [2.94, 4.46, 1.47, 1],
    [-5.22, -2.74, 1.38, 4],
  ],
  jianye: [
    [-1.74, 1.91, 1.33, 4],
    [3.09, 1.85, 0.85, 3],
    [-4.83, 5.38, 0.91, 3],
  ],
  guangling: [
    [-1.71, 4.61, 1.21, 4],
    [1.27, -1.7, 1.14, 1],
  ],
  lujiang: [
    [-0.7, -0.91, 1.11, 0],
    [1.33, 4.51, 1.15, 4],
    [-5.31, 4.97, 1.32, 4],
  ],
  chaisang: [
    [-5.51, 0.98, 0.91, 1],
    [5.48, 0.91, 1.31, 4],
  ],
  changsha: [
    [-1.85, -0.77, 1.06, 0],
    [1.77, -0.65, 0.91, 3],
  ],
  yuzhang: [
    [-5.24, 3.78, 1.16, 1],
    [5.33, 4.3, 1.24, 1],
  ],
  wujun: [
    [-2.77, -0.52, 1.37, 4],
    [3.05, 0.66, 1.13, 0],
    [-4.06, 5.32, 1.22, 0],
    [0.41, 5.62, 0.81, 3],
  ],
  kuaiji: [
    [-5.47, -1.06, 1.13, 2],
    [5.54, -0.95, 1.18, 2],
    [2.1, 4.63, 0.79, 1],
  ],
};
const ponds = {
  chengdu: [-0.66, 3.01, 5.88, 3.43],
  jianye: [1, 4.17, 4.87, 3.46],
  wujun: [-0.24, 2.74, 5.35, 4.87],
  hefei: [2.11, 4.47, 5.41, 2.53],
  lujiang: [-1.28, 1.94, 4.45, 3.58],
  shouchun: [0.24, 1.63, 5.21, 4.49],
};

export function gardenMaterials(surfaces, uniforms, low) {
  const bark = surfaces.load('rough_wood_Diffuse');
  const leaves = new T.MeshLambertMaterial({
    map: surfaces.load('tree_small_02_leaves_diff'),
    alphaMap: surfaces.load('tree_small_02_leaves_alpha'),
    alphaTest: 0.26,
    side: T.DoubleSide,
  });
  leaves.onBeforeCompile = (s) => {
    s.uniforms.clock = uniforms.breeze;
    s.vertexShader =
      'uniform float clock;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=.038*sin(clock*1.86+instanceMatrix[3].z+position.y*2.8);
      transformed.z+=.025*cos(clock*1.33+instanceMatrix[3].x+position.x*3.6);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 leaf=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=vec3(.18+.89*leaf.g+leaf.r*.26);`,
    );
  };
  const timber = new T.MeshStandardMaterial({ color: 0x8a6040, roughness: 0.92, map: bark });
  const layer = new T.MeshStandardMaterial({ color: 0x8fbfc5, roughness: 0.32, metalness: 0.08 });
  layer.onBeforeCompile = (s) => {
    s.uniforms.time = uniforms.breeze;
    s.uniforms.blue = uniforms.blue;
    s.uniforms.normalField = { value: surfaces.load('rocky_terrain_02_nor_gl') };
    s.vertexShader =
      'varying vec2 pool;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npool=uv;');
    s.fragmentShader =
      'varying vec2 pool;uniform float time,blue;uniform sampler2D normalField;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 b=texture2D(normalField,pool*vec2(.72,1.29)+time*vec2(.025,.059)).xy-.5;
      float edge=1.-smoothstep(.26,.53,max(abs(pool.x-.5),abs(pool.y-.5)));
      float ring=length(pool-vec2(.21,.42));
      float ripple=sin((ring+.017*b.x)*117.-time*4.)*(1.-smoothstep(.04,.27,ring))*.43;
      diffuseColor.rgb=mix(vec3(.013,.052,.041),vec3(.079,.238,.19),edge)*(.79+.18*ripple+.47*b.x);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3(b.x*.36+.09*ripple,b.y*.51,.0));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float glint=pow(max(.0,dot(normal,normalize(vViewPosition))),11.);
      outgoingLight+=vec3(.25,.36,.39)*glint*(1.-blue*.71);
      #include <opaque_fragment>
    `,
        );
  };
  const sprig = new T.BufferGeometry();
  const pos = [],
    uv = [],
    tri = [],
    seed = random(4868);
  for (let j = 0; j < (low ? 9 : 15); j++) {
    const a = j * 2.3999,
      r = seed() * 0.54;
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = (seed() - 0.5) * 0.96;
    const w = 0.39 + seed() * 0.52,
      d = 0.36 + seed() * 0.43;
    const u = Math.cos(a) * w,
      v = Math.sin(a) * w;
    const start = pos.length / 3;
    pos.push(
      x - u,
      y - d,
      z + v,
      x + u,
      y - d,
      z - v,
      x + u * 0.71,
      y + d,
      z - v * 0.71,
      x - u * 0.71,
      y + d,
      z + v * 0.71,
    );
    uv.push(0.02, 0.1, 0.83, 0.1, 0.83, 0.98, 0.02, 0.98);
    tri.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  sprig.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  sprig.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  sprig.setIndex(tri);
  sprig.computeVertexNormals();
  return {
    leaves,
    timber,
    layer,
    sprig,
    bough: new T.CylinderGeometry(0.61, 1, 1, 7),
    water: new T.PlaneGeometry(1, 1, 4, 4),
  };
}

export function garden(scene, city, plan, materials, kit, low) {
  const { box, post, small, beam, lamp, piece } = kit;
  const { x, z, s, h } = courtFrame(plan),
    site = sites[city.id],
    rot = plan[5];
  const group = new T.Group();
  group.rotation.y = rot;
  group.position.set(
    city.position.x + x * Math.cos(rot) + z * Math.sin(rot),
    0.182,
    city.position.y + z * Math.cos(rot) - x * Math.sin(rot),
  );
  group.scale.set(s, h, s);
  scene.add(group);
  const limbs = [],
    clusters = [];
  const seed = random(city.position.x * 241 + city.position.y);
  const obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  const palette = [0xf69896, 0xd6a648, 0x567745, 0xffe7bc, 0x8ea453];
  function branch(a, b, r) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b);
    obj.position.lerpVectors(p, q, 0.5);
    obj.scale.set(r, p.distanceTo(q) + 0.022, r);
    obj.quaternion.setFromUnitVectors(up, q.sub(p).normalize());
    obj.updateMatrix();
    limbs.push([obj.matrix.clone(), 0x89624a]);
  }
  function tree(gx, gz, size, tone) {
    const trunk = [gx + 0.13 * size, 1.18 * size, gz - 0.03];
    branch([gx, 0.02, gz], trunk, 0.132 * size);
    for (let j = 0; j < 8; j++) {
      const angle = 2.399 * j;
      const extent = (0.6 + seed() * 0.59) * size;
      const u = Math.cos(angle) * extent,
        v = Math.sin(angle) * extent;
      const y = trunk[1] + size * (0.65 + seed() * 0.94);
      const bend = [gx + u * 0.59, y - 0.5 * size, gz + v * 0.35];
      branch(trunk, bend, 0.071 * size);
      branch(bend, [gx + u, y, gz + v], 0.04 * size);
      for (let k = 0; k < (low ? 2 : 4); k++) {
        obj.position.set(
          gx + u + (seed() - 0.5) * size * 0.8,
          y + (seed() - 0.46) * size * 0.75,
          gz + v + (seed() - 0.5) * size * 0.91,
        );
        const d = (0.51 + seed() * 0.61) * size;
        obj.scale.set(d, tone === 4 ? d * 1.32 : d * 0.72, d * 0.94);
        obj.rotation.set(seed() * 0.7, j * 1.719 + k * 0.41, seed() * 0.39);
        obj.updateMatrix();
        clusters.push([obj.matrix.clone(), k === 0 && tone !== 2 ? 0x849450 : palette[tone]]);
      }
    }
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        r = 0.14 + seed() * 0.28;
      piece(
        4,
        gx + 0.49 * Math.sin(a),
        0.06,
        gz + 0.49 * Math.cos(a),
        r * 0.91,
        r * 0.52,
        r * 0.69,
        0x666655,
      );
    }
  }
  for (const t of trees[city.id]) tree(...t);
  for (const [geo, mat, batch] of [
    [materials.bough, materials.timber, limbs],
    [materials.sprig, materials.leaves, clusters],
  ]) {
    const mesh = new T.InstancedMesh(geo, mat, batch.length);
    batch.forEach(([matrix, paint], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(paint).multiplyScalar(0.78 + seed() * 0.62));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = !low;
    group.add(mesh);
  }
  for (const [x, y, z] of courtLights(city.id)) {
    if (z === 5.91) {
      post(x, 0.56, z, 0.069, 1.11, 0x52331d);
      box(x, 0.147, z, 0.35, 0.286, 0.36, 0xb0a184);
      box(x, 0.824, z, 0.41, 0.107, 0.427, 0x5e3821);
      lamp(x, y, z, 0.83);
      piece(6, x, 1.35, z, 0.55, 0.24, 0.55, site.color);
    } else if (site.halls[0][6] === 'o') {
      lamp(x, y, z, 0.83);
    }
  }
  if (ponds[city.id]) {
    const [u, v, a, b] = ponds[city.id];
    const pond = new T.Mesh(materials.water, materials.layer);
    pond.scale.set(a, b, 1);
    pond.position.set(u, 0.105, v);
    pond.rotation.x = -Math.PI / 2;
    pond.receiveShadow = true;
    group.add(pond);
    for (const side of [-1, 1]) {
      box(u + side * a * 0.5, 0.08, v, 0.148, 0.215, b + 0.17, 0x999372);
      box(u, 0.08, v + side * b * 0.5, a, 0.205, 0.155, 0xb3a27f);
    }
    for (let j = 0; j < 48; j++) {
      const px = u + (seed() - 0.5) * (a - 0.46),
        pz = v + (seed() - 0.5) * (b - 0.44);
      if (Math.abs(px - u) < 0.58) continue;
      const r = 0.074 + seed() * 0.152;
      post(px, 0.126, pz, r, 0.017, j % 2 ? 0x4e7c39 : 0x749644);
      if (j % 4 === 0) piece(4, px, 0.189, pz, 0.076, 0.083, 0.077, 0xf9b4a6);
    }
    const arch = (t) => [0.228 + 0.387 * Math.sin(Math.PI * t), v + (t - 0.5) * (b + 0.63)];
    for (let j = 0; j <= 18; j++) {
      const [py, pz] = arch(j / 18);
      box(u, py, pz, 1.01, 0.122, (b + 0.74) / 18, 0x704430);
      for (const side of [-1, 1]) {
        const px = u + side * 0.469;
        if (j % 3 === 0) post(px, py + 0.272, pz, 0.04, 0.536, 0x973927);
        if (j > 0) {
          const [y0, z0] = arch((j - 1) / 18);
          beam([px, y0 + 0.52, z0], [px, py + 0.52, pz], 0.034, 0xba5230);
        }
      }
    }
  }
  if (site.garden === 'silk' || site.garden === 'market') {
    const silks = site.garden === 'silk';
    const patterns = [0x98312a, 0x24696a, 0xd5a653, 0x4c6284, 0xc59e72];
    const gx = city.id === 'wan' ? 1.21 : city.id === 'changsha' ? -2.36 : 0;
    const gz = city.id === 'changsha' ? 0.92 : 1.41;
    for (const side of [-1, 1]) {
      post(gx + side * 1.75, 1.01, gz, 0.055, 2.01, 0x643324);
      lamp(gx + side * 1.61, 1.47, gz + 0.18, 0.66);
    }
    box(gx, 1.96, gz, 4.08, 0.111, 0.12, 0x653725);
    for (let j = -2; j <= 2; j++) {
      const u = gx + j * 0.56;
      if (silks) {
        piece(0, u, 1.28, gz, 0.48, 1.39, 0.047, patterns[j + 2]);
        small(u, 0.64, gz + 0.036, 0.45, 0.056, 0.027, 0xe5bd78);
      } else {
        box(u, 0.327, gz, 0.512, 0.65, 0.59, 0x7b5339);
        for (let k = 0; k < 3; k++)
          piece(4, u + 0.1 * (k - 1), 0.765, gz, 0.113, 0.176, 0.111, patterns[j + 2]);
      }
    }
  }
  if (site.garden === 'court' || site.garden === 'stone') {
    for (const side of [-1, 1]) {
      const px = side * (city.id === 'luoyang' ? 3.32 : 5.71);
      post(px, 1.88, 5.91, 0.067, 3.76, 0x783b25);
      box(px, 3.49, 5.91, 1.01, 0.065, 0.085, 0xc0a870);
      box(px, 2.57, 5.98, 0.82, 1.76, 0.031, site.accent);
      for (const k of [-1, 1]) small(px + k * 0.345, 2.57, 6.01, 0.028, 1.74, 0.029, 0xd0ac63);
      piece(4, px, 2.57, 6.01, 0.236, 0.278, 0.036, 0xf0c280);
    }
  }
  return (eye) => {
    group.visible = eye.distanceToSquared(group.position) < (low ? 103 : 149) ** 2;
  };
}
