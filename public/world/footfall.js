import { WALK_CLOCK } from './cadence.js';
import { stanceStart, strideCycle, strideRate, soleHeight } from './gait.js';
import * as T from '../vendor/three/three.module.min.js';

// An instanced group of small airborne motes per planted boot. No wall
// clock, so rain, dirt and the foot that raised them freeze together.
export function footfall(scene, low, weather) {
  const cap = low ? 232 : 740;
  const seed = new T.PlaneGeometry(1, 1);
  const geometry = new T.InstancedBufferGeometry();
  const count = low ? 5 : 9;
  const pos = [],
    uv = [],
    index = [];
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < 4; i++) {
      pos.push(seed.attributes.position.getX(i), seed.attributes.position.getY(i), j);
      uv.push(seed.attributes.uv.getX(i), seed.attributes.uv.getY(i));
    }
    for (const idx of seed.index.array) index.push(idx + 4 * j);
  }
  seed.dispose();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const origin = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
  const impact = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('stepOrigin', origin);
  geometry.setAttribute('stepForce', impact);
  const material = new T.ShaderMaterial({
    uniforms: { wet: weather.rain, night: weather.blue },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 stepOrigin,stepForce;
      uniform float wet;
      varying float alpha;
      varying vec2 st;
      varying float speck;
      float rnd(float n){return fract(sin(n)*43758.523);}
      void main(){
        float n=position.z+stepForce.z;
        float elapsed=stepOrigin.w;
        float u=clamp((elapsed-rnd(n)*.062)/(.24+.16*rnd(n+13.)),.0,1.);
        float angle=rnd(n+4.7)*6.28318;
        float lateral=(.025+.113*rnd(n+1.71))*u;
        float airborne=4.*u*(1.-u)*stepForce.w;
        vec3 p=stepOrigin.xyz;
        p.xz+=vec2(cos(angle),sin(angle))*lateral-.063*stepForce.xy*u;
        p.y+=.003+airborne*(.017+.065*rnd(n+47.));
        speck=step(.5,position.z);
        float size=mix((.124+.173*u)*(1.-.56*wet),(.0037+.0067*rnd(n+19.))*(1.-.69*u),speck);
        vec4 v=viewMatrix*vec4(p,1.);
        v.xy+=position.xy*size*vec2(1.,mix(.46,1.+wet*1.62,speck));
        st=uv*2.-1.;
        alpha=(1.-smoothstep(.25,.99,u))*smoothstep(.0,.075,u)*mix(.149-.081*wet,.77,speck)*stepForce.w;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform float wet,night;
      varying float alpha,speck;
      varying vec2 st;
      void main(){
        vec3 tint=mix(vec3(.49,.326,.174),vec3(.62,.76,.89),wet);
        tint*=1.-night*.57;
        float edge=1.-smoothstep(.0,1.,length(st));
        gl_FragColor=vec4(tint,alpha*mix(edge*edge,edge,speck));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  let used = 0;
  return {
    add(x, y, z, angle, id, clock, gait, fight, acting, curves) {
      if (used === cap || (gait < 0.2 && fight < 0.25)) return;
      // Use the phases shared with gaitAt. The support leg switches
      // twice per cycle, and the faster cadence uses the integrated clock.
      const step = 2 * (strideCycle(clock, id) - stanceStart);
      const u = step - Math.floor(step);
      const foot = Math.floor(step) % 2 === 0 ? 0 : 4;
      const side = foot === 0 ? 1 : -1;
      const dx = Math.sin(angle),
        dz = Math.cos(angle);
      const ahead = -0.00273 * (41 * Math.sin(curves[foot]) + 38 * Math.sin(curves[foot] + curves[foot + 1]));
      const lift =
        87 +
        curves[11] -
        41 * Math.cos(curves[foot]) -
        38 * Math.cos(curves[foot] + curves[foot + 1]) -
        8 * Math.cos(curves[foot + 2]);
      const age = u / (2 * strideRate(id) * WALK_CLOCK);
      if (lift > 5 || age > 0.4) return;
      const power = Math.min(
        1,
        0.28 + 0.51 * gait + 0.48 * (acting?.advance ?? 0) + 0.36 * (acting?.recoil ?? 0),
      );
      origin.setXYZW(used, x + dz * 0.031 * side + dx * ahead, y, z - dx * 0.031 * side + dz * ahead, age);
      impact.setXYZW(used++, dx, dz, id % 173, power);
    },
    finish() {
      scene.userData.steps = used;
      mesh.visible = used !== 0;
      geometry.instanceCount = used;
      if (used) origin.needsUpdate = impact.needsUpdate = true;
      used = 0;
    },
  };
}

// Two contact patches inside the body shadow. They stay on the actual
// roadway and soften independently as the toe of each boot lifts.
export function contactPatches(scene, low) {
  const capacity = low ? 540 : 2000;
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    color: 0x261c16,
    transparent: true,
    depthWrite: false,
    opacity: 0.64,
  });
  const weight = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('strength', weight);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 tex; varying float veil;attribute float strength;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\ntex=uv;veil=strength;');
    shader.fragmentShader =
      'varying vec2 tex; varying float veil;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 r=tex-.5;
      r.y=sign(r.y)*max(.0,abs(r.y)-.083);
      diffuseColor.a*=veil*(1.-smoothstep(.037,.432,length(r)));
    `,
      );
  };
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const matrix = new T.Matrix4();
  let used = 0;
  return {
    add(x, y, z, heading, id, pose, range2) {
      if (used >= capacity - 1) return;
      const sin = Math.sin(heading),
        cos = Math.cos(heading);
      const half = 0.0273 * (0.87 + 0.22 * ((id * 0.765) % 1));
      const fade = 1 - T.MathUtils.smoothstep(range2, low ? 65 : 207, low ? 155 : 457);
      if (fade === 0) return;
      for (let k = 0; k <= 4; k += 4) {
        const foot = pose[k + 2];
        const height = Math.max(0, soleHeight(pose[k], pose[k + 1], foot) + pose[11]);
        const lift = 1 - T.MathUtils.smoothstep(height, 0, 8);
        const side = k === 0 ? half : -half;
        const ahead =
          0.00273 * (5.1 * Math.cos(foot) - 41 * Math.sin(pose[k]) - 38 * Math.sin(pose[k] + pose[k + 1]));
        const width = 0.084 + 0.004 * height,
          length = 0.124 + 0.003 * height;
        matrix.set(
          cos * width,
          0,
          sin * length,
          x + side * cos + ahead * sin,
          0,
          1,
          0,
          y + 0.0018,
          -sin * width,
          0,
          cos * length,
          z - side * sin + ahead * cos,
          0,
          0,
          0,
          1,
        );
        mesh.setMatrixAt(used, matrix);
        weight.setX(used++, lift * fade);
      }
    },
    finish() {
      mesh.visible = used > 0;
      mesh.count = used;
      if (used) mesh.instanceMatrix.needsUpdate = weight.needsUpdate = true;
      used = 0;
    },
  };
}
