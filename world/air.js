import { cloudVolume, cloudLight } from './clouds.js';
import * as T from '../vendor/three/three.module.min.js';

// A tileable density field is shared by distant clouds, chimney plumes and
// wisps caught in the light. All sampling coordinates are in world space.
export function airField() {
  let seed = 708151;
  const data = new Uint8Array(256 * 256);
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const texture = new T.DataTexture(data, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
export const turbulence = `
uniform sampler2D air;
uniform float breeze,blue,rain;
float n2(vec2 p){return texture2D(air,(p+.5)/256.).r;}
float turbulence(vec2 p) {
  mat2 rotate=mat2(1.61,1.28,-1.28,1.61);
  float v=.515*n2(p);
  p=rotate*p+2.71;v+=.27*n2(p);
  p=rotate*p+3.13;v+=.14*n2(p);
  p=rotate*p+8.47;v+=.075*n2(p);
  return v;
}`;

export function highSky(scene, uniforms, low) {
  const density = low ? null : cloudVolume();
  const sky = new T.Mesh(
    new T.SphereGeometry(3100, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...uniforms, vapour: { value: density } },
      defines: low ? { LIGHT_SKY: 1 } : {},
      vertexShader: `varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:
        turbulence +
        cloudLight +
        `
      varying vec3 dir;
      uniform sampler2D skyMap;
      uniform vec3 lightVector;
      void main(){
        vec3 d=normalize(dir);
        float h=max(.0,d.y);
        float sun=clamp(dot(d,lightVector),.0,1.);
        // A shallow curved cloud deck avoids horizon stretching.
        vec2 p=d.xz*6.3/(.36+h)+vec2(breeze*.019,2.25);
        float moisture=turbulence(p*.48);
        float v=turbulence(p+moisture*2.6+vec2(.0,breeze*.012));
        float cloud=smoothstep(.295,.756,v*.74+moisture*.26);
        float edge=turbulence(p+moisture*2.6+lightVector.xz*.51+vec2(.0,breeze*.012));
        float silver=clamp((edge-v)*4.,0.,1.);
        float u=atan(d.x,-d.z)/6.2831853+.603;
        vec3 photo=pow(texture2D(skyMap,vec2(u,.51+asin(h)*.3183)).rgb,vec3(2.2));
        vec3 zenith=mix(vec3(.32,.405,.49),vec3(.052,.14,.217),smoothstep(.0,.6,h));
        vec3 sky=mix(zenith,photo,.17);
        vec3 amber=vec3(1.,.518,.18);
        sky+=amber*(.36*pow(sun,6.)+.46*pow(sun,55.));
        vec3 vapor=mix(vec3(.091,.124,.166),vec3(.40,.43,.46),1.-cloud);
        vapor+=vec3(.85,.53,.26)*pow(sun,3.5)*(.28+silver*.72);
        vec3 col=mix(sky,vapor,cloud*.89);
        float exposure=clamp(1.23-cloud*.87,.1,1.);
        col+=exposure*(vec3(1.,.57,.25)*(.48*pow(sun,32.)+2.2*pow(sun,320.))+
          vec3(5.,3.9,2.3)*smoothstep(.99978,.99989,sun));
        vec3 horizon=mix(vec3(.36,.401,.444),vec3(.92,.59,.315),pow(sun,4.));
        col=mix(horizon,col,smoothstep(-.08,.16,d.y));
        // Thin, irregular bands crossing the last light of the day.
        float veil=turbulence(vec2(p.x*.84,p.y*2.56)+moisture*.86+vec2(.017*breeze,0.));
        float cloudBank=smoothstep(.37,.77,veil)*smoothstep(.015,.22,h);
        vec3 dusk=col*mix(vec3(1.),vec3(.95,.72,.54),pow(sun,4.));
        dusk=mix(dusk,vec3(.135,.125,.144)+vec3(.68,.29,.081)*pow(sun,9.),cloudBank*.63);
        dusk+=vec3(.94,.36,.056)*pow(sun,12.)*smoothstep(.11,.34,edge-v);
        vec3 moon=mix(vec3(.034,.080,.15),vec3(.003,.009,.029),smoothstep(.02,.63,h));
        moon+=vec3(.125,.22,.34)*pow(sun,38.)+lunarDisc(d,lightVector,sun);
        float star=smoothstep(.987,1.,n2(p*93.))*smoothstep(.11,.29,h);
        moon+=vec3(star*.7);
        moon=mix(moon,vec3(.009,.025,.043),cloud*.80);
        vec3 slate=mix(vec3(.13,.212,.255),vec3(.024,.048,.085),cloud);
        slate+=vec3(.19,.25,.29)*pow(sun,13.);
        slate=mix(vec3(.148,.187,.225),slate,smoothstep(.02,.39,h));
        col=mix(mix(dusk,moon,blue),slate,rain*.947);
        #ifndef LIGHT_SKY
        col=cloudbank(col,d,lightVector,sun,h,v);
        #endif
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  // Let opaque scenery reject hidden sky fragments before integration.
  sky.renderOrder = 950;
  sky.material.addEventListener('dispose', () => density?.dispose());
  scene.add(sky);
  return sky;
}

export function valleyAir(scene, cities, plans, uniforms, low) {
  const geometry = new T.PlaneGeometry(1, 1);
  const streams = [];
  for (const c of cities) {
    const [w, d, , , , angle] = plans[c.id];
    const local = (x, z) => [
      c.position.x + x * Math.cos(angle) + z * Math.sin(angle),
      c.position.y + z * Math.cos(angle) - x * Math.sin(angle),
    ];
    for (let i = 0; i < (low ? 2 : 3); i++) {
      const [x, z] = local(4.94, -4.6 - (i * (d - 7.4)) / 2);
      streams.push([x, 2.15, z, 2.6 + (i % 2), 6 + ((i * 3) % 7), i + 1]);
    }
    // Long shallow banks of mist hug the foothills outside each settlement.
    for (let i = 0; i < (low ? 2 : 5); i++) {
      const a = 1.256 * i + c.position.x;
      streams.push([
        c.position.x + Math.sin(a) * 54,
        1.4,
        c.position.y + Math.cos(a) * 54,
        62 + i * 4,
        5.6 + (i % 3),
        0,
      ]);
    }
  }
  const g = new T.InstancedBufferGeometry();
  g.index = geometry.index;
  g.setAttribute('position', geometry.attributes.position);
  g.setAttribute('uv', geometry.attributes.uv);
  g.setAttribute(
    'origin',
    new T.InstancedBufferAttribute(new Float32Array(streams.flatMap((s) => s.slice(0, 3))), 3),
  );
  g.setAttribute(
    'sizeKind',
    new T.InstancedBufferAttribute(new Float32Array(streams.flatMap((s) => s.slice(3))), 3),
  );
  g.instanceCount = streams.length;
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec3 origin,sizeKind;
      uniform float breeze;
      varying vec2 st;
      varying vec3 density;
      void main(){
        bool plume=sizeKind.z>.5;
        float seed=origin.x*.13+origin.z*.41;
        vec3 anchor=origin;
        vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
        float dist=length(cameraPosition-origin);
        float spread=plume?(.19+1.28*uv.y):1.;
        anchor+=right*position.x*sizeKind.x*spread;
        anchor.y+=(plume?uv.y:position.y)*sizeKind.y;
        if(plume)anchor.x+=uv.y*uv.y*(2.+1.2*sin(breeze*.21+seed))+uv.y*.39*sin(uv.y*5.-breeze*.6+seed);
        else anchor.x+=sin(breeze*.091+seed)*3.8;
        float fade=plume?smoothstep(5.,13.,dist)*(1.-smoothstep(70.,173.,dist)):smoothstep(16.,47.,dist)*(1.-smoothstep(115.,249.,dist));
        st=uv;density=vec3(seed,sizeKind.z,fade);
        gl_Position=projectionMatrix*viewMatrix*vec4(anchor,1.);
      }`,
    fragmentShader:
      turbulence +
      `
      varying vec2 st;
      varying vec3 density;
      void main(){
        if(density.z<.001 || min(st.x,st.y)<=.001 || max(st.x,st.y)>=.999) discard;
        bool plume=density.y>.5;
        vec2 flow=plume?vec2(.043,.48):vec2(.102,.019);
        vec2 p=st*(plume?vec2(3.7,7.4):vec2(10.,2.))+density.x-flow*breeze;
        float n=turbulence(p);
        float across=st.x-.5+.115*(n-.5);
        float envelope=plume?(1.-smoothstep(.035,.45,abs(across)))*smoothstep(0.,.18,st.y)*pow(max(0.,1.-st.y),1.28)
          :max(0.,1.-length((st-.5)*2.));
        float alpha=smoothstep(.23,.68,n)*envelope*density.z*(plume?.47:.145);
        vec3 tint=plume?vec3(.56,.51,.43):vec3(.64,.61,.52);
        gl_FragColor=vec4(mix(tint,vec3(.127,.204,.29),blue),alpha*(1.+rain*.34));
        #include <colorspace_fragment>
      }`,
  });
  const ribbons = new T.Mesh(g, material);
  ribbons.frustumCulled = false;
  ribbons.renderOrder = 3;
  scene.add(ribbons);
}
