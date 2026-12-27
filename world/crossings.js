import { pierWash, lampsAtDusk } from './tides.js';
import * as T from '../vendor/three/three.module.min.js';

// Fixed stage marks measured on the authored roads, in the direction
// indicated by each key. [distance from first town, half span, rise].
// No route is redirected or split. Two crossings may share a road.
export const crossings = {
  'chaisang/changsha': [[84.7, 43, 1.22]],
  'chaisang/jianye': [[123.4, 20, 0.99]],
  'chaisang/lujiang': [[51.9, 14.5, 0.88]],
  'chaisang/wujun': [[87.5, 11, 0.68]],
  'chaisang/xiangyang': [[161.8, 40, 1.39]],
  'changsha/lujiang': [
    [71.8, 30, 1.23],
    [197.9, 17.5, 1.03],
  ],
  'guangling/lujiang': [[54.1, 9.5, 0.65]],
  'guangling/wujun': [[116.8, 14, 0.97]],
  'hanzhong/wan': [[45.8, 10, 0.71]],
  'hefei/lujiang': [[94.7, 9, 0.62]],
  'hefei/runan': [[57.8, 16, 0.91]],
  'hefei/xuchang': [
    [62.9, 17.5, 0.98],
    [218.4, 13.5, 0.74],
  ],
  'hefei/ye': [
    [73.7, 19, 1.04],
    [184.3, 14, 0.87],
  ],
  'jiangling/xiangyang': [[87.68, 15.8, 1.26]],
  'jianye/lujiang': [
    [185.7, 10.5, 0.7],
    [215.2, 13, 0.82],
  ],
  'jianye/yuzhang': [[43.6, 8, 0.54]],
  'kuaiji/wujun': [[103.2, 11.5, 0.7]],
  'kuaiji/yuzhang': [[119.8, 10, 0.69]],
  'runan/ye': [[56.7, 10, 0.68]],
  'wan/ye': [[68.8, 9.5, 0.57]],
};

const empty = [];
export function spansFor(a, b, length, hasShouchun) {
  // Only the 24-city board includes the inlet from Shouchun.
  if (!hasShouchun && ((a === 'hefei' && b === 'lujiang') || (a === 'lujiang' && b === 'hefei')))
    return empty;
  const direct = crossings[a + '/' + b];
  if (direct) return direct;
  const reverse = crossings[b + '/' + a];
  return reverse ? reverse.map(([d, r, h]) => [length - d, r, h]).reverse() : empty;
}

export function deckRise(span, offset) {
  const u = offset / span[1];
  return Math.abs(u) >= 1 ? 0 : span[2] * (1 - u * u) ** 2;
}
export function groundRise(spans, along) {
  for (const span of spans) {
    const dz = along - span[0];
    if (Math.abs(dz) < span[1]) return deckRise(span, dz);
  }
  return 0;
}

