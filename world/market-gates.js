import * as T from '../vendor/three/three.module.min.js';
import { sites } from './sites.js';

// The market threshold is behind the last stalls. Its open span is wider
// than a marching column. The lights at the shop entrances remain separate.
export function marketGate(city, group, kit, weather, surfaces) {
  const { box, pillar, beam, lantern } = kit;
  const site = sites[city.id],
    z = 2.71;
  const triple = ['crown', 'twin', 'step'].includes(site.crest);
  const lanternDye = ['lotus', 'pool'].includes(site.garden);
  const lacquer = site.accent,
    oak = 0x492819,
    gold = 0xcba669;
  function eaves(x, y, w, rise) {
    const curve = (u, v) => [
      x + u * w * 0.5,
      y + 0.115 * u ** 4 + rise * (1 - v) * (0.99 - 0.29 * v),
      z + v * 0.387,
    ];
    for (const side of [-1, 1]) {
      const points = [],
        indices = [];
      const strip = 32;
      for (let j = 0; j <= strip; j++)
        for (let k = 0; k <= 5; k++) {
          const [px, py, pz] = curve((j / strip) * 2 - 1, k / 5);
          points.push(px, py, z + (pz - z) * side);
          if (!j || !k) continue;
          const i = j * 6 + k;
          indices.push(i - 7, i - 1, i, i, i - 6, i - 7);
        }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const m = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ side: T.DoubleSide, color: site.color, roughness: 0.63 }),
      );
      m.receiveShadow = m.castShadow = true;
      group.add(m);
      for (let j = 0; j <= strip; j++) {
        const u = (j / strip) * 2 - 1;
        const [px, py] = curve(u, 1);
        beam([px, py, z + side * 0.388], [px, py + rise * 0.436, z + side * 0.188], 0.016, 0x534638);
        if (j % 2 === 0)
          beam([px, py - 0.013, z + 0.397 * side], [px, py - 0.013, z + 0.377 * side], 0.026, gold);
      }
    }
    for (let i = 0; i < 12; i++) beam(curve(i / 6 - 1, 0), curve((i + 1) / 6 - 1, 0), 0.033, 0x71634c);
    for (const side of [-1, 1]) {
      const edge = curve(side, 0);
      beam(edge, [edge[0] + side * 0.087, edge[1] + 0.112, z], 0.027, gold);
    }
    box(x, y - 0.027, z, w * 0.95, 0.066, 0.695, oak);
    box(x, y - 0.093, z + 0.325, w * 0.91, 0.045, 0.123, 0x344639);
    box(x, y - 0.109, z + 0.385, w * 0.91, 0.014, 0.012, gold);
  }
  for (const side of [-1, 1]) {
    const x = side * 2.584;
    pillar(x, 1.43, z, 0.086, 2.5, lacquer);
    for (const y of [0.29, 0.48, 1.93, 2.19, 2.49]) {
      pillar(x, y, z, 0.105, 0.086, y < 0.55 ? 0x817465 : oak);
      pillar(x, y + 0.047, z, 0.115, 0.013, gold);
    }
    box(x, 0.249, z, 0.321, 0.152, 0.31, 0x857c66);
    for (let k = 0; k < 3; k++) {
      box(x, 2.278 + 0.097 * k, z, 0.32 + k * 0.18, 0.084, 0.32 + k * 0.1, k === 1 ? 0x2b4d42 : oak);
      box(x, 2.317 + 0.097 * k, z, 0.36 + k * 0.18, 0.016, 0.335 + k * 0.1, gold);
    }
    beam([x, 1.84, z], [x - side * 0.6, 2.235, z], 0.062, oak);
    lantern(side * 2.07, 1.87, z + 0.268, 0.87);
    lantern(side * 1.27, 1.94, z + 0.221, 0.63);
  }
  box(0, 2.277, z, 5.74, 0.218, 0.27, lacquer);
  box(0, 2.156, z, 5.6, 0.039, 0.303, gold);
  box(0, 2.423, z, 5.5, 0.092, 0.319, 0x284538);
  for (let k = -11; k <= 11; k++) {
    box(k * 0.224, 2.331, z + 0.15, 0.133, 0.132, 0.044, gold);
    box(k * 0.224, 2.331, z + 0.18, 0.091, 0.091, 0.043, 0x253937);
  }
  eaves(0, 2.61, 5.98, triple ? 0.46 : 0.311);
  if (triple) {
    box(0, 3.053, z, 2.86, 0.42, 0.457, lacquer);
    for (let k = -5; k <= 5; k++) box(0.246 * k, 3.18, z + 0.24, 0.046, 0.32, 0.081, gold);
    eaves(0, 3.43, 3.78, 0.352);
  }
  const plaque = document.createElement('canvas');
  plaque.width = 640;
  plaque.height = 176;
  const ctx = plaque.getContext('2d');
  ctx.fillStyle = lanternDye ? '#10302d' : '#362119';
  ctx.fillRect(0, 0, 640, 176);
  ctx.strokeStyle = '#d5ad66';
  for (const inset of [5, 12]) {
    ctx.lineWidth = inset === 5 ? 5 : 2;
    ctx.strokeRect(inset, inset, 640 - 2 * inset, 176 - 2 * inset);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe2a0';
  ctx.font = 'bold 112px "Kaiti SC","Songti SC",serif';
  const name = city.name + '南市';
  for (let i = 0; i < name.length; i++) ctx.fillText(name[i], 320 + (i - (name.length - 1) * 0.5) * 139, 93);
  const texture = new T.CanvasTexture(plaque);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = new T.Mesh(new T.PlaneGeometry(1.762, 0.486), new T.MeshBasicMaterial({ map: texture }));
  sign.position.set(0, 2.188, z + 0.297);
  group.add(sign);
  box(0, 2.188, z + 0.23, 1.84, 0.538, 0.123, oak);
  // Two swatches of woven cloth under the crossbeam. Their tops stay
  // fixed, with the lower edge following the same wind as the street.
  const positions = [],
    index = [],
    uv = [];
  for (const k of [-1, 1]) {
    const base = positions.length / 3;
    for (let iy = 0; iy <= 9; iy++)
      for (let ix = 0; ix <= 4; ix++) {
        const u = ix / 4,
          v = iy / 9;
        positions.push(
          k * 1.667 + (u - 0.5) * 0.352,
          2.16 - v * 0.769 - 0.052 * v * Math.sin(u * Math.PI),
          z + 0.052 * Math.sin(Math.PI * u * 2.4),
        );
        uv.push(u, v);
        const n = base + iy * 5 + ix;
        if (ix && iy) index.push(n - 6, n - 1, n, n, n - 5, n - 6);
      }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    color: lanternDye ? 0x317b74 : site.accent,
    map: surfaces.load('rough_linen_Diffuse'),
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = weather.breeze;
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.z+=uv.y*.11*sin(position.x*.96+uv.y*5.-wind*2.45);
      transformed.x+=uv.y*uv.y*.077*cos(wind*1.7+uv.y*5.2);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec2 q=abs(vMapUv-.5);
      float hem=step(.409,max(q.x,q.y));
      float thread=1.-smoothstep(.015,.031,abs(q.x+q.y*2.-.245));
      diffuseColor.rgb=mix(diffuseColor.rgb*1.53,vec3(.54,.287,.081),.84*max(thread,hem));`,
    );
  };
  group.add(new T.Mesh(geo, mat));
}
