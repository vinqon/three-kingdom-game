import { rainRings } from './ripples.js';
import { patchwork } from './fields.js';
import * as T from '../vendor/three/three.module.min.js';

// Ground detail lives in map space. Normal mapping, colour, roadside
// vegetation and the rain sheen follow the same soil even while orbiting.
const noiseField = `
uniform sampler2D air;
float density(vec2 p){return texture2D(air,(p+.5)/256.).r;}
float turf(vec2 p){
  vec2 skew=mat2(1.63,1.32,-1.32,1.63)*p;
  return density(p)*.55+density(skew+3.8)*.3+density(skew*2.71+16.)*.15;
}`;

// A small baked-in-memory canopy mask anchors the foot of each tree in
// the grass. Unlike the dynamic sun shadow it persists across zoom levels.
export function canopyFloor(trees) {
  const width = 1400,
    height = 1100;
  const field = new Uint8Array(width * height);
  for (const [x, , z, size] of trees) {
    const radius = 2.31 * size,
      cx = x + 200,
      cz = z + 180;
    for (let j = Math.max(0, Math.floor(cz - radius)); j <= Math.min(height - 1, cz + radius); j++) {
      for (let i = Math.max(0, Math.floor(cx - radius)); i <= Math.min(width - 1, cx + radius); i++) {
        const q = Math.max(0, 1 - ((i - cx) ** 2 + (j - cz) ** 2) / radius ** 2);
        const k = i + j * width;
        field[k] = Math.min(255, field[k] + 165 * q * q);
      }
    }
  }
  const map = new T.DataTexture(field, width, height, T.RedFormat);
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export function grassyEarth(material, surfaces, uniforms, understory, fieldMap) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      fieldMap: { value: fieldMap },
      undergrowth: { value: understory },
      air: uniforms.air,
      rain: uniforms.rain,
      night: uniforms.blue,
      cliff: { value: surfaces.load('japanese_stone_wall_Diffuse') },
      soil: { value: surfaces.load('grass_path_3_Diffuse') },
    });
    const position = 'varying vec3 hill; varying float slope;\n';
    s.vertexShader =
      position +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      hill=position;
      slope=1.-clamp(normal.y,0.,1.);`,
      );
    s.fragmentShader =
      position +
      noiseField +
      `
    uniform sampler2D undergrowth,cliff,soil,fieldMap;
    uniform float rain,night;
    ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=hill.xz;
      float distanceToEye=length(vViewPosition);
      float nearGround=1.-smoothstep(29.,116.,distanceToEye);
      float cover=texture2D(undergrowth,(p+vec2(200.5,180.5))/vec2(1400.,1100.)).r;
      float regional=turf(p*.019);
      float herbs=turf(p*.21+.65*regional);
      vec2 shift=vec2(herbs,regional)*.37;
      vec2 diagonal=mat2(.778,.628,-.628,.778)*p;
      vec3 turfSample=texture2D(map,diagonal*.163+shift).rgb;
      vec3 earth=texture2D(soil,p*.341+shift*.47).rgb;
      float grassHeight=density(diagonal*.98+shift)*.34+herbs*.36+regional*.18+turfSample.r*.32;
      float dry=smoothstep(.35,.71,grassHeight+hill.y*.0018);
      float bare=smoothstep(.53,.716,herbs*.53+earth.g*.49+regional*.23);
      float rockWet=1.-smoothstep(-.48,.13,hill.y);
      float glaze=smoothstep(.33,.67,earth.g*.81+regional*.25+herbs*.2);
      vec3 blades=mix(vec3(.046,.083,.041),vec3(.273,.206,.084),dry);
      blades=mix(blades,vec3(.131,.125,.057),.2*herbs);
      vec3 green=blades*(.51+turfSample.g*1.47+earth.r*.46);
      vec3 gravel=pow(earth,vec3(1.61))*vec3(.58,.49,.37);
      vec3 meadow=mix(green,gravel,bare*.74);
      vec3 farDye=mix(vec3(.62,.893,.744),vec3(1.37,1.09,.836),smoothstep(.36,.69,regional));
      diffuseColor.rgb=mix(diffuseColor.rgb*farDye,meadow,.19+.67*nearGround);
      float dapple=texture2D(map,p*.049+shift*1.24).r;
      diffuseColor.rgb*=.79+.54*dapple+nearGround*(density(p*5.41)-.5)*.31;
      if(hill.y>.22){
        vec2 cragUV=vec2(hill.x+hill.z*.734,hill.y+hill.x*.14-hill.z*.22);
        float strata=texture2D(cliff,cragUV*.082+herbs*.14).g;
        float chips=texture2D(map,cragUV*.37+strata*.12).g;
        float ridge=smoothstep(.027,.239,slope+strata*.072+herbs*.131-.063);
        vec3 stone=mix(vec3(.046,.048,.041),vec3(.28,.229,.189),strata);
        stone*=.43+chips*1.14+.16*strata;
        float high=smoothstep(8.,28.,hill.y);
        float exposure=smoothstep(.2,2.74,hill.y)*clamp(ridge*.9+high*.295,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,exposure);
        diffuseColor.rgb*=mix(.61,1.15,herbs);
      }
      diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.48,.319),cover*(1.-.25*night));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.54,.49),rockWet);
      float wetShore=rockWet,gravelTone=earth.g;
      ${patchwork}
      diffuseColor.rgb*=1.-rain*(.08+glaze*.34);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec2 rockN=texture2D(normalMap,diagonal*.39+shift*.42).rg*2.-1.;
      vec2 grit=texture2D(normalMap,p*1.41).rg*2.-1.;
      float weight=.55*(1.-.61*glaze*rain);
      vec2 dirt=(rockN*.54+grit*.62)*weight;
      normal=normalize(normal+mat3(viewMatrix)*vec3(dirt.x,0.,dirt.y)*nearGround);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.96,.345,max(rockWet*.68,glaze*rain)*nearGround);`,
        );
  };
}
export function roadFinish(s, uniforms, surfaces) {
  s.uniforms.air = uniforms.air;
  s.uniforms.rain = uniforms.rain;
  s.uniforms.rainTime = uniforms.breeze;
  s.uniforms.clods = { value: surfaces.load('rocky_terrain_02_nor_gl') };
  s.uniforms.moss = { value: surfaces.load('rocky_terrain_02_Diffuse') };
  s.vertexShader =
    'varying vec3 roadNormal;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nroadNormal=normal;');
  s.fragmentShader =
    'varying vec3 roadNormal;\n' +
    noiseField +
    rainRings +
    '\nuniform float rain,rainTime;uniform sampler2D clods,moss;\n' +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vMapUv;
      float dist=length(vViewPosition);
      float detail=1.-smoothstep(69.,171.,dist);
      float ruts=turf(p*vec2(1.51,.75));
      float gravel=texture2D(map,p*4.83).g;
      float grit=texture2D(moss,p*.93).r;
      float mud=turf(p*vec2(12.,5.));
      float edgeDirt=turf(p*vec2(24.,10.17));
      float coverage=abs(p.x-.5)+.141*(ruts-.5)+.293*(edgeDirt-.5)+.17*(gravel-.43);
      // Thin, irregular fringes allow the real turf to break through.
      if(detail>.1 && (coverage>.452+.036*(mud-.5)||abs(roadNormal.y)<.1))discard;
      float verge=smoothstep(.201,.464,coverage);
      float offset=abs(p.x-.5+.012*sin(p.y*1.58)+.012*(ruts-.5));
      float rut=1.-smoothstep(.005,.037,abs(offset-.158)+.011*(gravel-.5)+.008*(edgeDirt-.5));
      float gully=1.-smoothstep(.001,.012,abs(offset-.161)+.004*(mud-.5));
      float ridge=1.-smoothstep(.006,.066,abs(offset-.112));
      float wet=smoothstep(.43,.63,.55*mud+.39*ruts+.21*gravel+.074*rut)*rain;
      vec3 clay=diffuseColor.rgb*(.35+.54*ruts+.66*gravel+.55*grit+.31*(edgeDirt-.53));
      clay*=1.-rut*.18-gully*.16+ridge*.13;
      vec3 weeds=mix(vec3(.039,.063,.023),vec3(.139,.124,.052),mud);
      clay=mix(clay,weeds,verge*.87);
      diffuseColor.rgb=mix(diffuseColor.rgb,clay*(1.-.21*rain-.41*wet),detail);
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 stoneBump=texture2D(clods,vMapUv*3.57).xy-.5;
      vec2 dirtBump=texture2D(clods,vMapUv*9.83).xy-.5;
      vec2 bump=(stoneBump*.53+dirtBump*.44)*(1.-.82*wet);
      if(rain>.01 && dist<19.)bump+=.165*wet*impacts(vMapUv*4.6,rainTime,dist);
      normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y)*detail);
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.87,.95-.22*rut-wet*.41+gravel*.03,detail);
    `,
      );
}