// The top of the road is .04. Only obscure soil under the raised portion,
// retaining the original center line and the strategy-map markings.
export function bridgeRoad(shader, spans, length) {
  const holes = new T.Vector4(0, -1, 0, -1);
  spans.forEach(([d, r], i) => {
    holes.setComponent(2 * i, d - length * 0.5);
    holes.setComponent(2 * i + 1, r * 0.923);
  });
  shader.uniforms.deckGaps = { value: holes };
  shader.vertexShader =
    'varying float lengthwise;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlengthwise=position.z;');
  shader.fragmentShader =
    'varying float lengthwise;uniform vec4 deckGaps;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    if(abs(lengthwise-deckGaps.x)<deckGaps.y||abs(lengthwise-deckGaps.z)<deckGaps.w)discard;
    #include <color_fragment>
  `,
    );
}

export function buildCrossings(scene, roads, surfaces, weather, low) {
  const bridges = [];
  const timber = new T.MeshStandardMaterial({ roughness: 0.82 });
  const stone = new T.MeshStandardMaterial({
    roughness: 0.92,
    map: surfaces.load('japanese_stone_wall_Diffuse'),
  });
  const iron = new T.MeshStandardMaterial({ roughness: 0.58, metalness: 0.28 });
  const lamp = new T.MeshBasicMaterial({ color: 0xffb04b });
  surfaces.architecture(timber, false);
  const shapes = [
    new T.BoxGeometry(),
    new T.BoxGeometry(),
    new T.CylinderGeometry(1, 1, 1, 8),
    new T.SphereGeometry(1, 10, 8),
    new T.BoxGeometry(),
  ];
  const materials = [timber, stone, iron, lamp, iron];
  const obj = new T.Object3D(),
    color = new T.Color(),
    point = new T.Vector3();
  const xAxis = new T.Vector3(0, 0, 1);
  const warm = new T.Color(1.36, 0.47, 0.081),
    hot = new T.Color(4.8, 1.48, 0.193);
  for (const { a, b, road, spans: marks } of roads) {
    const length = road.geometry.parameters.depth;

    for (const span of marks) {
      const [center, half] = span;
      const hero = a.id === 'jiangling' && b.id === 'xiangyang';
      const lake = half > 22;
      const causeway = half < 12;
      const root = new T.Group();
      root.position
        .set(0, 0, center - length * 0.5)
        .applyQuaternion(road.quaternion)
        .add(road.position);
      root.position.y = 0;
      root.rotation.copy(road.rotation);
      const near = new T.Group();
      const wakes = [],
        lamps = [];
      const parts = shapes.map(() => []),
        trim = shapes.map(() => []);
      const oak = hero ? 0x603324 : lake ? 0x454337 : 0x63432e,
        rail = hero ? 0xa14728 : lake ? 0x376159 : 0x86522f;
      const gold = 0xbd8d49;
      const floor = (z) => 0.04 + deckRise(span, z);
      const add = (set, kind, x, y, z, w, h, d, tint) => {
        obj.position.set(x, y, z);
        obj.scale.set(w, h, d);
        obj.rotation.set(0, 0, 0);
        obj.updateMatrix();
        set[kind].push([obj.matrix.clone(), tint]);
      };
      const beam = (set, kind, x, y, z, endX, endY, endZ, w, h, tint, join = 0.008) => {
        point.set(endX - x, endY - y, endZ - z);
        obj.position.set((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2);
        obj.scale.set(w, h, point.length() + join);
        obj.quaternion.setFromUnitVectors(xAxis, point.normalize());
        obj.updateMatrix();
        set[kind].push([obj.matrix.clone(), tint]);
      };
      const boards = Math.ceil((half * 2) / (hero ? 0.206 : 0.29));
      const stations = Math.ceil(half / 1.18) * 2;
      const gap = (half * 2) / stations;
      for (let i = 0; i < boards; i++) {
        const z = ((i * 2) / boards - 1) * half,
          end = (((i + 1) * 2) / boards - 1) * half;
        const tone = [0x876145, 0xaa8057, 0x92674a, 0x906645, 0xa27853][(i * 11 + Math.floor(i / 5)) % 5];
        beam(parts, 0, 0, floor(z) - 0.044, z, 0, floor(end) - 0.044, end, 4.69, 0.088, tone, -0.003);
        if (!low)
          for (const side of [-1, 1])
            add(
              trim,
              2,
              side * 2.027,
              floor((z + end) / 2) + 0.002,
              (z + end) / 2,
              0.016,
              0.006,
              0.016,
              0x34281f,
            );
      }
      for (let i = 0; i <= stations; i++) {
        const z = (i - stations * 0.5) * gap,
          deck = floor(z),
          base = deck - 0.16;
        const main = i % 4 === 0 || i === stations;
        if (main) {
          if (lake || causeway) {
            const h = Math.max(0.11, base + 0.51);
            add(parts, 1, 0, base - h * 0.5, z, 4.58, h, 0.66, 0xb9ac90);
            add(parts, 1, 0, base - 0.135, z, 4.77, 0.185, 0.84, 0xc1af92);
          }
          add(parts, 0, 0, base, z, 5.13, 0.21, 0.27, oak);
          add(parts, 1, 0, -0.53, z, 4.82, 0.41, 0.89, 0x978475);
          for (const s of [-1, 1]) {
            wakes.push([2.33 * s, z]);
            add(trim, 1, 2.295 * s, -0.462, z, 0.36, 0.24, 0.78, 0x9b9786);
            add(trim, 1, 2.47 * s, -0.53, z, 0.21, 0.21, 0.49, 0x7b745f);
          }
          for (const x of [-1.92, 0, 1.92]) {
            add(parts, 0, x, (base - 1.25) / 2, z, 0.239, base + 1.25, 0.275, 0x553824);
            for (const dir of [-1, 1]) {
              if ((dir < 0 && i === 0) || (dir > 0 && i === stations)) continue;
              const end = z + dir * gap * 1.67;
              beam(parts, 0, x, base - 0.91, z, x, floor(end) - 0.147, end, 0.124, 0.152, oak);
            }
          }
        }
        for (const side of [-1, 1]) {
          const x = side * 2.235;
          if (i < stations) {
            const end = z + gap,
              top = floor(end);
            beam(parts, 0, side * 2.13, deck - 0.149, z, side * 2.13, top - 0.149, end, 0.173, 0.212, oak);
            beam(trim, 4, side * 2.223, deck - 0.097, z, side * 2.223, top - 0.097, end, 0.015, 0.027, gold);
            for (const y of [0.087, 0.26])
              beam(parts, 0, x, deck + y, z, x, top + y, end, 0.054, 0.045, rail);
            if (lake) {
              beam(parts, 0, x, deck + 0.11, z, x, top + 0.239, end, 0.023, 0.022, rail);
              beam(parts, 0, x, deck + 0.239, z, x, top + 0.11, end, 0.023, 0.022, rail);
            } else
              for (let k = 1; k <= 3; k++) {
                const u = z + (gap * k) / 4;
                add(trim, 0, x, floor(u) + 0.17, u, 0.03, 0.169, 0.028, oak);
              }
          }
          const h = main ? 0.442 : 0.335;
          add(parts, 0, x, deck + h / 2, z, 0.087, h, 0.085, oak);
          add(parts, 4, x, deck + h, z, 0.112, 0.035, 0.116, gold);
          if (main) {
            add(trim, 4, x, deck + 0.062, z, 0.125, 0.05, 0.129, 0x3d3030);
            if (causeway && i !== 0 && i !== stations) {
              add(parts, 1, x, deck + 0.24, z, 0.137, 0.48, 0.142, 0xc6b593);
              add(parts, 2, x, deck + 0.497, z, 0.086, 0.049, 0.086, gold);
              continue;
            }
            add(parts, 2, x, deck + 0.636, z, 0.025, 0.41, 0.025, 0x432c19);
            const ly = deck + 0.754;
            lamps.push([x, ly, z]);
            add(parts, 3, x, ly, z, 0.096, 0.132, 0.096, 0xffffff);
            for (const sy of [-1, 1]) {
              add(parts, 2, x, ly + sy * 0.12, z, 0.084, 0.034, 0.084, 0x4d2d15);
              add(trim, 2, x, ly + sy * 0.066, z, 0.087, 0.007, 0.087, 0x782e12);
            }
            add(trim, 2, x, ly + 0.158, z, 0.024, 0.056, 0.024, gold);
            add(trim, 0, x, ly - 0.219, z, 0.021, 0.135, 0.019, 0x94291c);
          }
        }
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const z = side * (half - i * 0.549);
          add(
            parts,
            1,
            0,
            (floor(z) - 0.112 - 1.3) / 2,
            z,
            4.65 + i * 0.067,
            1.3 + floor(z) - 0.112,
            0.58,
            0xb0a491,
          );
        }
      }
      for (const set of [parts, trim]) {
        set.forEach((batch, k) => {
          if (!batch.length) return;
          const mesh = new T.InstancedMesh(shapes[k], materials[k], batch.length);
          batch.forEach(([matrix, tint], i) => {
            mesh.setMatrixAt(i, matrix);
            mesh.setColorAt(i, color.setHex(tint));
          });
          mesh.castShadow = k !== 3 && !low;
          mesh.receiveShadow = k !== 3;
          (set === parts ? root : near).add(mesh);
        });
      }
      near.add(pierWash(weather, wakes), lampsAtDusk(weather, lamps));
      root.add(near);
      scene.add(root);
      bridges.push({ root, near, half });
    }
  }
  // Keep tall plants outside the space swept by the side camera.
  const clearView = (x, z) =>
    !bridges.some(({ root }) => (x - root.position.x) ** 2 + (z - root.position.z) ** 2 < 14 ** 2);
  const update = (focus, dist) => {
    lamp.color.copy(warm).lerp(hot, Math.min(1, weather.blue.value + weather.rain.value * 0.35));
    for (const { root, near, half } of bridges) {
      const range = Math.hypot(focus.x - root.position.x, focus.z - root.position.z);
      near.visible = range < half + (low ? 41 : 66) && dist < 98;
    }
  };
  return { update, clearView };
}

export function bridgeShot(f, t, portrait) {
  const cut = f.crossing;
  if (!cut || t < cut.start || t > cut.end) return null;
  const u = (t - cut.start) / (cut.end - cut.start);
  const behind = Math.min(portrait ? 7.71 : 5.7, (Math.ceil(f.count / 14) - 1) * 0.157);
  const rise = groundRise(f.spans, f.front - behind);
  const lift = u * u * (3 - 2 * u);
  const distance = portrait ? 17.7 + behind * 1.62 - lift * 0.87 : 14.84 - lift * 1.06;
  const y = rise + 0.345;
  const low = portrait ? 12.54 + 1.63 * lift : 4.28 + 1.79 * lift;
  return {
    forward: -behind,
    side: portrait ? -0.53 : 0.8,
    y,
    turn: portrait ? 0.228 + 0.095 * u : 1.35 + u * 0.386,
    pitch: Math.asin((low - y) / distance),
    distance,
  };
}
