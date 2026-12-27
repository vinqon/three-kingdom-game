import * as T from '../vendor/three/three.module.min.js';
import { colors, seals } from './cities.js';

// A common stitched border and different faction emblems, batched in one
// draw. The pole edge is the mesh origin, including during turns.
export function fieldStandards(surfaces, clock, weather) {
  const width = 192,
    height = 288;
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height;
  const c = canvas.getContext('2d');
  const factions = ['wei', 'shu', 'wu'];
  factions.forEach((id, i) => {
    c.save();
    c.translate(i * width, 0);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(width, 0);
    c.lineTo(width, height - 18);
    for (let j = 0; j < 8; j++) {
      c.lineTo(width - (j + 0.5) * 24, height - 2);
      c.lineTo(width - (j + 1) * 24, height - 18);
    }
    c.closePath();
    c.clip();
    c.fillStyle = '#' + colors[id].toString(16).padStart(6, '0');
    c.fillRect(0, 0, width, height);
    c.strokeStyle = '#dfb471';
    c.lineWidth = 4;
    c.strokeRect(8, 8, 176, 245);
    c.lineWidth = 1.7;
    c.strokeRect(15, 15, 162, 231);
    c.fillStyle = '#eed4a1';
    c.textAlign = 'center';
    c.font = 'bold 118px "Kaiti SC","Songti SC",serif';
    c.fillText(seals[id], 96, 178);
    for (const y of [37, 221]) {
      c.beginPath();
      c.moveTo(29, y);
      c.lineTo(162, y);
      c.stroke();
      c.save();
      c.translate(96, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-7, -7, 14, 14);
      c.restore();
    }
    c.restore();
  });
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const geo = new T.PlaneGeometry(0.39, 0.575, 15, 12).translate(0.195, 0, 0);
  const data = new T.InstancedBufferAttribute(new Float32Array(120 * 2), 2);
  geo.setAttribute('heraldry', data);
  const mat = new T.MeshStandardMaterial({
    map: texture,
    side: T.DoubleSide,
    roughness: 0.87,
    alphaTest: 0.48,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.seconds = clock;
    s.uniforms.rain = weather.rain;
    s.uniforms.linen = { value: surfaces.load('rough_linen_Diffuse') };
    s.vertexShader =
      'uniform float seconds,rain;attribute vec2 heraldry; varying vec2 clothUV;\n' +
      s.vertexShader
        .replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        clothUV=uv;
        vMapUv.x=(clamp(uv.x,.003,.997)+heraldry.x)/3.;
      `,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        float u=uv.x,phase=seconds*4.23+heraldry.y+uv.y*.92-u*5.25;
        float fold=sin(phase)*.067+.012*sin(phase*2.7);
        float slope=(fold-u*(.352*cos(phase)+.17*cos(2.7*phase)))/.39;
        objectNormal=normalize(vec3(-slope,-u*.09*cos(phase),1.));
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        transformed.z+=fold*u;
        transformed.y+=u*(.016*sin(phase*1.62)-.031-.063*rain);
        transformed.x-=u*u*(.033+.018*cos(phase*1.4));
      `,
        );
    s.fragmentShader =
      'uniform sampler2D linen;varying vec2 clothUV;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 panel=vMapUv;
      if(!gl_FrontFacing)panel.x+=(1.-2.*clamp(clothUV.x,.003,.997))/3.;
      diffuseColor*=texture2D(map,panel);
      diffuseColor.rgb*=.43+.77*texture2D(linen,clothUV*1.42).g;
    `,
      );
  };
  const mesh = new T.InstancedMesh(geo, mat, 120);
  mesh.receiveShadow = true;
  return {
    mesh,
    set(i, id, seed) {
      data.setXY(i, factions.indexOf(id), seed * 0.274);
    },
    flush() {
      data.needsUpdate = true;
    },
  };
}

// Faction insignia are embroidered on both faces. Never mirror the glyph
// when the camera crosses to the far side of the gate.
export function fortressStandard(surfaces, weather) {
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.86 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.linen = { value: surfaces.load('rough_linen_Diffuse') };
    shader.uniforms.rain = weather.rain;
    shader.fragmentShader =
      'uniform sampler2D linen;uniform float rain;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #ifdef USE_MAP
      vec2 panel=vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y);
      vec4 embroidery=texture2D(map,panel);
      vec3 fibre=texture2D(linen,vMapUv*vec2(2.3,3.3)).rgb;
      float fold=sin(vMapUv.y*32.+vMapUv.x*11.)*.071+sin(vMapUv.y*84.-vMapUv.x*9.)*.027;
      float hem=smoothstep(.0,.037,min(vMapUv.y,1.-vMapUv.y));
      diffuseColor*=embroidery;
      diffuseColor.rgb*=(.56+.76*fibre.g+fold)*(.76+.24*hem)*(1.-rain*.143);
      #endif
    `,
      );
  };
  return mat;
}
