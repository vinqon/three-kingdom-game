import { outerLots, rearCourt } from './neighbours.js';
import * as T from '../vendor/three/three.module.min.js';

// Chunk identity, roots and tint are determined by the world, not camera
// order. Only the calls near the lens need to upload individual blades.
export const patchSide = 6;
function randKey(i, j) {
  let s = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801) ^ 86207;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function scatterPatch(i, j, low, ground, occupied, noise) {
  const rnd = randKey(i, j),
    grass = [],
    rocks = [],
    rushes = [];
  const steps = low ? 16 : 28;
  for (let y = 0; y < steps; y++)
    for (let x = 0; x < steps; x++) {
      const a = (i + (x + rnd()) / steps) * patchSide,
        b = (j + (y + rnd()) / steps) * patchSide;
      const lane = occupied(a, b);
      if (lane > 0.98) continue;
      const level = ground(a, b);
      if (level < -0.13 || level > 17) continue;
      const tuft = noise(a * 0.32, b * 0.32),
        fine = noise(a * 1.21, b * 1.21);
      const humid = noise(a * 0.067, b * 0.067),
        hue = humid * 0.41 + tuft * 0.33 + fine * 0.26;
      const density = 0.1 + 1.21 * (tuft * 0.57 + fine * 0.43 - 0.19);
      const power = rnd(),
        yaw = rnd() * 6.28319;
      const stain = rnd(),
        sparse = noise(a * 0.47 + 24, b * 0.57);
      if (stain < 0.061 && sparse > 0.45 && lane < 0.64) {
        const size = 0.012 + (0.043 + 0.084 * sparse) * rnd() ** 2;
        rocks.push(a, level - size * 0.18, b, size, yaw, hue);
      }
      if (power > density * (1 - lane * 0.71)) continue;
      const size = (0.075 + (0.037 + 0.143 * rnd()) * tuft + 0.072 * fine * fine) * (1 - lane * 0.53);
      grass.push(a, level - 0.005, b, size, yaw, hue * 0.86 + rnd() * 0.14);
      if (fine > 0.53 && tuft > 0.555 && stain > 0.57 && lane < 0.44)
        rushes.push(a, level - 0.005, b, size * (0.92 + 0.65 * rnd()), yaw + 0.7, hue * 0.81 + rnd() * 0.19);
    }
  return { grass, rocks, rushes };
}

