import * as T from '../vendor/three/three.module.min.js';

// Bake four periodic octaves once. A truly three-dimensional density field
// lets a cloud have a lit rim, a shaded belly and a drifting internal shape.
// There are no camera-facing cloud sheets or timers outside the game clock.
let table;
export function cloudVolume() {
  const size = 64;
  if (!table) {
    let state = 19531;
    const values = new Float32Array(size ** 3);
    const ease = (x) => x * x * (3 - 2 * x);
    const blend = (a, b, k) => a + (b - a) * k;
    for (const [cells, amp] of [
      [4, 0.496],
      [8, 0.288],
      [16, 0.142],
      [32, 0.074],
    ]) {
      const noise = Float32Array.from(
        { length: cells ** 3 },
        () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296,
      );
      const m = cells - 1;
      for (let z = 0; z < size; z++) {
        const c = (z * cells) / size,
          k = Math.floor(c),
          w = ease(c - k),
          p = k * cells * cells,
          q = ((k + 1) & m) * cells * cells;
        for (let y = 0; y < size; y++) {
          const b = (y * cells) / size,
            j = Math.floor(b),
            v = ease(b - j),
            near = j * cells,
            far = ((j + 1) & m) * cells;
          for (let x = 0; x < size; x++) {
            const a = (x * cells) / size,
              i = Math.floor(a),
              u = ease(a - i),
              r = (i + 1) & m;
            const f0 = blend(noise[p + near + i], noise[p + near + r], u);
            const f1 = blend(noise[p + far + i], noise[p + far + r], u);
            const f2 = blend(noise[q + near + i], noise[q + near + r], u);
            const f3 = blend(noise[q + far + i], noise[q + far + r], u);
            values[(z * size + y) * size + x] += amp * blend(blend(f0, f1, v), blend(f2, f3, v), w);
          }
        }
      }
    }
    table = Uint8Array.from(values, (v) => Math.round(255 * v));
  }
  const t = new T.Data3DTexture(table, size, size, size);
  t.format = T.RedFormat;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export const cloudLight = `
#ifndef LIGHT_SKY
uniform highp sampler3D vapour;
vec3 cloudbank(vec3 clear,vec3 dir,vec3 key,float sun,float h,float v) {
  if(dir.y<.001)return clear;
  // Approximate curvature of a high deck. A shallow line of sight crosses
  // more cloud than a vertical one. Scale and wind are in sky coordinates.
  float slope=sqrt(h*h+.051);
  vec3 wind=vec3(-breeze*.00069,.014,breeze*.00051);
  vec3 start=vec3(.321,.164,.157)+wind;
  vec3 stride=vec3(dir.x/slope,1.,dir.z/slope);
  vec3 base=start+stride*.317;
  vec3 stepCloud=stride*.013;
  float light=pow(sun,6.);
  vec3 glow=vec3(1.,.469,.155);
  vec3 dark=mix(vec3(.043,.068,.122),vec3(.033,.070,.112),rain);
  vec3 soft=mix(vec3(.338,.366,.422),vec3(.177,.24,.315),rain);
  float trans=1.;
  vec3 sum=vec3(0.);
  float cover=.542-.094*rain-.063*(v-.5);
  for(int k=0;k<10;k++){
    float level=(float(k)+.5)*.1;
    vec3 pos=base+(float(k)+.5)*stepCloud;
    float wash=texture(vapour,pos).r;
    float small=texture(vapour,pos*4.29+vec3(.0,.044,.01)+wind*.67).r;
    float border=abs(level-.5)*2.;
    float mass=wash+.33*(small-.47)-.112*border*border;
    float density=smoothstep(cover-.083,cover+.13,mass);
    float shade=texture(vapour,pos+key*.069).r;
    float open=clamp(.52+(mass-shade)*3.5+.28*level-.65*density,.0,1.);
    vec3 colour=mix(dark,soft,open);
    float silver=pow(max(.0,open),2.)*(.58+1.21*pow(sun,17.));
    colour+=glow*light*(.103+silver+level*.148)*(1.-.93*rain);
    colour*=mix(vec3(1.),vec3(.075,.119,.254),blue*(1.-rain));
    float opacity=1.-exp(-density*.273/slope);
    sum+=trans*colour*opacity;
    trans*=1.-opacity;
  }
  float weight=smoothstep(.003,.119,h)*(.71-.25*blue+.21*rain);
  // Forward scattering stays visible even behind a thin cloud.
  sum+=glow*pow(sun,66.)*(1.-trans)*.37*(1.-max(blue,rain));
  return mix(clear,sum+clear*trans,weight);
}
#endif
vec3 lunarDisc(vec3 ray,vec3 key,float sun) {
  vec3 right=normalize(vec3(-key.z,.0,key.x));
  vec2 at=vec2(dot(ray,right),dot(ray,cross(right,key)))*43.6;
  float radial=length(at);
  float disc=(1.-smoothstep(.956,1.021,radial))*step(.99,sun);
  vec2 site=at*4.3+vec2(17.7,4.81);
  float craters=turbulence(site*1.57)+.22*turbulence(site*7.51);
  float sea=smoothstep(.5,.69,craters);
  float face=.93-.47*sea+.11*craters;
  float edge=1.-.34*smoothstep(.71,1.,radial);
  vec3 halo=vec3(.114,.147,.212)*pow(sun,823.);
  return halo+vec3(.9,1.08,1.39)*disc*face*edge;
}
`;
