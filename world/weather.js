import { lanternField } from './lamplight.js';
import { courtFrame, courtLights } from './sites.js';
import * as T from '../vendor/three/three.module.min.js';

export const lighting = {
  dusk: {
    label: '夕照',
    sun: 0xffcf96,
    sunEnergy: 3.34,
    sky: 0xd1e2ff,
    bounce: 0xb49976,
    ambient: 1.23,
    fill: 0xffecd3,
    fillEnergy: 0.67,
    fog: 0x8496a4,
    haze: 0.83,
    rain: 0,
    blue: 0,
  },
  storm: {
    label: '烟雨',
    sun: 0xdceaff,
    sunEnergy: 1.64,
    sky: 0xa5bfdc,
    bounce: 0x887e74,
    ambient: 1.19,
    fill: 0xbaccd5,
    fillEnergy: 0.68,
    fog: 0x536874,
    haze: 1.28,
    rain: 1,
    blue: 0.42,
  },
  moon: {
    label: '月夜',
    sun: 0x94caff,
    sunEnergy: 1.35,
    sky: 0x7c94bd,
    bounce: 0x64504b,
    ambient: 1.05,
    fill: 0x9fb6e7,
    fillEnergy: 0.61,
    fog: 0x334e69,
    haze: 1.12,
    rain: 0,
    blue: 1,
  },
};