export function bladeBundle(low, stems = false) {
  const rnd = randKey(315, stems ? 9 : 20);
  const p = [],
    normals = [],
    color = [],
    indices = [];
  const count = stems ? 3 : low ? 4 : 7;
  for (let j = 0; j < count; j++) {
    const theta = 6.283 * (j * 0.381966 + rnd() * 0.086),
      u = Math.sin(theta),
      v = Math.cos(theta);
    const reach = (stems ? 0.18 : 0.37) + rnd() * (stems ? 0.16 : 0.55);
    const radius = rnd() * 0.47,
      x = radius * u,
      z = radius * v;
    const height = (stems ? 0.85 : 0.37) + rnd() * (stems ? 0.51 : 0.71);
    const width = (stems ? 0.012 : 0.022) + rnd() * (stems ? 0.009 : 0.036);
    const n = p.length / 3;
    const rows = stems ? 5 : 3;
    for (let k = 0; k < rows; k++) {
      const t = stems ? [0, 0.48, 0.78, 0.876, 1][k] : [0, 0.52, 1][k];
      const w = stems ? [width, width * 0.43, width * 0.34, 0.037, 0.004][k] : width * (1 - t * 0.954);
      const r = t * t * reach;
      const shade = stems && k > 2 ? 1.75 : 0.32 + t * 0.75;
      for (const sign of [-1, 1]) {
        p.push(x + r * u + sign * w * v, height * t, z + r * v - sign * w * u);
        color.push(shade * (stems ? 1.53 : 1), shade * (stems ? 1.24 : 1), shade * (stems ? 1.68 : 0.91));
        normals.push(0.3 * u + t * 0.12, 0.87, 0.3 * v);
      }
      if (k) {
        const idx = n + 2 * k;
        indices.push(idx - 2, idx - 1, idx, idx, idx - 1, idx + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(indices);
  return g;
}

// Separate from the strategy-route mask. A soft 4.1-unit corridor lets
// weeds break the hard border of the road while leaving the centre open.
export function plantMask(cities, edges, plans, intro) {
  const map = document.createElement('canvas');
  const scale = 2;
  map.width = 1240 * scale;
  map.height = 900 * scale;
  const c = map.getContext('2d', { willReadFrequently: true });
  c.scale(scale, scale);
  c.translate(120, 94);
  c.lineWidth = 4.06;
  c.lineCap = 'round';
  for (const [a, b] of edges) {
    c.beginPath();
    c.moveTo(a.position.x, a.position.y);
    c.lineTo(b.position.x, b.position.y);
    c.stroke();
  }
  for (const city of cities) {
    const [w, d, , , , angle] = plans[city.id];
    c.save();
    c.translate(city.position.x, city.position.y);
    c.rotate(-angle);
    c.fillRect(-w - 0.64, -d - 0.64, 2 * w + 1.28, 2 * d + 1.28);
    for (const { x, z, a, b } of outerLots(city.id, plans[city.id])) {
      c.fillRect(x - a * 0.5 - 0.26, z - b * 0.5 - 0.26, a + 0.52, b + 0.52);
    }
    const [cx, cz] = rearCourt(city.id, plans[city.id]);
    c.fillRect(cx - 3.16, cz - 3.04, 6.32, 6.08);
    if (intro && city.id === 'xiangyang') c.fillRect(-9.19, 17.95, 18.38, 25.31);
    c.restore();
  }
  const img = c.getImageData(0, 0, map.width, map.height).data;
  const alpha = new Uint8Array(map.width * map.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = img[4 * i + 3];
  const width = map.width,
    height = map.height;
  return (x, z) => {
    const px = Math.floor((x + 120) * scale),
      py = Math.floor((z + 94) * scale);
    return px < 0 || py < 0 || px >= width || py >= height ? 1 : alpha[px + py * width] / 255;
  };
}

export function meadow(scene, low, uniforms, ground, occupied, noise, farmland) {
  const terrainFocus = { value: new T.Vector3() },
    fade = { value: 1 };
  const radius = low ? 13 : 21;
  const cache = new Map();
  const count = low ? 8300 : 34700;
  const matrix = new T.Matrix4(),
    tint = new T.Color();
  const dry = new T.Color(0xbca14c),
    green = new T.Color(0x4d682d);
  function material(plant) {
    const mat = new T.MeshLambertMaterial({ side: plant ? T.DoubleSide : T.FrontSide, vertexColors: plant });
    mat.onBeforeCompile = (s) => {
      s.uniforms.center = terrainFocus;
      s.uniforms.falloff = fade;
      s.uniforms.fields = { value: farmland };
      s.uniforms.clock = uniforms.breeze;
      s.uniforms.wet = uniforms.rain;
      s.uniforms.range = { value: radius };
      s.vertexShader =
        'uniform sampler2D fields;uniform vec3 center;uniform float clock,range,falloff,wet;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec2 root=instanceMatrix[3].xz;
        float d=length(center.xz-root);
        float weight=falloff*(1.-smoothstep(range*.64,range,d));
        ${
          plant
            ? `
          vec4 row=texture2D(fields,(root+vec2(100.,90.))/vec2(1200.,900.));
          if(row.a>.55){
            vec2 axis=normalize(row.gb-.498+vec2(.0001));
            float ridge=smoothstep(.04,.26,abs(fract(dot(root,axis)*4.15)-.5));
            transformed.y*=.73+.95*ridge;
            vColor.rgb*=mix(vec3(.83,1.,.81),vec3(1.68,1.26,.75),row.r);
          }
          float gust=sin(clock*1.94+dot(root,vec2(.87,.52)))+.43*sin(clock*4.13-root.x*1.71+1.53*root.y);
          float flicker=sin(clock*3.4+dot(root,vec2(19.1,-7.2)));
          float bend=(.093+.081*wet)*gust+.024*flicker;
          transformed.xz+=vec2(.105+bend,.054-.51*bend)*position.y*position.y;
          transformed.y*=1.-.12*wet-.12*abs(bend);`
            : ''
        }
        transformed*=weight;
      `,
        );
      if (plant)
        s.fragmentShader =
          'uniform float wet;\n' +
          s.fragmentShader
            .replace(
              '#include <color_fragment>',
              `
       #include <color_fragment>
       diffuseColor.rgb*=.91-.25*wet;`,
            )
            .replace(
              '#include <opaque_fragment>',
              `
       outgoingLight+=diffuseColor.rgb*.088;
       #include <opaque_fragment>`,
            );
    };
    mat.customProgramCacheKey = () => (plant ? 'meadow-grass' : 'meadow-stone');
    return mat;
  }
  const grassMat = material(true);
  const layers = [
    ['grass', new T.InstancedMesh(bladeBundle(low), grassMat, count)],
    ['rushes', new T.InstancedMesh(bladeBundle(low, true), grassMat, Math.ceil(count * 0.27))],
    ['rocks', new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material(false), Math.ceil(count * 0.16))],
  ];
  for (const [, mesh] of layers) {
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  let lastX = -999,
    lastZ = -999;
  return (focus, dist) => {
    fade.value = 1 - T.MathUtils.smoothstep(dist, 24, 58);
    terrainFocus.value.copy(focus);
    if (!fade.value) {
      for (const [, mesh] of layers) mesh.visible = false;
      scene.userData.groundClumps = 0;
      return;
    }
    const x = Math.floor(focus.x / patchSide),
      z = Math.floor(focus.z / patchSide);
    if (x !== lastX || z !== lastZ) {
      lastX = x;
      lastZ = z;
      const span = Math.ceil(radius / patchSide),
        want = new Set(),
        patches = [];
      for (let i = x - span; i <= x + span; i++)
        for (let j = z - span; j <= z + span; j++) {
          const dx = Math.max(0, Math.abs(i - x) - 1),
            dz = Math.max(0, Math.abs(j - z) - 1);
          if (Math.hypot(dx, dz) * patchSide > radius) continue;
          const key = i * 8192 + j;
          if (!cache.has(key)) cache.set(key, scatterPatch(i, j, low, ground, occupied, noise));
          want.add(key);
          patches.push({ p: cache.get(key), r: (i - x) ** 2 + (j - z) ** 2 });
        }
      for (const key of cache.keys()) if (!want.has(key)) cache.delete(key);
      patches.sort((a, b) => a.r - b.r);
      for (const [type, mesh] of layers) {
        let used = 0;
        for (const { p } of patches) {
          const data = p[type];
          for (let k = 0; k < data.length && used < mesh.instanceMatrix.count; k += 6) {
            const size = data[k + 3],
              value = data[k + 5];
            const c = Math.cos(data[k + 4]),
              s = Math.sin(data[k + 4]);
            const rock = type === 'rocks';
            matrix.set(
              c * size,
              0,
              s * size,
              data[k],
              0,
              size * (rock ? 0.46 : 1),
              0,
              data[k + 1],
              -s * size,
              0,
              c * size,
              data[k + 2],
              0,
              0,
              0,
              1,
            );
            mesh.setMatrixAt(used, matrix);
            if (rock) tint.setRGB(0.089 + 0.168 * value, 0.071 + 0.137 * value, 0.046 + 0.104 * value);
            else
              tint
                .copy(green)
                .lerp(dry, T.MathUtils.smoothstep(value, 0.417, 0.82))
                .multiplyScalar(0.64 + 0.35 * value);
            mesh.setColorAt(used++, tint);
          }
        }
        mesh.count = used;
        if (used) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
    }
    let countVisible = 0;
    for (const [, mesh] of layers) {
      mesh.visible = mesh.count > 0;
      countVisible += mesh.count;
    }
    scene.userData.groundClumps = countVisible;
  };
}
