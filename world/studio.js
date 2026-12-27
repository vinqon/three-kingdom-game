// Standalone inspection view. This uses the actual high-detail meshes,
// pose code, facial atlas and materials from the field renderer.
import * as T from '../vendor/three/three.module.min.js';
import { costume, costumeDepth, costumeMaterial, loadPortrait, profileAtlas } from './costume.js';
import { surfaces } from './materials.js';
import { cinemaLens } from './lens.js';
import { gaitAt } from './gait.js';
import { colors } from './cities.js';
import { castSeed } from './army.js';
import { leadFile } from './wardrobe.js';

const $ = (id) => document.getElementById(id);
const canvas = document.querySelector('canvas');
const baseId = castSeed('jiangling', 'xiangyang', 'shu', 1) + leadFile;
const ids = { mantle: baseId, guard: baseId - 1, wrapped: baseId + 2, coat: baseId + 1 };
const limited = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const clamp = T.MathUtils.clamp;
const message = $('message');

function hall(scene, finishes) {
  const box = new T.BoxGeometry(),
    pole = new T.CylinderGeometry(1, 1, 1, 18);
  const wood = new T.MeshStandardMaterial({
    map: finishes.load('rough_wood_Diffuse'),
    color: 0x733422,
    roughness: 0.79,
  });
  const dark = new T.MeshStandardMaterial({
    map: finishes.load('rough_wood_Diffuse'),
    color: 0x472719,
    roughness: 0.88,
  });
  const stone = new T.MeshStandardMaterial({
    map: finishes.load('cobblestone_floor_01_Diffuse'),
    color: 0x79726b,
    roughness: 0.66,
  });
  const glow = new T.ShaderMaterial({
    uniforms: { linen: { value: finishes.load('rough_linen_Diffuse') } },
    vertexShader: `varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st; uniform sampler2D linen;
    void main(){
      float weave=texture2D(linen,st*vec2(2.,1.)).r;
      float y=abs(st.y-.52)*2.;
      float rib=smoothstep(.33,.46,abs(fract(12.*st.y)-.5));
      float edge=smoothstep(.42,.46,abs(fract(12.*st.x)-.5));
      float wick=1.-smoothstep(.03,.67,y);
      vec3 col=mix(vec3(.65,.046,.009),vec3(4.8,1.14,.16),wick);
      col*=(.18+weave)*(.98-.7*rib-.46*edge);
      gl_FragColor=vec4(max(vec3(.012),col),1.);
      #include <colorspace_fragment>
    }`,
  });
  const paper = new T.ShaderMaterial({
    uniforms: { linen: { value: finishes.load('rough_linen_Diffuse') } },
    vertexShader: `varying vec3 wall;
    void main(){vec4 p=modelMatrix*vec4(position,1.);wall=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 wall;uniform sampler2D linen;
    void main(){
      vec2 st=wall.xy;
      float threads=texture2D(linen,st*vec2(.61,.53)).r;
      float sun=exp(-length((st-vec2(.38,.52))*vec2(2.94,4.17)));
      float shadow=sin(7.*st.x+st.y*4.+sin(st.y*10.)*.5)*.4+.6;
      vec3 col=mix(vec3(.02,.022,.025),vec3(.265,.129,.056),sun+shadow*.18)*(.41+threads);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  });
  const brass = new T.MeshStandardMaterial({ color: 0xaf803b, roughness: 0.52, metalness: 0.38 });
  function item(geo, material, x, y, z, sx, sy, sz) {
    const node = new T.Mesh(geo, material);
    node.position.set(x, y, z);
    node.scale.set(sx, sy, sz);
    node.receiveShadow = true;
    scene.add(node);
    return node;
  }
  item(box, stone, 0, -0.032, 0, 3.8, 0.061, 3.8);
  item(pole, brass, 0, -0.027, 0, 0.334, 0.033, 0.334);
  item(pole, stone, 0, -0.0125, 0, 0.316, 0.024, 0.316);
  item(box, dark, 0, 0.53, -1.48, 4.5, 1.4, 0.11);
  const slats = new T.InstancedMesh(box, dark, 440);
  let i = 0;
  const matrix = new T.Matrix4();
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.53;
    item(box, paper, x, 0.58, -1.404, 0.416, 0.83, 0.037);
    for (let j = -7; j <= 7; j++)
      slats.setMatrixAt(i++, matrix.makeScale(0.009, 0.855, 0.018).setPosition(x + j * 0.029, 0.58, -1.377));
    for (let j = -9; j <= 9; j++)
      slats.setMatrixAt(i++, matrix.makeScale(0.437, 0.009, 0.018).setPosition(x, 0.58 + j * 0.046, -1.373));
  }
  slats.count = i;
  scene.add(slats);
  const sphere = new T.SphereGeometry(1, 22, 12);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const z = -0.31 - j * 0.42,
        x = side * (0.425 + 0.072 * j);
      item(pole, wood, x, 0.54, z, 0.048, 1.1, 0.048);
      for (const y of [0.084, 0.865, 0.914]) item(pole, brass, x, y, z, 0.051, 0.015, 0.051);
      const u = x - side * (0.114 + 0.046 * j),
        v = 0.535 + 0.135 * j;
      item(pole, dark, u, v + 0.19, z, 0.004, 0.326, 0.004);
      item(sphere, glow, u, v, z, 0.028, 0.045, 0.028);
      for (const sign of [-1, 1]) item(pole, brass, u, v + sign * 0.041, z, 0.027, 0.014, 0.027);
      item(pole, wood, u, v - 0.082, z, 0.005, 0.071, 0.005);
    }
    const light = new T.PointLight(0xff8229, 0.19, 1.49, 1.9);
    light.position.set(0.371 * side, 0.48, -0.51);
    scene.add(light);
  }
}
async function run() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, limited ? 1.55 : 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(0x191917);
  scene.fog = new T.FogExp2(0x323333, 0.235);
  const camera = new T.PerspectiveCamera(32, 1, 0.009, 12);
  const lens = cinemaLens(renderer, false);
  const clock = { value: 4.85 },
    weather = { breeze: clock, rain: { value: 0 }, blue: { value: 0 } };
  const finishes = surfaces(weather);
  const loader = new T.TextureLoader();
  const [data, ...skin] = await Promise.all([
    loadPortrait(),
    ...['face', 'young', 'old'].map((key) => loader.loadAsync('./assets/people/' + key + '.webp')),
  ]);
  for (const t of skin) t.colorSpace = T.SRGBColorSpace;
  const material = costumeMaterial(
    clock,
    ...skin,
    { value: profileAtlas(data.shapeData) },
    { value: data.vertices.length / 8 },
    finishes,
    weather,
  );
  const depth = costumeDepth(material);
  hall(scene, finishes);
  const main = new T.DirectionalLight(0xffd5aa, 2.41);
  main.position.set(-0.77, 0.95, 0.87);
  main.target.position.y = 0.31;
  main.castShadow = true;
  main.shadow.mapSize.set(2048, 2048);
  Object.assign(main.shadow.camera, {
    left: -0.44,
    right: 0.44,
    top: 0.5,
    bottom: -0.5,
    near: 0.1,
    far: 3.2,
  });
  main.shadow.camera.updateProjectionMatrix();
  main.shadow.bias = -0.00014;
  main.shadow.normalBias = 0.00061;
  const rim = new T.DirectionalLight(0xffce89, 3.61);
  rim.position.set(0.48, 0.66, -0.64);
  const fill = new T.DirectionalLight(0xb7d2ef, 0.84);
  fill.position.set(0.76, 0.25, 0.53);
  scene.add(new T.HemisphereLight(0xb4c6e1, 0x956f55, 1.05), main, main.target, rim, fill);
  const meshes = new Map(),
    matrix = new T.Matrix4(),
    dye = new T.Color(),
    curves = new Float32Array(12);
  let owner = 'shu',
    style = 'mantle',
    model,
    pose = 'idle',
    scale = 'body',
    moving = 0;
  let yaw = -0.31,
    pitch = 0.035,
    zoom = 1,
    spinning = false,
    paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now(),
    width,
    height,
    portrait;
  function loadStyle(name) {
    if (model) model.visible = false;
    if (!meshes.has(name)) {
      const geo = costume(2, data, -1, name);
      for (const key of ['pose', 'strideL', 'strideR', 'weightShift', 'acting'])
        geo.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(4), 4));
      const m = new T.InstancedMesh(geo, material, 1);
      m.customDepthMaterial = depth;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      meshes.set(name, m);
    }
    style = name;
    model = meshes.get(name);
    model.visible = true;
    model.setColorAt(0, dye.setHex(colors[owner]).multiplyScalar(0.82 + (ids[style] % 9) * 0.052));
    model.instanceColor.needsUpdate = true;
    canvas.dataset.style = name;
    canvas.dataset.owner = owner;
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    portrait = width <= 850 && width <= height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.setViewOffset(
      width,
      height,
      portrait ? 0 : -width * 0.089,
      portrait ? -height * 0.008 : -height * 0.03,
      width,
      height,
    );
    camera.updateProjectionMatrix();
  }
  function mark(key, value) {
    for (const item of $(key).children) item.setAttribute('aria-pressed', String(item.value === value));
  }
  function pause(value) {
    paused = value;
    $('freeze').textContent = paused ? '继续' : '暂停';
  }
  function rotate(value) {
    spinning = value;
    $('spin').setAttribute('aria-pressed', String(spinning));
  }
  function reset() {
    yaw = -0.31;
    pitch = 0.035;
    zoom = 1;
    scale = 'body';
    mark('scale', scale);
    rotate(false);
  }
  for (const group of ['owner', 'style', 'scale', 'pose']) {
    const panel = $(group);
    mark(group, { owner, style, scale, pose }[group]);
    panel.onclick = (e) => {
      const value = e.target.value;
      if (!value) return;
      if (group === 'owner') {
        owner = value;
        loadStyle(style);
      }
      if (group === 'style') loadStyle(value);
      if (group === 'scale') {
        scale = value;
        zoom = 1;
        pitch = 0.035;
      }
      if (group === 'pose') {
        pose = value;
        pause(false);
      }
      mark(group, value);
    };
  }
  $('home').onclick = reset;
  $('freeze').onclick = () => pause(!paused);
  $('spin').onclick = () => rotate(!spinning);
  const pointers = new Map();
  const span = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    rotate(false);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const previous = pointers.size === 2 ? span() : 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (previous > 0) {
      zoom = clamp((zoom * previous) / Math.max(1, span()), 0.86, 1.9);
      return;
    }
    yaw += (e.clientX - old.x) * 0.009;
    pitch = clamp(pitch + (e.clientY - old.y) * 0.006, -0.47, 0.98);
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(e.deltaY * 0.0011), 0.86, 1.9);
  };
  canvas.onkeydown = (e) => {
    const key = e.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      rotate(false);
      yaw += key === 'ArrowRight' ? 0.16 : -0.16;
    } else if (key === 'ArrowUp' || key === 'ArrowDown')
      pitch = clamp(pitch + (key === 'ArrowUp' ? 0.093 : -0.093), -0.47, 0.98);
    else if (['+', '=', '-'].includes(key)) zoom = clamp(zoom * (key === '-' ? 1.12 : 0.89), 0.86, 1.9);
    else if (key === ' ') pause(!paused);
    else if (key === 'Home') reset();
    else return;
    e.preventDefault();
  };
  window.addEventListener('resize', resize);
  resize();
  loadStyle(style);
  pause(paused);
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.075);
    last = now;
    if (!paused) {
      clock.value += dt;
      moving += (Number(pose === 'walk') - moving) * (1 - Math.exp(-dt * 11));
    }
    if (spinning) yaw += dt * 0.46;
    const id = ids[style],
      heightScale = 0.94 + 0.117 * ((id * 0.61803399) % 1);
    const attrs = model.geometry.attributes;
    attrs.pose.setXYZW(0, id, moving, 0, (id * 1.618) % 6.28);
    attrs.pose.needsUpdate = true;
    gaitAt(clock.value, id, moving, 0, curves);
    for (const [k, channel] of ['strideL', 'strideR', 'weightShift'].entries()) {
      attrs[channel].setXYZW(0, ...curves.subarray(4 * k, 4 * k + 4));
      attrs[channel].needsUpdate = true;
    }
    model.setMatrixAt(0, matrix.makeRotationY(yaw));
    model.instanceMatrix.needsUpdate = true;
    const y = heightScale * (scale === 'body' ? 0.251 : 0.346);
    const visible = portrait ? clamp((height - 264) / height, 0.49, 0.75) : height < 530 ? 0.71 : 0.765;
    const wanted = (scale === 'body' ? 0.565 : 0.415) / visible;
    const minWidth = portrait ? 0.257 / camera.aspect : 0;
    const d = (zoom * Math.max(minWidth, wanted)) / 0.5735;
    camera.position.set(0, Math.max(0.034, y + d * Math.sin(pitch)), d * Math.cos(pitch));
    camera.lookAt(0, y, 0);
    camera.updateMatrixWorld();
    lens.draw(scene, camera, d, 9.6, d - 0.026, clock.value);
    canvas.dataset.angle = yaw.toFixed(3);
    canvas.dataset.clock = clock.value.toFixed(3);
    canvas.dataset.distance = d.toFixed(3);
    message.hidden = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
run().catch((e) => {
  console.error(e);
  message.hidden = false;
  message.textContent = '人物模型加载失败，请返回游戏重试。';
});
