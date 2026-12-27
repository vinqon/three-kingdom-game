import { ageFunctions, ageMasonry, ageSlate, ageTimber } from './patina.js';
import * as T from '../vendor/three/three.module.min.js';

export function surfaces(weather) {
  const loader = new T.TextureLoader(),
    textures = new Map();
  function load(name, repeat = 1) {
    if (textures.has(name)) return textures.get(name);
    const image = loader.load('./assets/surfaces/' + name + '.webp');
    image.wrapS = image.wrapT = T.RepeatWrapping;
    image.repeat.setScalar(repeat);
    image.anisotropy = 4;
    textures.set(name, image);
    return image;
  }
  function architecture(material, roof) {
    const env = {
      brick: load('castle_brick_01_Diffuse'),
      wood: load('rough_wood_Diffuse'),
      tiles: load('grey_roof_tiles_Diffuse'),
      slabs: load('cobblestone_floor_01_Diffuse'),
      roughBrick: load('castle_brick_01_nor_gl'),
      roughTimber: load('rough_wood_nor_gl'),
      roughSlate: load('grey_roof_tiles_nor_gl'),
    };
    material.onBeforeCompile = (shader) => {
      for (const [key, value] of Object.entries(env)) shader.uniforms[key] = { value };
      shader.uniforms.patina = weather.air;
      shader.uniforms.wet = weather.rain;
      shader.uniforms.night = weather.blue;
      const vars = 'varying vec3 coord; varying vec3 site; varying vec3 face; varying vec3 dims;\n';
      shader.vertexShader =
        vars +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        coord=position*dims;
        site=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        face=abs(normal);
      `,
        );
      shader.fragmentShader =
        vars +
        ageFunctions +
        'uniform float wet,night; uniform sampler2D brick,wood,tiles,slabs,roughBrick,roughTimber,roughSlate;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 uvWall=face.y>.8?coord.xz:vec2(face.x>.6?coord.z:coord.x,coord.y);
        float detail=1.-smoothstep(82.,230.,length(vViewPosition));
        float tint=1.;
        vec2 basis=uvWall;
        vec3 structure=vec3(0.,0.,1.);
        float age=.65*texture2D(wood,(coord.xz+coord.y*vec2(.35,1.))*.075).r+.35*texture2D(slabs,uvWall*.26).r;
        float rough=.81;
        float luminous=0.;float paved=0.;
        ${
          roof
            ? `
          float along=face.x>face.z ? coord.z:coord.x;
          vec2 uvRoof=vec2(along,coord.y*1.65)*.53;
          float tile=abs(fract(along*6.)-.5)*2.;
          float ridge=smoothstep(.63,.96,tile);
          float seam=smoothstep(.87,.99,fract(coord.y*8.));
          basis=uvRoof;
          structure=texture2D(roughSlate,uvRoof).rgb*2.-1.;
          structure.x+=sin(along*37.699)*.49;
          structure.y+=.21*seam;
          rough=.36+.27*age;
          tint=texture2D(tiles,uvRoof).g*2.08+ridge*.48-seam*.23;
          tint*=.59+.46*smoothstep(.0,.65,coord.y);
          ${ageSlate}
        `
            : `
          if(dims.y<.3 && max(dims.x,dims.z)>10.){
            paved=1.;
            basis=uvWall*.53;
            vec3 cobble=texture2D(slabs,basis).rgb;
            float waterPatch=texture2D(wood,uvWall*.096).r*.6+texture2D(slabs,uvWall*.112).g*.4;
            float film=wet*smoothstep(.36,.72,waterPatch);
            structure=texture2D(roughBrick,basis*.78).rgb*2.-1.;
            structure.xy*=.32-.21*film;
            tint=pow(cobble.g,1.9)*2.37*(.68+.46*age)*(.86-.24*film);
            diffuseColor.rgb*=mix(vec3(.83,.84,.83),vec3(.61,.71,.72),smoothstep(.38,.66,waterPatch));
            rough=mix(.77+.16*age,.33,film);
          }else if(min(dims.x,dims.z)>.34 && diffuseColor.r<diffuseColor.g*2. && dims.y>.18){
            vec3 masonry=texture2D(brick,uvWall*vec2(.27,.29)).rgb;
            basis=uvWall*vec2(.27,.29);
            structure=texture2D(roughBrick,basis).rgb*2.-1.;
            rough=.66+age*.25;
            tint=pow(masonry.g,2.)*3.2;
            ${ageMasonry}
          }else if(dims.z<.1 && dims.x>.85 && dims.y>.251){
            vec2 frame=fract(uvWall*vec2(6.,5.));
            float lattice=max(step(.85,frame.x),step(.89,frame.y));
            tint=.35+3.4*lattice;
            float panel=cos(floor(uvWall.x*1.7)+dims.y*8.7);
            float shade=.54+.46*cos(uvWall.y*4.18+panel*.8);
            luminous=(1.-lattice)*(.038+.19*smoothstep(.32,.73,age))*(.6+.4*panel)*(.63+.37*shade);
            rough=.55;
          }else{
            basis=uvWall*.59;
            structure=texture2D(roughTimber,basis).rgb*2.-1.;
            tint=pow(texture2D(wood,basis).g,1.7)*3.14;
            tint*=.56+.48*smoothstep(.0,.5,dims.y*.5-coord.y);
            ${ageTimber}
          }
        `
        }
        diffuseColor.rgb*=mix(1.,clamp(tint*(.72+.63*age),.10,3.6),detail);
      `,
        );
      // Derive tangent directions from the actual instance-scaled wall or roof.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec2 a=dFdx(basis), b=dFdy(basis);
          vec3 px=cross(dy,normal), py=cross(normal,dx);
          vec3 U=px*a.x+py*b.x,V=px*a.y+py*b.y;
          float scale=inversesqrt(max(1.e-14,max(dot(U,U),dot(V,V))));
          normal=normalize(normal+scale*detail*(structure.x*U+structure.y*V)*.82);
        `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,mix(rough,.37,wet*(.34+.64*face.y)*(1.-paved)),detail);
        `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.39,.073)*luminous*(1.+night*2.6);
        `,
        );
    };
    material.customProgramCacheKey = () => (roof ? 'tiledRoof' : 'courtyard');
  }
  return {
    load,
    architecture,
    dispose() {
      textures.forEach((t) => t.dispose());
    },
  };
}
