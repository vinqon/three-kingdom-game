import { fortressStandard } from './pennants.js';
import { stoneApproaches } from './threshold.js';
import { gatehouse, portalFor } from './portals.js';
import { garden, gardenMaterials } from './gardens.js';
import { buildWards, frontage, rearCourt } from './neighbours.js';
import { civicCentre, roofProfile } from './landmarks.js';
import { gatePose, bannerPose } from './arrival.js';
import { marketPlots } from './streets.js';
import { townscape, hinterland } from './districts.js';
import { buildCompound } from './quarters.js';
import { joinery, shopSigns } from './joinery.js';
import * as T from '../vendor/three/three.module.min.js';
import { random } from './land.js';

export const colors = { wei: 0x3265a4, shu: 0xb22c23, wu: 0x208064 };
export const seals = { wei: '魏', shu: '蜀', wu: '吴' };
// Width, depth, roof palette, landmark, storeys, street orientation.
export const plans = {
  xuchang: [20, 17, 0, '府', 3, 0.12],
  ye: [17, 18, 1, '台', 3, -0.24],
  luoyang: [20, 20, 0, '宫', 4, 0],
  wan: [15, 17, 3, '市', 2, 0.3],
  runan: [17, 14, 2, '仓', 2, -0.3],
  xiangyang: [19, 18, 0, '关', 3, Math.atan2(20, 140)],
  hefei: [17, 16, 1, '营', 2, 0.16],
  shouchun: [15, 16, 2, '台', 2, 0.6],
  chengdu: [20, 19, 2, '宫', 3, -0.22],
  guanghan: [15, 14, 1, '市', 2, 0.14],
  zitong: [14, 17, 2, '关', 2, 0.35],
  hanzhong: [16, 19, 0, '关', 3, -0.36],
  ba: [14, 15, 2, '台', 2, 0.05],
  yongan: [14, 18, 1, '关', 3, 0.23],
  jiangling: [19, 16, 3, '仓', 2, Math.atan2(20, 140)],
  wuling: [15, 17, 2, '营', 2, -0.24],
  jianye: [20, 19, 1, '宫', 4, 0.27],
  guangling: [17, 14, 0, '市', 3, 0.22],
  lujiang: [14, 16, 3, '营', 2, 0.14],
  chaisang: [16, 18, 1, '仓', 3, -0.18],
  changsha: [18, 16, 2, '市', 3, 0.22],
  yuzhang: [15, 15, 0, '府', 2, 0.34],
  wujun: [18, 15, 1, '府', 3, -0.34],
  kuaiji: [14, 17, 3, '台', 2, 0.38],
};
const palette = [0x35434b, 0x3e5150, 0x494236, 0x505056];

