import { rainRings } from './ripples.js';
import * as T from '../vendor/three/three.module.min.js';

// A reflected perspective camera with its near plane on the river. The
// oblique clipping transform follows Lengyel, as in Three.js Reflector.
export function waterways(scene, surfaces, low, weather, bed) {
  const riverLevel = -0.51;
  const reflection = new T.WebGLRenderTarget(low ? 384 : 768, low ? 240 : 448);
  const mirror = new T.PerspectiveCamera();
  const plane = new T.Plane(),
    normal = new T.Vector3(0, 1, 0);
  const destination = new T.Vector3(),
    clip = new T.Vector4(),
    corner = new T.Vector4();
  const uniforms = {
    time: { value: 0 },
    blue: weather.blue,
    rain: weather.rain,
    bedMap: { value: bed.map },
    bedSize: { value: bed.size },
    currents: weather.air,
    reflected: { value: reflection.texture },
    reflectMatrix: { value: new T.Matrix4() },
    skyMap: { value: surfaces.load('qwantani_sunset_puresky') },
    bumps: { value: surfaces.load('rocky_terrain_02_nor_gl') },
    weight: { value: 0 },
    haze: { value: 0 },
    horizon: { value: scene.fog.color },
  };
  const surface = new T.Mesh(
    new T.PlaneGeometry(8600, 8600),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec3 world;
      varying vec4 projected;
      uniform mat4 reflectMatrix;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;projected=reflectMatrix*p;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `
      varying vec3 world;
      varying vec4 projected;
      ${rainRings}
      uniform sampler2D reflected,skyMap,bumps,bedMap,currents;
      uniform vec2 bedSize;
      float eddy(vec2 p){return texture2D(currents,p/256.).x;}
      uniform float time,weight,haze,blue,rain;
      uniform vec3 horizon;
      vec2 wave(vec2 uv) {return texture2D(bumps,uv).xy*2.-1.;}
      void main(){
        vec3 view=cameraPosition-world;
        float d=length(view);
        view/=d;
        vec2 p=world.xz;
        vec2 cells=((p-vec2(500.,365.))/vec2(1500.,1200.)+.5)*(bedSize-1.);
        float depth=max(.0,2.49-4.*texture2D(bedMap,(cells+.5)/bedSize).r);
        float outerOcean=smoothstep(1005.,1210.,p.x);
        vec2 rim=abs((p-vec2(500.,365.))/vec2(750.,600.));
        float outside=smoothstep(.974,1.016,max(rim.x,rim.y));
        depth=mix(depth,2.4,max(outerOcean,outside));
        vec2 flow=p-vec2(.46,.051)*time;
        float roll=eddy(flow*vec2(.77,2.21)+.52*eddy(p*2.25));
        float riffle=eddy(flow*vec2(2.62,8.13)+vec2(roll,roll*2.));
        vec2 ripples=wave(p*vec2(.026,.092)+time*vec2(-.012,.018));
        ripples+=wave(p.yx*vec2(.224,.064)+time*vec2(.057,-.012)).yx*.56;
        ripples+=wave(p*vec2(.16,.75)+time*vec2(-.056,.10))*.19;
        ripples+=.04*vec2(sin(dot(p,vec2(.54,.28))+time),cos(dot(p,vec2(.71,-.64))-time));
        ripples+=.39*wave(flow*vec2(.41,1.41)+roll*.084);
        if(rain>.01){
          ripples+=rain*(wave(p*1.72+time*.47)*.21+impacts(p,time,d)*.59);
        }
        float farField=smoothstep(89.,420.,d);
        vec2 swell=vec2(eddy(flow*.035)-.5,eddy(flow.yx*.062)-.5);
        ripples=mix(ripples,swell*.032,farField);
        vec3 n=normalize(vec3(ripples.x*.25,1.,ripples.y*.45));
        vec3 r=reflect(-view,n);
        vec2 skyUV=vec2(atan(r.x,-r.z)/6.2831853+.603,.5+asin(max(0.,r.y))*.3183099);
        vec3 sky=pow(texture2D(skyMap,skyUV).rgb,vec3(2.2));
        sky=mix(sky,vec3(.175,.276,.399),farField*.83);
        vec2 sampleUV=.5+.5*projected.xy/max(.0001,projected.w)+ripples*clamp(.47/d,.004,.035);
        float edge=1.-smoothstep(.42,.50,max(abs(sampleUV.x-.5),abs(sampleUV.y-.5)));
        sky*=mix(vec3(1.),vec3(.064,.133,.251),blue);vec3 reflectedLight=mix(sky,texture2D(reflected,sampleUV).rgb,weight*edge);
        float fresnel=.103+.85*pow(1.-max(0.,dot(view,n)),3.25);
        float sun=max(0.,dot(r,normalize(vec3(.062,.231,-1.))));
        vec3 sheen=vec3(1.,.75,.44)*(pow(sun,540.)*3.8+pow(sun,48.)*.21);
        float shallow=exp(-depth*2.9);
        vec3 deep=mix(vec3(.009,.048,.058),vec3(.045,.113,.098),clamp(eddy(p*.34)+.19*ripples.y,.0,1.));
        vec3 silt=mix(vec3(.055,.083,.053),vec3(.221,.171,.088),roll);
        deep=mix(deep,silt,shallow);
        float shelf=eddy(p*.023+vec2(1.6,.0))*.62+eddy(p*.07)*.38;
        vec3 gulf=mix(vec3(.012,.046,.059),vec3(.034,.114,.122),shelf);
        gulf=mix(gulf,vec3(.008,.025,.046),.86*outerOcean);
        deep=mix(deep,gulf,farField*(1.-shallow*.75));
        deep=mix(deep,vec3(.009,.027,.043),outerOcean*.79);
        vec3 col=mix(deep*(1.-.8*blue),reflectedLight,fresnel)+sheen*(1.-max(blue*.82,rain*.91));
        float edgeFoam=(1.-smoothstep(.035,.42,depth))*smoothstep(.49,.76,.42*roll+.58*riffle);
        float lace=smoothstep(.72,.93,riffle*.56+.44*roll)*(1.-smoothstep(35.,110.,d));
        col+=vec3(.32,.37,.343)*(edgeFoam*.55+lace*.14)*(1.-farField*.83)*(1.-blue*.87);
        col*=mix(.938+.104*roll+.094*riffle,1.+.071*(shelf-.5),farField);
        col=mix(col,horizon,1.-exp(-d*d*haze*haze));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(500, riverLevel, 365);
  scene.add(surface);
  function refresh(renderer, camera, dist, nearWater, time, pavement) {
    const level = pavement?.position.y ?? riverLevel;
    uniforms.haze.value = scene.fog.density;
    uniforms.time.value = time;
    uniforms.weight.value = pavement
      ? 1
      : low
        ? (1 - T.MathUtils.smoothstep(dist, 12, 27)) * (1 - T.MathUtils.smoothstep(nearWater, 2, 11))
        : (1 - T.MathUtils.smoothstep(dist, 75, 160)) * (1 - T.MathUtils.smoothstep(nearWater, 39, 76));
    if (uniforms.weight.value < 0.001) return;
    mirror.position.copy(camera.position);
    mirror.position.y = 2 * level - camera.position.y;
    camera.getWorldDirection(destination).reflect(normal).add(mirror.position);
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(normal);
    mirror.lookAt(destination);
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    plane.set(normal, -level).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(...plane.normal.toArray(), plane.constant);
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(camera.projectionMatrixInverse);
    clip.multiplyScalar(2 / clip.dot(corner));
    const projection = mirror.projectionMatrix.elements;
    for (let i = 0; i < 4; i++) projection[i * 4 + 2] = clip.getComponent(i) - projection[i * 4 + 3];
    uniforms.reflectMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const target = renderer.getRenderTarget(),
      auto = renderer.shadowMap.autoUpdate;
    try {
      surface.visible = false;
      if (pavement) pavement.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(reflection);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(target);
      renderer.shadowMap.autoUpdate = auto;
      surface.visible = true;
      if (pavement) pavement.visible = true;
    }
  }
  return {
    uniforms,
    refresh,
    dispose() {
      reflection.dispose();
    },
  };
}
