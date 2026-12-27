import { localLight } from './lamplight.js';
import { reliefResolve } from './horizon.js';
import { atmospherePass, atmosphereResolve } from './atmosphere.js';
import * as T from '../vendor/three/three.module.min.js';

// All passes work on the current frame in linear light. Labels and commands
// stay in the DOM so the lens never blurs text or changes hit targets.
const vertexShader = `
varying vec2 screen;
void main() {
  screen = uv;
  gl_Position=vec4(position.xy, 0., 1.);
}`;

const spread = `
varying vec2 screen;
uniform sampler2D source;
uniform vec2 stride;
uniform float threshold;
vec3 highlight(vec2 uv) {
  vec3 c = texture2D(source, uv).rgb;
  float light = max(c.r, max(c.g,c.b));
  return min(c,vec3(4.)) * smoothstep(0.0, .60, light-threshold);
}
void main() {
  vec3 col = highlight(screen) * .227027;
  col += (highlight(screen + stride*1.3846) + highlight(screen - stride*1.3846))*.316216;
  col += (highlight(screen + stride*3.2308) + highlight(screen - stride*3.2308))*.070270;
  gl_FragColor=vec4(col,1.);
}`;

const resolve =
  atmosphereResolve +
  `
varying vec2 screen;
uniform sampler2D source,depthMap,glow;
uniform vec2 texel,planes,sun;
uniform float focalDistance,aperture,sunlight,vista,clock;
${localLight}
${reliefResolve}
float viewDepth(vec2 at) {
  float z=texture2D(depthMap,at).r;
  return (planes.x*planes.y)/(planes.y-z*(planes.y-planes.x));
}
float grain(vec2 uv) {
  return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));
}
// Paired depth taps remove the slope term on a continuous surface. The
// range term prevents distant silhouettes from casting a thick black halo.
float contact(float z,vec2 direction) {
  vec2 delta = z-vec2(viewDepth(screen+direction),viewDepth(screen-direction));
  float radius=clamp(z*.052,.065,2.);
  vec2 s=delta/radius;
  vec2 weight=1.-smoothstep(vec2(.65),vec2(1.65),abs(s));
  return clamp(dot(weight,clamp(s*3.7,-1.,1.))-.052,0.,1.);
}
vec3 film(vec3 v) {
  // Soft shoulder preserves the warm color of sunset through the highlights.
  v=max(v,vec3(0.));
  vec3 negative=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);
  float y=dot(negative,vec3(.2126,.7152,.0722));
  vec3 c=mix(vec3(y),negative,.79);
  c+=vec3(.003,.008,.012)*(1.-smoothstep(.0,.43,y));
  c*=mix(vec3(.8,.982,1.09),vec3(1.04,.993,.93),smoothstep(.0,.5,y));
  return c;
}
void main(){
  vec2 uv=screen;
  vec3 base=texture2D(source,uv).rgb;
  float z=viewDepth(uv);
  float scatter=0.;
  #ifndef SMALL
  if(vista<1. && z<280.){
    float turn=grain(gl_FragCoord.xy)*6.28318;
    vec2 dir=vec2(cos(turn),sin(turn));
    float ao=0.;
    for(int i=0;i<8;i++){
      float r=1.45+float(i)*1.16;
      ao+=contact(z,dir*texel*r);
      dir=mat2(.36236,.93204,-.93204,.36236)*dir;
    }
    base*=1.-min(.49,ao*.105)*(1.-vista);
  }
  // A circle of confusion in physical pixels from thin-lens defocus.
  float coc=clamp(abs(1.-focalDistance/max(.05,z))-.11,0.,1.)*aperture;
  if(coc>.4){
    vec2 dir=vec2(1.,0.);
    vec3 c=base;
    float sum=1.;
    for(int i=0;i<14;i++){
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      vec2 sampleUV=uv+dir*texel*coc*sqrt((float(i)+.45)/14.);
      float tapZ=viewDepth(sampleUV);
      float weight=smoothstep(.66,.91,tapZ/z);
      c+=texture2D(source,sampleUV).rgb*weight;
      sum+=weight;
    }
    base=c/sum;
  }
  if(sunlight>.001){
    vec2 ray=sun-uv;
    float seed=grain(gl_FragCoord.yx);
    for(int i=0;i<18;i++){
      vec2 p=uv+ray*(float(i)+seed)*.043;
      float openSky=smoothstep(140.,650.,viewDepth(p));
      scatter+=openSky*(1.-float(i)/22.);
    }
    scatter*=sunlight*.010*exp(-3.*length(ray*vec2(texel.y/texel.x,1.)));
  }
  #endif
  vec3 bloom=texture2D(glow,uv).rgb;
  base=reliefLight(base,uv,z,vista);
  base=mist(base,uv,z);
  vec3 color=base+vec3(1.,.69,.37)*scatter+bloom*(.13-.06*vista);
  vec2 edge=uv*2.-1.;
  float vignette=1.-.26*smoothstep(.26,1.85,dot(edge,edge))*(1.-vista);
  color=film(color*mix(1.12,.97,vista)*vignette);
  color+=.009*(grain(gl_FragCoord.xy+mod(floor(clock*12.),31.))-.5)*sqrt(max(color,vec3(0.)));
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

export function cinemaLens(renderer, low) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const frame = new T.WebGLRenderTarget(1, 1, {
    type,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: low ? 0 : Math.min(4, renderer.capabilities.maxSamples),
  });
  const blurA = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type });
  const blurB = blurA.clone();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  const blur = new T.ShaderMaterial({
    uniforms: {
      source: { value: null },
      stride: { value: new T.Vector2() },
      threshold: { value: 0 },
    },
    vertexShader,
    fragmentShader: spread,
    depthWrite: false,
    depthTest: false,
  });
  const uniforms = {
    source: { value: frame.texture },
    landscapeEye: { value: new T.Matrix4() },
    landscapeFrustum: { value: new T.Vector2() },
    handLights: { value: null },
    handLightWeight: { value: 0 },
    handLightCenter: { value: new T.Vector2() },
    useLandscape: { value: 0 },
    mountains: { value: null },
    cloudCover: { value: null },
    elapsed: { value: 0 },
    atmosphere: { value: null },
    hasAir: { value: 0 },
    airStep: { value: new T.Vector2() },
    wetSky: { value: 0 },
    nightSky: { value: 0 },
    depthMap: { value: frame.depthTexture },
    glow: { value: blurB.texture },
    texel: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    sun: { value: new T.Vector2() },
    focalDistance: { value: 0 },
    aperture: { value: 0 },
    sunlight: { value: 0 },
    vista: { value: 0 },
    clock: { value: 0 },
  };
  const mist = low ? null : atmospherePass(vertexShader, type, frame.depthTexture, uniforms);
  const composite = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: resolve,
    defines: low ? { SMALL: 1 } : {},
    depthWrite: false,
    depthTest: false,
  });
  const size = new T.Vector2(),
    sun = new T.Vector3();
  function pass(input, out, dx, dy, threshold) {
    blur.uniforms.source.value = input.texture;
    blur.uniforms.stride.value.set(dx / out.width, dy / out.height);
    blur.uniforms.threshold.value = threshold;
    quad.material = blur;
    renderer.setRenderTarget(out);
    renderer.render(quad, camera);
  }
  function draw(
    scene,
    view,
    distance,
    aperture,
    focal,
    time,
    blue = 0,
    rain = 0,
    light = null,
    environment = null,
  ) {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    const ratio = low ? 6 : 4;
    for (const rt of [blurA, blurB])
      rt.setSize(Math.max(1, Math.ceil(size.x / ratio)), Math.max(1, Math.ceil(size.y / ratio)));
    renderer.setRenderTarget(frame);
    renderer.render(scene, view);
    uniforms.planes.value.set(view.near, view.far);
    uniforms.useLandscape.value = environment?.terrainShade ? 1 : 0;
    if (environment?.terrainShade) {
      uniforms.landscapeEye.value.copy(view.matrixWorld);
      uniforms.landscapeFrustum.value.set(
        1 / view.projectionMatrix.elements[0],
        1 / view.projectionMatrix.elements[5],
      );
      uniforms.mountains.value = environment.terrainShade.value;
      uniforms.cloudCover.value = environment.air.value;
      uniforms.elapsed.value = environment.breeze.value;
    }
    const lamps = environment?.handLights;
    uniforms.handLightWeight.value = lamps?.active ? 1 : 0;
    if (lamps?.active) {
      uniforms.handLights.value = lamps.data;
      uniforms.handLightCenter.value.copy(lamps.center);
    }
    uniforms.wetSky.value = rain;
    uniforms.nightSky.value = blue;
    if (mist?.update(view, size, light, environment, distance)) {
      quad.material = mist.material;
      renderer.setRenderTarget(mist.target);
      renderer.render(quad, camera);
    }
    pass(frame, blurA, 1, 0, 0.56);
    pass(blurA, blurB, 0, 1, -0.61);
    if (!low) {
      pass(blurB, blurA, 2.1, 0, -0.61);
      pass(blurA, blurB, 0, 1.4, -0.61);
    }
    sun.set(0.062, 0.231, -1).normalize().multiplyScalar(1500).add(view.position).project(view);
    uniforms.sun.value.set(0.5 + sun.x * 0.5, 0.5 + sun.y * 0.5);
    uniforms.sunlight.value =
      sun.z > 1 ? 0 : 1 - T.MathUtils.smoothstep(Math.max(Math.abs(sun.x), Math.abs(sun.y)), 0.75, 1.3);
    uniforms.sunlight.value *= 1 - Math.max(blue * 0.87, rain * 0.94);
    uniforms.planes.value.set(view.near, view.far);
    uniforms.texel.value.set(1 / size.x, 1 / size.y);
    uniforms.vista.value = T.MathUtils.smoothstep(distance, 90, 320);
    uniforms.aperture.value = (aperture * size.y) / 900;
    uniforms.focalDistance.value = focal;
    uniforms.clock.value = time;
    quad.material = composite;
    renderer.setRenderTarget(null);
    renderer.render(quad, camera);
  }
  return {
    draw,
    dispose() {
      mist?.dispose();
      frame.dispose();
      blurA.dispose();
      blurB.dispose();
      quad.geometry.dispose();
      blur.dispose();
      composite.dispose();
    },
  };
}
