import * as T from '../vendor/three/three.module.min.js';
import { townscape } from './districts.js';

// Fields are painted into the terrain material at world coordinates.
// The planting pass reads the same plot map to grow physical stalks close
// to the observer. No road geometry or city coordinates are modified.
export function fieldSites(cities, plans, ground, random, noise, open) {
  const fields = [];
  const occupied = new Set();
  function site(x, z, size, theta, rows, cols, seed, nearCity) {
    const s = Math.sin(theta),
      c = Math.cos(theta);
    const delta = seed() * 2.5;
    const depth = size * (0.53 + seed() * 0.39);
    const corner = (u, v) => {
      const along =
        (u - cols * 0.5) * size +
        0.113 * size * Math.sin(v * 1.26 + delta) +
        0.055 * size * Math.sin(u * 2.33 + v);
      const across =
        (v - rows * 0.5) * depth +
        0.106 * depth * Math.cos(u * 1.39 + delta) +
        0.051 * depth * Math.sin(v * 1.66 + u);
      return [x + along * c + across * s, z + across * c - along * s];
    };
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const vertices = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
        const centre = corner(i + 0.5, j + 0.5);
        const [cx, cz] = centre;
        const tint = seed();
        if (!nearCity && tint < 0.127) continue;
        const grid = Math.floor(cx / 6) + 2048 * Math.floor(cz / 6);
        if (!nearCity && occupied.has(grid)) continue;
        const samples = vertices.concat([
          centre,
          corner(i + 0.5, j),
          corner(i + 0.5, j + 1),
          corner(i, j + 0.5),
          corner(i + 1, j + 0.5),
        ]);
        if (samples.some(([u, v]) => !open(u, v))) continue;
        const levels = samples.map(([u, v]) => ground(u, v));
        if (Math.min(...levels) < -0.018 || Math.max(...levels) - Math.min(...levels) > size * 0.125)
          continue;
        if (!nearCity) occupied.add(grid);
        const tone =
          tint * 0.47 +
          0.29 * noise(cx * 0.063, cz * 0.062) +
          0.24 * (1 - Math.min(1, Math.max(0, cz - 100) / 590));
        fields.push({ vertices, tone, theta, nearCity, centre });
      }
  }
  for (const city of cities) {
    const plan = plans[city.id],
      type = townscape[city.id][0];
    const [w, d, , , , r] = plan,
      c = Math.cos(r),
      s = Math.sin(r);
    const seed = random(city.position.x * 523 + city.position.y);
    if (!['lake', 'grove', 'cliff'].includes(type)) {
      for (const k of [-1, 1]) {
        if (type === 'river' && k !== (city.id === 'xiangyang' ? 1 : -1)) continue;
        const x = k * (w + 4.73),
          z = -d * 0.55;
        site(city.position.x + x * c + z * s, city.position.y + z * c - x * s, 3.02, r, 4, 2, seed, true);
        if (type === 'rice')
          site(city.position.x + x * c - z * s, city.position.y - z * c - x * s, 3.1, r, 4, 2, seed, true);
      }
    }
  }
  // Lowland farms favour the river valleys. Use larger and drier strips
  // towards the north, with a different prevailing axis in each patch.
  const seed = random(65214);
  const accepted = [];
  for (let i = 0; i < 620; i++) {
    const x = seed() * 1010 - 18,
      z = seed() * 701 + 4;
    if (!open(x, z) || ground(x, z) > 1.83 || ground(x, z) < -0.01) continue;
    if (noise(x * 0.023, z * 0.026) < 0.39) continue;
    if (cities.some((c) => (x - c.position.x) ** 2 + (z - c.position.y) ** 2 < 45 ** 2)) continue;
    if (accepted.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 43 ** 2)) continue;
    const start = fields.length;
    const axis = noise(x * 0.014, z * 0.014) * 1.38 - 0.69;
    const size = 6.15 + seed() * 5.35;
    site(x, z, size, axis, 3 + Math.floor(seed() * 3), 3 + Math.floor(seed() * 2), seed, false);
    if (fields.length > start) accepted.push([x, z]);
  }
  return fields;
}

export function cropMap(fields, low) {
  const scale = low ? 1.5 : 2;
  const cvs = document.createElement('canvas');
  cvs.width = 1200 * scale;
  cvs.height = 900 * scale;
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale);
  ctx.translate(100, 90);
  ctx.lineJoin = 'round';
  for (const { vertices, tone, theta, nearCity } of fields) {
    ctx.beginPath();
    ctx.moveTo(...vertices[0]);
    for (let i = 1; i < 4; i++) ctx.lineTo(...vertices[i]);
    ctx.closePath();
    const green = Math.round(127 + Math.cos(theta) * 116),
      blue = Math.round(127 + Math.sin(theta) * 116);
    ctx.fillStyle = 'rgb(' + Math.round(255 * tone) + ',' + green + ',' + blue + ')';
    ctx.fill();
    ctx.strokeStyle = 'rgb(6,' + green + ',' + blue + ')';
    ctx.lineWidth = nearCity ? 0.21 : 0.44;
    ctx.stroke();
  }
  const { data } = ctx.getImageData(0, 0, cvs.width, cvs.height);
  const texture = new T.DataTexture(data, cvs.width, cvs.height, T.RGBAFormat);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const patchwork = `
  vec4 parcel=texture2D(fieldMap,(p+vec2(100.,90.))/vec2(1200.,900.));
    vec2 axis=normalize(parcel.gb-.498+vec2(.0001));
    float chroma=parcel.r;
    float dyke=1.-smoothstep(.089,.23,chroma);
    float crop=dot(p,axis)*4.15+.16*herbs;
    float definition=1.-smoothstep(.1,.82,fwidth(crop));
  if(parcel.a>.013){
    float rows=(.76+.24*smoothstep(.02,.41,abs(fract(crop)-.5)));
    float runnels=1.-smoothstep(.03,.091,abs(fract(crop)-.5));
    vec3 straw=mix(vec3(.071,.123,.036),vec3(.325,.207,.046),smoothstep(.24,.78,chroma));
    vec3 bund=vec3(.102,.075,.029);
    vec3 farm=mix(straw,bund,dyke);
    farm*=.62+.54*herbs+.43*gravelTone;
    farm*=mix(1.,rows-.17*runnels,definition);
    float amount=parcel.a*(.64+.27*nearGround)*(1.-cover*.96);
    diffuseColor.rgb=mix(diffuseColor.rgb,farm,amount*(1.-wetShore));
  }
`;