function shower(scene, low, uniforms) {
  const count = low ? 2400 : 9400;
  const geometry = new T.BufferGeometry();
  const positions = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const x = Math.sin(i * 74.4721) * 7185.469;
    const y = Math.sin(i * 17.2104) * 4199.2;
    const z = Math.cos(i * 48.351) * 4671.81;
    const p = [x - Math.floor(x), y - Math.floor(y), z - Math.floor(z)];
    positions.set(p, i * 6);
    positions.set(p, i * 6 + 3);
  }
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float breeze;
      varying float alpha;
      void main(){
        float end=mod(float(gl_VertexID),2.);
        float speed=3.1+position.z*1.4;
        vec3 span=vec3(12.,8.,12.);
        vec3 drop=position*span+vec3(.64,-speed,.19)*breeze;
        vec3 local=mod(drop-cameraPosition+span*.5,span)-span*.5;
        float d=length(local);
        alpha=(1.-smoothstep(3.2,6.,d))*smoothstep(.21,.94,d)*(.36+.64*end);
        vec3 world=cameraPosition+local+vec3(.64,-speed,.19)*end*.033;
        if(world.y<.014)alpha=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float rain;
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.67,.74,.86,alpha*.23*rain);
        #include <colorspace_fragment>
      }`,
  });
  const drops = new T.LineSegments(geometry, material);
  drops.renderOrder = 4;
  drops.frustumCulled = false;
  scene.add(drops);
  return drops;
}

export function createWeather(scene, uniforms, low, cities, plans, sun, hemisphere, fill) {
  const lamps = Array.from({ length: low ? 2 : 4 }, () => {
    const lamp = new T.PointLight(0xff892e, 0, 7, 1.8);
    scene.add(lamp);
    return lamp;
  });
  const lights = [];
  for (const city of cities) {
    const [w, d, , , , angle] = plans[city.id];
    const point = (x, y, z, power) =>
      lights.push({
        position: new T.Vector3(
          city.position.x + Math.cos(angle) * x + Math.sin(angle) * z,
          y,
          city.position.y + Math.cos(angle) * z - Math.sin(angle) * x,
        ),
        power,
      });
    const court = courtFrame(plans[city.id]);
    for (const [x, y, z, power] of courtLights(city.id))
      point(court.x + x * court.s, 0.182 + y * court.h, court.z + z * court.s + 0.16, power);
    for (const side of [-1, 1]) {
      for (const side2 of [-1, 1]) {
        point(side * 2.94, 2.03, side2 * (d + 2.09), 4.5);
        point(side * 2.37, 5.71, side2 * (d + 2.12), 2.9);
        point(side2 * (w + 1.65), 1.78, side * 2.51, 3);
      }
      point(side * 1.81, 1.064, 5.46, 1.13);
      point(side * 1.74, 1.13, 9.38, 1.04);
      point(side * 2.53, 1.69, -5.5, 2.4);
    }
  }
  const rain = shower(scene, low, uniforms);
  let current = '';
  const horizon = new T.Color(),
    amber = new T.Color(0xc6aa8c);
  const closest = [];
  function update(mode, time, distance, focus, yaw, reduceMotion) {
    const preset = lighting[mode] ?? lighting.dusk;
    if (mode !== current) {
      current = mode;
      uniforms.blue.value = preset.blue;
      uniforms.rain.value = preset.rain;
      sun.color.setHex(preset.sun);
      sun.intensity = preset.sunEnergy;
      hemisphere.color.setHex(preset.sky);
      hemisphere.groundColor.setHex(preset.bounce);
      hemisphere.intensity = preset.ambient;
      fill.color.setHex(preset.fill);
      fill.intensity = preset.fillEnergy;
      horizon.setHex(preset.fog);
    }
    const vista = T.MathUtils.smoothstep(distance, 88, 440);
    const depth = 0.57 + 0.24 * preset.rain + 0.088 * preset.blue;
    scene.fog.density = (preset.haze * (depth + (1 - depth) * vista)) / (144 + distance * 3.6);
    scene.fog.color.copy(horizon);
    if (mode === 'dusk') scene.fog.color.lerp(amber, Math.max(0, Math.cos(yaw) * 0.42));
    rain.visible = !!preset.rain && !reduceMotion && distance < 100;
    hemisphere.intensity = preset.ambient + vista * (0.51 + preset.blue);
    const at = focus;
    closest.length = 0;
    if (distance < 95) {
      for (const item of lights) {
        item.range = item.position.distanceToSquared(at);
        if (item.range < 27 ** 2) closest.push(item);
      }
      closest.sort((a, b) => a.range - b.range);
    }
    for (const [i, light] of lamps.entries()) {
      const item = closest[i];
      if (!item) {
        light.intensity = 0;
        continue;
      }
      light.position.copy(item.position);
      const power = item.power * (0.6 + preset.blue * 1.66 + preset.rain * 0.43);
      light.intensity =
        power *
        (0.94 + 0.06 * Math.sin(time * 4 + item.position.x)) *
        (1 - T.MathUtils.smoothstep(item.range, 18 ** 2, 27 ** 2));
    }
  }
  return update;
}

// A limited pool of dynamic lights follows the nearest real lanterns.
// Small emissive lantern meshes stay visible in the rest of the formation.
export function procession(scene, low, weather) {
  const pool = Array.from({ length: low ? 2 : 4 }, () => {
    const light = new T.PointLight(0xff872f, 0, 2.65, 1.83);
    scene.add(light);
    return light;
  });
  const cap = 144;
  const field = (weather.handLights = lanternField());
  const frame = new T.InstancedMesh(
    new T.CylinderGeometry(0.008, 0.012, 0.65, 6),
    new T.MeshLambertMaterial({ color: 0x462b19 }),
    cap,
  );
  const flame = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 7),
    new T.MeshBasicMaterial({ color: new T.Color(5.2, 1.68, 0.27) }),
    cap,
  );
  const ring = new T.InstancedMesh(
    new T.CylinderGeometry(0.043, 0.043, 0.012, 8),
    new T.MeshStandardMaterial({ color: 0x7c461f }),
    cap * 2,
  );
  const halo = new T.InstancedMesh(
    new T.PlaneGeometry(0.65, 0.65),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: weather,
      vertexShader: `varying vec2 coord; varying float amplitude;
      void main(){
        coord=uv*2.-1.;
        vec4 p=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float depth=max(0.,-p.z);
        amplitude=(1.-smoothstep(9.,41.,depth)*.61);
        p.xy+=position.xy*clamp(.49+depth*.027,.57,1.28);
        p.z+=.07;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `varying vec2 coord; varying float amplitude;
      void main(){
        float r=length(coord);
        float luminous=pow(max(0.,1.-r),3.2);
        float core=1.-smoothstep(.0,.148,r);
        gl_FragColor=vec4(1.,.34+.18*core,.058+.093*core,amplitude*(.32*luminous+.57*core));
      }`,
    }),
    cap,
  );
  halo.renderOrder = 3;
  const parts = [frame, flame, ring, halo];
  parts.forEach((m) => {
    m.frustumCulled = false;
    scene.add(m);
  });
  const lights = Array.from({ length: cap }, () => ({ location: new T.Vector3(), range: 0 }));
  const matrix = new T.Matrix4();
  let count = 0;
  function put(x, y, z, id, time, eye, watch = false) {
    if ((!watch && weather.blue.value === 0) || count >= cap) return;
    const lift = 0.638 + 0.08 * Math.cos(id * 17.39) + 0.019 * Math.sin(id * 0.94 + time * 5.9);
    const sway = Math.sin(id + time * 2.9) * 0.016;
    const top = y + lift;
    const fx = x + sway;
    frame.setMatrixAt(count, matrix.makeScale(1, 0.66, 1).setPosition(fx, y + lift - 0.254, z));
    flame.setMatrixAt(count, matrix.makeScale(0.042, 0.057, 0.042).setPosition(fx, top, z));
    halo.setMatrixAt(count, matrix.makeTranslation(fx, top, z));
    ring.setMatrixAt(count * 2, matrix.makeTranslation(fx, top - 0.046, z));
    ring.setMatrixAt(count * 2 + 1, matrix.makeTranslation(fx, top + 0.046, z));
    const item = lights[count++];
    item.location.set(fx, top, z);
    item.watch = watch;
    item.range = item.location.distanceToSquared(eye);
  }
  function finish(time, focus) {
    field.update(focus, lights, count, time, weather.blue.value);
    frame.count = halo.count = flame.count = count;
    ring.count = count * 2;
    for (const part of parts) {
      part.visible = count > 0;
      part.instanceMatrix.needsUpdate = true;
    }
    const list = lights.slice(0, count).sort((a, b) => a.range - b.range);
    for (const [i, bounce] of pool.entries()) {
      if (!list[i]) {
        bounce.intensity = 0;
        continue;
      }
      bounce.position.copy(list[i].location);
      bounce.intensity =
        (0.71 + 0.04 * Math.sin(time * 9 + bounce.position.z)) *
        (list[i].watch ? 0.58 + weather.blue.value : weather.blue.value);
    }
    count = 0;
  }
  return { put, finish, dispose: () => field.dispose() };
}
