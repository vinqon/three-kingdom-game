import * as T from '../vendor/three/three.module.min.js';

// Integrate only the air between the observer and the first visible
// surface. Shadow coordinates are from this frame's directional light.
// Work at reduced resolution; the final pass rejects samples behind edges.
export const atmosphereFragment = `
#include <packing>
varying vec2 screen;
uniform sampler2D depthMap,castMap,weatherField;
uniform vec2 planes,frustum;
uniform mat4 worldFromEye,shadowFromWorld;
uniform vec3 sunlight;
uniform float wind,wet,blue;
float noise(vec2 uv) {return texture2D(weatherField,(uv+.5)/256.).r;}
void main(){
  float raw=texture2D(depthMap,screen).x;
  float linear=planes.x*planes.y/(planes.y-raw*(planes.y-planes.x));
  vec3 ray=mat3(worldFromEye)*vec3((screen*2.-1.)*frustum,-1.);
  vec3 eye=worldFromEye[3].xyz;
  float range=min(linear,86.);
  float stepSize=range/24.;
  vec3 stride=ray*stepSize;
  float variation=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 p=eye+stride*(.16+.68*variation);
  vec3 projected=(shadowFromWorld*vec4(p,1.)).xyz;
  vec3 slope=mat3(shadowFromWorld)*stride;
  float glow=.0,thickness=.0;
  for(int i=0;i<24;i++){
    float depth=unpackRGBAToDepth(texture2D(castMap,projected.xy));
    float fade=1.-smoothstep(.384,.494,max(abs(projected.x-.5),abs(projected.y-.5)));
    float direct=mix(.46,step(projected.z-.00019,depth),fade);
    float alt=exp2(-.217*max(.0,p.y-.36));
    vec2 uv=p.xz*vec2(.148,.212)+vec2(wind*.048,p.y*.21);
    float bank=noise(uv)*.67+.33*noise(uv*2.28+.37);
    float mass=(.074+alt*(.34+.77*bank))*mix(1.,1.68,wet);
    thickness+=mass;
    glow+=mass*direct;
    p+=stride;projected+=slope;
  }
  float facing=max(.0,dot(normalize(ray),sunlight));
  float phase=.42+.96*pow(facing,5.)+1.84*pow(facing,32.);
  float integral=length(stride)*.0036;
  float light=glow*integral*mix(phase,.57,wet);
  float optical=1.-exp(-thickness*integral);
  gl_FragColor=vec4(light,optical,range/86.,1.);
}`;

export const atmosphereResolve = `
uniform sampler2D atmosphere;
uniform vec2 airStep;
uniform float hasAir,wetSky,nightSky;
vec2 airAt(vec2 uv,float z) {
  vec2 light=vec2(0.);
  float weights=.0;
  for(int i=0;i<5;i++){
    float a=float(i)*1.57079633+.52;
    vec2 q=uv+vec2(cos(a),sin(a))*airStep*(i==4?.0:.79);
    vec3 sampleAir=texture2D(atmosphere,q).rgb;
    float diff=abs(sampleAir.z*86.-min(z,86.));
    float weight=1.-smoothstep(.43+z*.04,1.5+z*.167,diff);
    light+=sampleAir.xy*weight;
    weights+=weight;
  }
  return light/max(1.,weights);
}
vec3 mist(vec3 base,vec2 uv,float z) {
  if(hasAir<.001)return base;
  vec2 veil=airAt(uv,z);
  vec3 shade=mix(vec3(.042,.063,.079),vec3(.012,.029,.051),nightSky);
  vec3 key=mix(vec3(.77,.415,.14),vec3(.059,.119,.218),nightSky);
  key=mix(key,vec3(.266,.354,.443),wetSky);
  float scale=.38+.42*(1.-wetSky);
  float skyFade=1.-.7*smoothstep(82.,480.,z);
  float effect=hasAir*skyFade;
  return mix(base,shade,veil.y*effect*.65)+key*veil.x*effect*scale;
}`;

export function atmospherePass(vertexShader, type, depthTexture, shared) {
  const target = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  const uniforms = {
    depthMap: { value: depthTexture },
    castMap: { value: null },
    weatherField: { value: null },
    planes: shared.planes,
    frustum: { value: new T.Vector2() },
    worldFromEye: { value: null },
    shadowFromWorld: { value: null },
    sunlight: { value: null },
    wind: { value: 0 },
    wet: shared.wetSky,
    blue: shared.nightSky,
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: atmosphereFragment,
    depthTest: false,
    depthWrite: false,
  });
  shared.atmosphere.value = target.texture;
  return {
    update(view, size, light, environment, distance) {
      shared.hasAir.value = 0;
      if (!light?.castShadow || !light.shadow.map || !environment || distance > 128) return false;
      const ratio = 3;
      target.setSize(Math.ceil(size.x / ratio), Math.ceil(size.y / ratio));
      shared.hasAir.value = 1 - T.MathUtils.smoothstep(distance, 78, 128);
      shared.airStep.value.set(1 / target.width, 1 / target.height);
      uniforms.frustum.value.set(
        1 / view.projectionMatrix.elements[0],
        1 / view.projectionMatrix.elements[5],
      );
      uniforms.worldFromEye.value = view.matrixWorld;
      uniforms.shadowFromWorld.value = light.shadow.matrix;
      uniforms.castMap.value = light.shadow.map.texture;
      uniforms.weatherField.value = environment.air.value;
      uniforms.wind.value = environment.breeze.value;
      uniforms.sunlight.value = environment.lightVector.value;
      return true;
    },
    material,
    target,
    dispose() {
      target.dispose();
      material.dispose();
    },
  };
}
