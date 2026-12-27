import * as T from '../vendor/three/three.module.min.js';

// A long-range shadow from the height field. The map stores the height
// below which distant mountains obscure the sun, not a layer of paint.
// A roof on the sunny side of the same mountain can still catch the light.
export function horizonData(plane, light) {
  const { width, height, widthSegments: nx, heightSegments: nz } = plane.parameters;
  const stride = nx + 1,
    pos = plane.attributes.position;
  const bytes = new Uint8Array(pos.count * 4);
  const dx = width / nx,
    dz = height / nz;
  const rise = light.y / -light.z;
  const skew = ((light.x / -light.z) * dz) / dx;
  const samples = [1, 2, 3, 4, 5, 7, 9, 12, 15, 19, 24, 30, 37, 45, 57, 72, 90];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const index = j * stride + i,
        y = pos.getY(index);
      let roof = -8,
        local = 0;
      for (let k = 0; k < samples.length; k++) {
        const n = samples[k];
        if (n > j) break;
        const u = Math.max(0, Math.min(nx - 0.0001, i + skew * n));
        const x = Math.floor(u),
          t = u - x;
        const a = (j - n) * stride + x;
        const h = pos.getY(a) * (1 - t) + pos.getY(a + 1) * t;
        roof = Math.max(roof, h - rise * dz * n);
      }
      for (const n of [2, 7, 16]) {
        const x0 = Math.max(0, i - n),
          x1 = Math.min(nx, i + n),
          z0 = Math.max(0, j - n),
          z1 = Math.min(nz, j + n);
        local +=
          (Math.max(0, pos.getY(j * stride + x0) - y) +
            Math.max(0, pos.getY(j * stride + x1) - y) +
            Math.max(0, pos.getY(z0 * stride + i) - y) +
            Math.max(0, pos.getY(z1 * stride + i) - y)) /
          (n * dz);
      }
      bytes[4 * index] = Math.round(T.MathUtils.clamp((roof + 8) / 96, 0, 1) * 255);
      bytes[4 * index + 1] = Math.round(255 * T.MathUtils.clamp(local / 3.15, 0, 1));
      bytes[4 * index + 2] = Math.round(255 * T.MathUtils.clamp((y + 4) / 72, 0, 1));
      bytes[4 * index + 3] = 255;
    }
  const map = new T.DataTexture(bytes, stride, nz + 1, T.RGBAFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
export const reliefResolve = `
uniform mat4 landscapeEye;
uniform vec2 landscapeFrustum;
uniform sampler2D mountains,cloudCover;
uniform float useLandscape,elapsed;
float overcast(vec2 p) {return texture2D(cloudCover,(p+.5)/256.).r;}
vec3 reliefLight(vec3 colour,vec2 uv,float depth,float mapWeight){
  if(useLandscape<.5||depth>planes.y*.998)return colour;
  vec3 world=(landscapeEye*vec4((uv*2.-1.)*landscapeFrustum*depth,-depth,1.)).xyz;
  vec2 address=(world.xz-vec2(500.,365.))/vec2(1500.,1200.)+.5;
  vec2 size=vec2(textureSize(mountains,0));
  vec3 shadow=texture2D(mountains,(address*(size-1.)+.5)/size).rgb;
  float height=shadow.x*96.-8.;
  float level=shadow.z*72.-4.;
  float ridge=smoothstep(.15,4.19,height-world.y);
  float edge=1.-smoothstep(.45,.51,max(abs(address.x-.5),abs(address.y-.5)));
  float sheltered=shadow.y*(1.-smoothstep(.12,8.,world.y-level));
  float key=(1.-nightSky*.8)*(1.-wetSky*.6);
  vec2 wind=world.xz*.013+vec2(.004,-.011)*elapsed;
  float cover=.62*overcast(wind)+.26*overcast(wind*2.1+2.6)+.12*overcast(wind*5.23);
  float shaft=smoothstep(.31,.69,cover);
  float dapple=1.-.16*shaft;
  vec3 tint=mix(vec3(1.16,1.064,.96),vec3(.57,.71,.86),ridge);
  vec3 coloured=colour*mix(vec3(1.),tint*dapple,.73*key);
  coloured*=1.-sheltered*(.245+.17*mapWeight);
  coloured*=mix(1.,1.17+.1*key,mapWeight);
  coloured+=vec3(.008,.011,.012)*ridge*key;
  vec3 surface=mix(colour,coloured,edge*(1.-smoothstep(.52,.95,max(colour.x,max(colour.y,colour.z)))));
  // The same depth and altitude haze applies to roofs, trees and hills.
  // Ridges stay defined above a layer of suspended valley moisture.
  float distant=smoothstep(62.,355.,depth)*(1.-mapWeight);
  float lowland=exp2(-max(.0,world.y-3.5)*.082);
  vec3 ray=normalize(world-landscapeEye[3].xyz);
  float lit=pow(max(.0,dot(ray,normalize(vec3(.062,.231,-1.)))),4.);
  vec3 haze=mix(vec3(.227,.292,.367),vec3(.688,.444,.21),lit);
  haze=mix(haze,vec3(.031,.073,.131),nightSky);
  haze=mix(haze,vec3(.129,.18,.207),wetSky);
  float veil=distant*(.11+.38*lowland)*(.54+.86*cover);
  vec3 resolved=mix(surface,haze,veil);
  // Fade distant, unplayable country into humid air instead of showing
  // the rectangular edge of a height texture in a tall viewport.
  vec2 edgeDistance=abs((world.xz-vec2(500.,365.))/vec2(697.,575.));
  float beyond=max(edgeDistance.x,edgeDistance.y)+.18*(cover-.5);
  float distantMist=smoothstep(.695,1.643,beyond)*mapWeight;
  vec3 skyBlue=mix(vec3(.264,.319,.357),vec3(.041,.066,.1),nightSky);
  skyBlue=mix(skyBlue,vec3(.087,.133,.164),wetSky);
  return lampBounce(mix(resolved,skyBlue,distantMist*(.89+.11*cover)),world);
}
`;