function tileRoof() {
  // Curved hip roof in four slopes, with swept corners and a raised ridge.
  const p = [];
  function v(side, t, h) {
    const ax = [-1, 1, 1, -1],
      az = [-1, -1, 1, 1];
    const x = ax[side] * (1 - t) + ax[(side + 1) % 4] * t;
    const z = az[side] * (1 - t) + az[(side + 1) % 4] * t;
    return [
      x * (1 - h * 0.6) * 0.5,
      h * (0.58 + 0.42 * h) + 0.32 * Math.pow(x * z, 4) * (1 - h) ** 4,
      z * (1 - h) * 0.5,
    ];
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 12; j++)
      for (let k = 0; k < 5; k++) {
        const a = v(i, j / 12, k / 5),
          b = v(i, (j + 1) / 12, k / 5),
          d = v(i, j / 12, (k + 1) / 5),
          e = v(i, (j + 1) / 12, (k + 1) / 5);
        p.push(...a, ...d, ...b, ...b, ...d, ...e);
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

export function cityscape(scene, cities, low, surfaces, uniforms) {
  const gardenKit = gardenMaterials(surfaces, uniforms, low);
  const ramps = stoneApproaches(scene, surfaces, uniforms);
  const outer = hinterland(scene, cities, plans, low, uniforms, surfaces);
  const batches = [[], [], [], [], [], [], []],
    flags = [],
    gates = [];
  const lanterns = [],
    closeDetails = [];
  const flame = document.createElement('canvas');
  flame.width = flame.height = 96;
  const brush = flame.getContext('2d'),
    glow = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [offset, tint] of [
    [0, '#fff2ad'],
    [0.15, '#ffbc43cc'],
    [0.36, '#ff72144b'],
    [1, '#ee431100'],
  ])
    glow.addColorStop(offset, tint);
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 96, 96);
  const light = new T.SpriteMaterial({
    map: new T.CanvasTexture(flame),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.48,
  });
  const standards = {};
  const signAtlas = shopSigns();
  for (const [id, seal] of Object.entries(seals)) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 576;
    const c = canvas.getContext('2d');
    c.scale(3, 3);
    c.fillStyle = '#' + colors[id].toString(16).padStart(6, '0');
    c.fillRect(0, 0, 128, 192);
    c.strokeStyle = '#dbb56e';
    c.lineWidth = 4;
    c.strokeRect(7, 7, 114, 178);
    c.fillStyle = '#fff1cd';
    c.font = 'bold 86px "Kaiti SC",serif';
    c.textAlign = 'center';
    c.fillText(seal, 64, 125);
    const noise = random(1963);
    for (let j = 0; j < 7000; j++) {
      c.fillStyle = noise() > 0.45 ? '#1119' : '#ede3bc44';
      c.fillRect(noise() * 128, noise() * 192, noise() * 1.7, noise() * 1.3);
    }
    c.lineWidth = 1.25;
    c.strokeRect(12, 12, 104, 168);
    for (const y of [31, 162]) {
      c.beginPath();
      c.moveTo(24, y);
      c.lineTo(49, y);
      c.moveTo(79, y);
      c.lineTo(104, y);
      c.stroke();
      c.save();
      c.translate(64, y);
      c.rotate(Math.PI / 4);
      c.strokeRect(-6, -6, 12, 12);
      c.fillStyle = '#e7bc79';
      c.fillRect(-2.7, -2.7, 5.4, 5.4);
      c.restore();
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    standards[id] = texture;
  }
  const obj = new T.Object3D(),
    col = new T.Color();
  const group = new T.Group();
  scene.add(group);
  for (const city of cities) {
    const [w, d, style, kind, , r] = plans[city.id];
    const roofColor = palette[style],
      wood = 0x773d25,
      cream = 0xe6cf9f,
      red = 0x923424,
      gold = 0xcb9755;
    const seed = random(city.id.split('').reduce((n, s) => n * 31 + s.charCodeAt(0), 0));
    const cos = Math.cos(r),
      sin = Math.sin(r),
      X = city.position.x,
      Z = city.position.y;
    const [, , corners, lanes] = townscape[city.id];
    const portal = portalFor(city.id);
    const fine = city.id === 'xiangyang' || city.id === 'jiangling' || city.capitalOf;
    const wall = kind === '关' ? 2.85 : city.capitalOf ? 2.52 : 2.1;
    const trim = joinery(scene, city, plans[city.id], wall, low, uniforms, signAtlas, surfaces);
    function part(i, x, y, z, a, b, c, color, turn = 0) {
      obj.position.set(X + cos * x + sin * z, y, Z - sin * x + cos * z);
      obj.scale.set(a, b, c);
      obj.rotation.y = r + turn;
      obj.updateMatrix();
      batches[i].push([obj.matrix.clone(), color]);
    }
    const box = (...a) => part(0, ...a);
    function illuminate(x, y, z, size) {
      const lamp = new T.Sprite(light);
      lamp.position.set(X + cos * x + sin * z, y, Z - sin * x + cos * z);
      lamp.scale.setScalar(size);
      group.add(lamp);
      lanterns.push([lamp, size]);
    }
    function roof(x, y, z, a, b, c, tile = roofColor) {
      if (a > 5) {
        a *= 1.13;
        c *= 1.15;
        trim.ridge(x, y, z, a, b, c);
      }
      part(1, x, y, z, a, b, c, tile);
      box(x, y + b, z, a * 0.48, 0.14, 0.16, 0x84765d);
      for (const s of [-1, 1]) box(x + a * 0.23 * s, y + b + 0.1, z, 0.11, 0.25, 0.15, gold);
      box(x, y - 0.035, z, a * 0.91, 0.095, c * 0.91, wood);
      if (fine && a > 5) {
        for (const s of [-1, 1]) {
          const eave = z + s * c * 0.485;
          box(x, y - 0.11, eave, a * 0.92, 0.13, 0.14, 0x473124);
          box(x, y - 0.045, eave, a * 0.94, 0.038, 0.154, 0xbaa66e);
          for (let j = -12; j <= 12; j++) {
            const f = j / 12,
              px = x + f * a * 0.48;
            const rise = 0.21 * b * Math.pow(f, 4);
            box(px, y + rise - 0.05, eave, 0.105, 0.11, 0.24, 0x584532);
            if (Math.abs(j) % 3 === 0) {
              box(px, y + rise - 0.21, eave - s * 0.28, 0.21, 0.17, 0.44, 0x77412b);
              box(px, y + rise - 0.35, eave - s * 0.32, 0.16, 0.15, 0.25, 0xa36b3b);
            }
          }
        }
      }
    }
    function hall(x, z, base, width, depth, floors, large = false) {
      let y = base;
      for (let f = 0; f < floors; f++) {
        const h = large ? 2.05 : 1.29;
        box(x, y + h / 2, z, width, h, depth, large ? red : cream);
        box(x, y + 0.13, z, width + 0.27, 0.26, depth + 0.27, 0x9e947d);
        for (const s of [-1, 1]) {
          box(x, y + h * 0.59, z + s * (depth / 2 + 0.025), width * 0.86, h * 0.5, 0.07, 0x402a1e);
          if (large || !low)
            for (let k = -2; k <= 2; k++)
              box(
                x + k * width * 0.22,
                y + h * 0.5,
                z + s * (depth / 2 + 0.12),
                0.13,
                h,
                0.14,
                large ? 0xbd4930 : wood,
              );
          box(x + s * width * 0.49, y + h * 0.51, z, 0.12, h, depth * 0.99, wood);
          const face = x + s * (width * 0.5 + 0.064);
          box(face, y + h * 0.565, z, depth * 0.77, h * 0.49, 0.053, 0x40291d, Math.PI * 0.5);
          for (const dy of [0.305, 0.821]) box(face, y + h * dy, z, 0.19, 0.071, depth * 0.88, wood);
          for (const k of [-1, 0, 1])
            box(face + s * 0.053, y + h * 0.56, z + k * depth * 0.395, 0.127, h * 0.555, 0.093, wood);
        }
        if (large) trim.balcony(x, y, z, width, depth);
        if (fine && large) {
          for (const s of [-1, 1]) {
            const line = z + s * (depth / 2 + 0.37);
            box(x, y + 0.05, z, width + 0.95, 0.19, depth + 0.97, 0x60422d);
            box(x, y + 0.6, line, width + 0.72, 0.07, 0.089, 0x9d472a);
            box(x, y + 0.24, line, width + 0.69, 0.05, 0.065, gold);
            for (let b = -9; b <= 9; b++) {
              const px = x + (b * (width + 0.53)) / 18;
              box(px, y + 0.34, line, 0.054, 0.57, 0.054, wood);
              if (b % 3 === 0) box(px, y + 0.66, line, 0.084, 0.11, 0.084, 0xc7a364);
            }
            for (const k of [-1, 1]) {
              const px = x + k * (width * 0.43);
              box(px, y + h * 0.69, line, 0.045, 0.66, 0.045, wood);
              part(2, px, y + h * 0.53, line, 0.14, 0.31, 0.14, 0xdf5625);
              box(px, y + h * 0.53 - 0.19, line, 0.16, 0.066, 0.16, gold);
              box(px, y + h * 0.53 - 0.31, line, 0.022, 0.21, 0.022, red);
            }
          }
        }
        if (fine && large)
          for (const k of [-1, 1]) {
            const dx = x + k * (width * 0.5 + 0.11);
            box(dx, y + 0.05, z, 0.3, 0.2, depth + 0.96, wood);
            box(dx, y + 0.61, z, 0.075, 0.077, depth + 0.91, red);
            for (let j = 0; j < 9; j++)
              box(dx, y + 0.36, z + (depth + 0.84) * (j / 8 - 0.5), 0.07, 0.55, 0.07, wood);
            if (city.id === 'xiangyang' || city.id === 'jiangling') {
              illuminate(x + k * width * 0.43, y + 1.15, z + depth / 2 + 0.8, 0.95);
            }
          }
        box(x, y + h - 0.13, z, width + 0.4, 0.16, depth + 0.36, large ? gold : wood);
        const rise = large ? 1.49 : 1.07;
        roof(x, y + h, z, width + 1.35, rise, depth + 1.33);
        y += h + rise * 0.77;
        width *= 0.83;
        depth *= 0.83;
      }
    }
    box(0, 0.05, 0, w * 2 + 0.35, 0.24, d * 2 + 0.35, 0xae936d);
    box(0, 0.18, 0, 4.9, 0.04, d * 2, 0xd5bb8d);
    box(0, 0.178, 0, w * 2, 0.04, 4.5, 0xd5bb8d);
    for (const side of [-1, 1]) {
      for (const i of [-1, 1]) {
        const span = w - 2.25,
          mid = i * (w + 2.25) * 0.5;
        box(mid, wall / 2, side * d, span, wall, 1.35, 0x978269);
        box(mid, wall, side * d, span, 0.29, 1.56, 0xb6a489);
        box(mid, 0.39, side * d, span, 0.7, 1.6, 0x796c59);
        box(side * w, wall / 2, i * (d + 2.25) * 0.5, 1.35, wall, d - 2.25, 0x998366);
        box(side * w, wall, i * (d + 2.25) * 0.5, 1.55, 0.29, d - 2.25, 0xbba587);
        for (let k = 2.55; k < w; k += 1.15)
          box(k * i, wall + 0.39, side * (d + 0.54), 0.72, 0.55, 0.42, 0xab987a);
        for (let k = 2.55; k < d; k += 1.15)
          box(side * (w + 0.54), wall + 0.39, k * i, 0.42, 0.55, 0.72, 0xab987a);
        box(i * w, wall * 0.55, side * d, 3.75, wall * 1.14, 3.75, 0x8e7d67);
        const corner = corners[side === 1 ? (i < 0 ? 0 : 1) : i < 0 ? 3 : 2];
        if (corner) hall(i * w, side * d, wall * 1.11, 3.02, 3.02, corner);
      }
      box(0, wall + 0.2, side * d, 6.6, 0.6, 3.1, 0xa18c6c);
      gatehouse(city.id, side, d, wall, { box, part, hall, trim, illuminate });
      {
        for (const k of [-1, 1]) {
          box(k * 2.52, wall * 0.5, side * d, 0.6, wall + 0.13, 2.14, 0x7b7059);
          box(k * 2.52, wall - 0.2, side * d, 0.77, 0.34, 2.34, 0xaaa081);
          box(k * 2.52, 0.37, side * d, 0.79, 0.73, 2.36, 0x756d61);
        }
        box(0, wall + 0.2, side * (d + 1.6), 2.16, 0.6, 0.11, 0x311f17);
        box(0, wall + 0.49, side * (d + 1.6), 2.3, 0.077, 0.16, gold);
        const nameplate = document.createElement('canvas');
        nameplate.width = 512;
        nameplate.height = 128;
        const ctx = nameplate.getContext('2d');
        ctx.fillStyle = '#291a11';
        ctx.fillRect(0, 0, 512, 128);
        ctx.strokeStyle = '#b6864b';
        ctx.lineWidth = 6;
        ctx.strokeRect(7, 7, 498, 114);
        ctx.fillStyle = '#fad086';
        ctx.textAlign = 'center';
        ctx.font = 'bold 92px "Kaiti SC",serif';
        ctx.fillText(city.name.split('').reverse().join('　'), 256, 94);
        const texture = new T.CanvasTexture(nameplate);
        texture.colorSpace = T.SRGBColorSpace;
        const plate = new T.Mesh(new T.PlaneGeometry(2.18, 0.58), new T.MeshBasicMaterial({ map: texture }));
        plate.position.set(X + sin * side * (d + 1.7), wall + 0.19, Z + cos * side * (d + 1.7));
        plate.rotation.y = r + (side === 1 ? 0 : Math.PI);
        group.add(plate);
        const sidePlate = plate.clone();
        const facing = r + (side * Math.PI) / 2;
        sidePlate.position.set(
          X + Math.sin(facing) * (w + 1.62),
          wall + 0.19,
          Z + Math.cos(facing) * (w + 1.62),
        );
        sidePlate.rotation.y = facing;
        group.add(sidePlate);
        box(side * (w + 1.55), wall + 0.19, 0, 0.11, 0.68, 2.31, wood);
        for (const k of [-1, 1]) {
          box(side * (w + 1.16), wall * 0.5, k * 2.48, 0.38, wall, 0.36, wood);
          box(side * (w + 1.38), wall * 0.51, k * 2.48, 0.085, wall * 0.93, 0.21, red);
          for (let j = 0; j < 4; j++)
            box(side * (w + 1.41), 0.33 + 0.53 * j, k * 2.48, 0.104, 0.066, 0.38, gold);
          trim.lantern(side * (w + 1.68), wall - 0.84, k * 2.92, 1.46);
          illuminate(side * (w + 1.86), wall - 0.84, k * 2.92, 1.34);
        }
        box(side * (w + 1.43), wall - 0.146, 0, 0.25, 0.169, 5.31, wood);
        for (const k of [-1, 1]) {
          const x = k * 2.57,
            z = side * (d + 1.24);
          box(x, wall - 0.42, z, 0.57, 0.095, 0.65, wood);
          part(2, x, wall - 0.84, z, 0.24, 0.53, 0.24, 0xcf3615);
          for (let j = 0; j < 5; j++) part(2, x, wall - 1.07 + j * 0.119, z, 0.248, 0.019, 0.248, 0x743326);
          box(x, wall - 1.15, z, 0.32, 0.09, 0.32, gold);
          box(x, wall - 1.3, z, 0.055, 0.25, 0.055, red);
          if (side === 1) illuminate(k * 2.94, wall - 0.89, d + 1.98, 1.45);
        }
      }
      box(side * w, wall + 0.2, 0, 2.9, 0.6, 6.3, 0x998969);
      hall(side * w, 0, wall + 0.5, 2.7, 4.3, 1);
      for (const axis of [0, 1]) {
        const x = axis ? side * w : 0,
          z = axis ? 0 : side * d;
        const gate = new T.Group();
        gate.position.set(X + cos * x + sin * z, wall * 0.5, Z - sin * x + cos * z);
        gate.rotation.y = r + (axis * Math.PI) / 2;
        group.add(gate);
        ramps.put(gate.position.x, gate.position.z, gate.rotation.y + (side === -1 ? Math.PI : 0));
        const woodwork = new T.MeshStandardMaterial({
          color: 0xc15932,
          map: surfaces.load('rough_wood_Diffuse'),
          roughness: 0.61,
        });
        const bronze = new T.MeshStandardMaterial({ color: 0xe1af5d, metalness: 0.47, roughness: 0.39 });
        const barMaterial = new T.MeshLambertMaterial({ color: 0x392c21 });
        for (const leaf of [-1, 1]) {
          const hinge = new T.Group();
          hinge.position.x = leaf * 2.244;
          gate.add(hinge);
          const door = new T.Mesh(new T.BoxGeometry(2.244, wall, 0.154), woodwork);
          door.castShadow = door.receiveShadow = true;
          door.position.x = -leaf * 1.122;
          hinge.add(door);
          gates.push({
            city: city.id,
            hinge,
            leaf,
            side,
            bearing: gate.rotation.y + (side === -1 ? Math.PI : 0),
          });

          // Vertical timbers, narrow inset seams and a raised bronze boss
          // share the pivot of the moving door rather than the stone arch.
          if (fine && axis === 0) {
            const lines = new T.InstancedMesh(new T.BoxGeometry(0.016, wall * 0.996, 0.009), barMaterial, 8);
            for (let j = 0; j < 8; j++)
              lines.setMatrixAt(j, new T.Matrix4().makeTranslation((j - 3.5) * 0.249, 0, side * 0.079));
            door.add(lines);
            const boss = new T.Mesh(new T.CylinderGeometry(0.119, 0.146, 0.053, 10), bronze);
            boss.rotation.x = Math.PI * 0.5;
            boss.position.set(-leaf * 0.832, 0.012, 0.103 * side);
            door.add(boss);
          }
          const studs = new T.InstancedMesh(new T.SphereGeometry(0.042, 7, 5), bronze, 35);
          const matrix = new T.Matrix4();
          for (let j = 0; j < 7; j++)
            for (let k = 0; k < 5; k++)
              studs.setMatrixAt(
                j * 5 + k,
                matrix.makeTranslation((k - 2) * 0.421, (j - 3) * wall * 0.12, side * 0.086),
              );
          door.add(studs);
          const braces = new T.InstancedMesh(new T.BoxGeometry(2.22, 0.073, 0.038), barMaterial, 8);
          for (let j = 0; j < 8; j++)
            braces.setMatrixAt(
              j,
              matrix.makeTranslation(0, ((j % 4) - 1.5) * wall * 0.28, (j < 4 ? 1 : -1) * 0.089),
            );
          door.add(braces);
          const seam = new T.Mesh(new T.BoxGeometry(0.045, wall, 0.195), barMaterial);
          seam.position.x = -leaf * 1.095;
          door.add(seam);
          const ring = new T.Mesh(new T.TorusGeometry(0.122, 0.021, 8, 20), bronze);
          ring.position.set(-leaf * 0.832, -0.082, 0.144 * side);
          door.add(ring);
        }
      }
    }
    const block = { box, part, hall, roof, trim, seed, low, illuminate };
    // Keep the north-west ward clear for the main landmark.
    buildCompound(city.id, 3, ...rearCourt(city.id, plans[city.id]), -1, -1, block);
    const court = civicCentre(city.id, plans[city.id], block);
    closeDetails.push(garden(scene, city, plans[city.id], gardenKit, court, low));
    buildWards(city.id, plans[city.id], block);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const x = side * (w - 1.7),
          z = -d + 3 + (k * (2 * d - 6)) / 5;
        box(x, 1.5, z, 0.095, 2.65, 0.095, wood);
        box(x, 2.61, z, 0.48, 0.56, 0.48, 0xbd3922);
        box(x, 2.92, z, 0.54, 0.1, 0.54, 0x473731);
        box(x, 2.3, z, 0.54, 0.1, 0.54, 0x473731);
      }

      const { x: width, z: center } = frontage(plans[city.id]);
      buildCompound(city.id, side === -1 ? 0 : 1, side * width, center, side, 1, block);
      if (side === 1) buildCompound(city.id, 2, width, -center, 1, -1, block);
      // Shops face the central axis, leaving a broad street for the columns.
      if (w >= 16 || lanes > 1)
        for (const v of [-1, 1]) {
          if (v < 0 && side < 0) continue;
          for (let j = 0; j < lanes; j++) {
            const z = v * (4.57 + (j * (d - 7.7)) / Math.max(1, lanes - 1));
            hall(side * 4.93, z, 0.22, 3.23, 2.15, seed() > 0.68 ? 2 : 1);
          }
        }

      for (const z of [d, -d]) {
        const x = side * portal.poles;
        box(x, wall + 2.14, z, 0.13, 4.4, 0.13, wood);
        const flag = new T.Mesh(
          new T.PlaneGeometry(1.36, 2.24, 16, 12),
          fortressStandard(surfaces, uniforms),
        );
        part(3, x, wall + 4.53, z, 0.107, 0.36, 0.107, gold);
        flag.position.set(X + cos * (x + 0.7) + sin * z, wall + 3.08, Z - sin * (x + 0.7) + cos * z);
        flag.rotation.y = r;
        group.add(flag);
        flags.push({ city: city.id, flag });
        const flank = flag.clone();
        flank.geometry = flag.geometry.clone();
        const tx = Math.sign(z) * w,
          tz = x + 0.7;
        box(tx, wall + 2.14, x, 0.13, 4.4, 0.13, wood);
        part(3, tx, wall + 4.53, x, 0.107, 0.36, 0.107, gold);
        flank.position.set(X + cos * tx + sin * tz, wall + 3.08, Z - sin * tx + cos * tz);
        flank.rotation.y = r - Math.PI / 2;
        group.add(flank);
        flags.push({ city: city.id, flag: flank });
      }
    }
    for (const plot of marketPlots(city, plans[city.id]))
      trim.market(plot.side * 3.25, plot.z, -plot.side, plot.style);
    closeDetails.push(trim.finish());
  }
  ramps.finish();
  const shapes = [
    new T.BoxGeometry(),
    tileRoof(),
    new T.CylinderGeometry(1, 1, 1, 12),
    new T.ConeGeometry(1, 1, 12),
    new T.IcosahedronGeometry(1, 1),
    roofProfile(false),
    roofProfile(true),
  ];
  batches.forEach((batch, i) => {
    const mesh = new T.InstancedMesh(
      shapes[i],
      new T.MeshStandardMaterial({
        side: i === 1 || i >= 5 ? T.DoubleSide : T.FrontSide,
        roughness: i === 1 || i >= 5 ? 0.51 : 0.88,
      }),
      batch.length,
    );
    batch.forEach(([matrix, hex], k) => {
      mesh.setMatrixAt(k, matrix);
      mesh.setColorAt(k, col.setHex(hex));
    });
    if (i !== 4) surfaces.architecture(mesh.material, i === 1 || i >= 5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return function update(state, play, time, progress, eye, formation) {
    outer(eye.y);
    for (const detail of closeDetails) detail(eye);
    for (const [sprite, size] of lanterns)
      sprite.scale.setScalar(size * (0.96 + 0.055 * Math.sin(time * 5.5 + sprite.position.x)));
    const origin = play && state.cities[play.command.originCityId];
    const target = play && state.cities[play.command.targetCityId];
    for (const { city, hinge, side, leaf, bearing } of gates) {
      const from = city === origin?.id;
      const open = formation && (from || city === target?.id) ? gatePose(formation, bearing, from) : 0;
      hinge.rotation.y = leaf * side * open * Math.PI * 0.51;
    }
    for (const { city, flag } of flags) {
      const banner = bannerPose(
        city === target?.id ? play : null,
        formation?.entry.banner ?? 0,
        state.cities[city].owner,
      );
      flag.material.map = standards[banner.owner];
      flag.visible = banner.lift > 0.001;
      flag.scale.y = 0.35 + 0.65 * banner.lift;
      const plan = plans[city];
      const wall = plan[3] === '关' ? 2.85 : state.cities[city].capitalOf ? 2.52 : 2.1;
      flag.position.y = wall + 0.01 + 3.07 * banner.lift;
      if (eye.distanceToSquared(flag.position) > 125 ** 2) continue;
      const p = flag.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = (i % 17) / 16,
          v = Math.floor(i / 17) / 12,
          phase = time * 3.4 - u * 6 + v * 0.75 + flag.position.x;
        const spread = 0.092 + 0.908 * banner.lift;
        p.setX(i, -0.68 + 1.36 * u * spread);
        p.setZ(i, u * spread * (0.32 * Math.sin(phase) + 0.075 * Math.sin(phase * 2.7)));
        p.setY(i, 1.12 - v * 2.24 + u * (0.082 * Math.sin(phase * 1.27) - 0.14 * v));
      }
      flag.geometry.computeVertexNormals();
      p.needsUpdate = true;
    }
  };
}
