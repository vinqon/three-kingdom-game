import * as T from '../vendor/three/three.module.min.js';

// The city paving is higher than the road outside. Both the boot contacts
// and the masonry use this same eased profile in the frame of each gate.
export function gateFloor(outside, floor = 0.041) {
  const u = Math.min(1, Math.max(0, (outside - 0.19) / 2.18));
  return 0.205 + (floor - 0.205) * (u * u * (3 - 2 * u));
}
export function stoneApproaches(scene, surfaces, uniforms) {
  const pos = [],
    uv = [],
    idx = [];
  const rows = 20;
  for (let i = 0; i <= rows; i++) {
    const d = (i * 2.37) / rows;
    for (const side of [-1, 1]) {
      pos.push(side * 2.249, gateFloor(d) - 0.0006, d);
      uv.push(side > 0 ? 1 : 0, d / 4.498);
    }
    const k = i * 2;
    if (i) idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map: surfaces.load('cobblestone_floor_01_Diffuse'),
    color: 0xa59782,
    roughness: 0.71,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rain = uniforms.rain;
    shader.fragmentShader =
      'uniform float rain;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float stones=abs(fract(vMapUv.x*12.+.5*mod(floor(vMapUv.y*21.),2.))-.5);
    float joints=max(stones,abs(fract(vMapUv.y*21.)-.5));
    float bevel=1.-.35*smoothstep(.438,.5,joints);
    float grooves=abs(abs(vMapUv.x-.5)-.162);
    float groove=1.-smoothstep(.003,.016,grooves);
    diffuseColor.rgb*=bevel*(.88-.23*groove-.26*rain);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor-=rain*(.29+groove*.14);
    `,
        );
  };
  const poses = [];
  return {
    put(x, z, angle) {
      const matrix = new T.Matrix4().makeRotationY(angle);
      poses.push(matrix.setPosition(x, 0, z));
    },
    finish() {
      const ramps = new T.InstancedMesh(geo, material, poses.length);
      poses.forEach((m, i) => ramps.setMatrixAt(i, m));
      ramps.receiveShadow = true;
      scene.add(ramps);
    },
  };
}
