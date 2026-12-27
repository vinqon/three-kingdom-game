import { rainRings } from './ripples.js';
import * as T from '../vendor/three/three.module.min.js';

// Local coordinates shared by the camera, paving and the Xiangyang watch.
// The avenue sits just above the road and ends before the river crossing.
export const pavingHeight = 0.052;
export function openingShot(aspect, time) {
  const portrait = aspect < 1;
  const drift = Math.sin(time * 0.119);
  const travel = Math.sin(time * 0.083);
  const distance = portrait ? 32 : 21.3;
  const x = portrait ? 0.45 + drift * 0.42 : 0.36 + drift * 0.087;
  const z = portrait ? 48 + travel * 0.5 : 39.5 + travel * 0.19;
  const angle = (portrait ? 0 : Math.min(aspect, 2.1) * 0.151) + Math.atan2(x, z - 18);
  const pitch = portrait ? -0.021 : -0.165 + 0.005 * travel;
  const height = portrait ? 1.31 : 0.89 + 0.036 * drift;
  return { x, z, height, angle, pitch, distance };
}

// Each sentry is reassigned from the existing garrison. The long lines
// leave a clear central aisle, with a second watch by the gate.
export function watchPosition(i) {
  const side = i % 2 ? 1 : -1;
  const rank = Math.floor(i / 2);
  const atGate = rank >= 23;
  const x = side * (atGate ? 2.48 + (rank - 23) * 0.43 : 1.46 + 0.065 * Math.sin(i * 8.1));
  const z = atGate ? 20.36 : 21.5 + rank * 0.48 + Math.sin(i * 7.24) * 0.063;
  const turn = atGate ? 0 : -side * (1.91 + Math.sin(i * 8.17) * 0.18);
  return {
    x,
    z,
    turn,
    standard: !atGate && rank % 9 === (side > 0 ? 3 : 5),
    lamp: rank % 3 === 2 || rank === 22,
  };
}

export function forecourt(scene, city, rotation, finishes, weather, mirror) {
  const material = new T.MeshStandardMaterial({ color: 0x999288, roughness: 0.68 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      stone: { value: finishes.load('cobblestone_floor_01_Diffuse') },
      relief: { value: finishes.load('rocky_terrain_02_nor_gl') },
      clouds: { value: finishes.load('rough_wood_Diffuse') },
      rain: weather.rain,
      blue: weather.blue,
      clock: weather.breeze,
      mirrorMap: mirror.reflected,
      mirrorMatrix: mirror.reflectMatrix,
      strength: mirror.weight,
    });
    s.vertexShader =
      'varying vec3 yard; varying vec2 slab;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      slab=position.xy;
      yard=(modelMatrix*vec4(position,1.)).xyz;`,
      );
    s.fragmentShader =
      `
      ${rainRings}
      varying vec3 yard; varying vec2 slab;
      uniform sampler2D stone,relief,clouds,mirrorMap;
      uniform float rain,blue,clock,strength;
      uniform mat4 mirrorMatrix;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 st=slab*.38;
      vec2 stoneCell=slab*vec2(1.46,2.57);
      stoneCell.x+=.5*mod(floor(stoneCell.y),2.);
      vec2 joint=fract(stoneCell)-.5;
      vec2 inset=(vec2(.5)-abs(joint))*vec2(.68,.389);
      float margin=min(inset.x,inset.y);
      float jointWidth=max(fwidth(margin),.001);
      float gap=1.-smoothstep(.002,.007+jointWidth,margin);
      float bevel=1.-smoothstep(.005,.016+jointWidth,margin);
      float stoneTone=fract(sin(dot(floor(stoneCell),vec2(47.2,24.7)))*3845.1);
      float coarse=texture2D(clouds,slab*.093).g;
      float grain=texture2D(stone,st).g;
      float film=smoothstep(.31,.62,.5*coarse+.25*grain+.25*texture2D(stone,slab*.147).g);
      float wetness=clamp(.16+.64*film+rain*.27+blue*.13,.0,1.);
      vec2 rock=texture2D(relief,st*.66).rg*2.-1.;
      vec2 rings=vec2(0.);
      if(rain>.01)rings=impacts(yard.xz,clock,length(cameraPosition-yard))*film;
      rock+=rings*.88;
      rock+=sign(joint)*bevel*vec2(.46,.32);
      wetness*=.72+.28*stoneTone;
      float border=1.-smoothstep(.015,.045,abs(abs(slab.x)-2.1));
      diffuseColor.rgb*=vec3(.93,.95,1.)*(.24+grain*grain*2.45)*(.91-.48*wetness)*(1.-.75*border)*(1.-.65*gap)*(.82+.45*stoneTone);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.8,.24,wetness);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*vec3(rock.x,0.,rock.y)*(.46-.37*wetness));
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec4 q=mirrorMatrix*vec4(yard,1.);
      vec2 at=.5+.5*q.xy/max(.001,q.w);
      float fresnel=pow(1.-clamp(normalize(cameraPosition-yard).y,.0,1.),3.);
      vec2 ripples=texture2D(relief,slab*1.33+vec2(.14,-.3)*clock).xy-.5;
      at+=(rock*(.038-.028*film)+rain*ripples*.014+.045*rings)*vec2(.34,1.);
      float edge=1.-smoothstep(.45,.5,max(abs(at.x-.5),abs(at.y-.5)));
      vec3 light=texture2D(mirrorMap,at).rgb*.5;
      light+=.25*(texture2D(mirrorMap,at+vec2(.001,.006)).rgb+texture2D(mirrorMap,at-vec2(.001,.006)).rgb);
      float weight=wetness*wetness*(.126+.67*fresnel)*(.54+.46*grain);
      outgoingLight=mix(outgoingLight,light,weight*strength*edge*(1.-gap*.64));
      #include <opaque_fragment>`,
        );
  };
  const court = new T.Mesh(new T.PlaneGeometry(18, 25), material);
  court.rotation.order = 'YXZ';
  court.rotation.set(-Math.PI / 2, rotation, 0);
  court.position.set(
    city.position.x + Math.sin(rotation) * 30.5,
    pavingHeight,
    city.position.y + Math.cos(rotation) * 30.5,
  );
  court.receiveShadow = true;
  // A warm bounce from the watch lanterns reveals the outline of the last pair of
  // guards even when the sky behind the gate is the brightest light.
  const bounce = new T.PointLight(0xffac65, 0.69, 2.8, 1.7);
  bounce.position.set(
    city.position.x + Math.sin(rotation) * 31.84,
    0.78,
    city.position.y + Math.cos(rotation) * 31.84,
  );
  const rim = new T.PointLight(0xffc690, 0.52, 1.95, 1.75);
  rim.position.set(
    city.position.x + Math.sin(rotation) * 32.47 + Math.cos(rotation) * 1.19,
    0.87,
    city.position.y + Math.cos(rotation) * 32.47 - Math.sin(rotation) * 1.19,
  );
  scene.add(court, bounce, rim);
  return court;
}
