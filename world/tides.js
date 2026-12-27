import * as T from '../vendor/three/three.module.min.js';

// Short world-space wakes on both ends of each pier. The geometry lies
// just above the water, under the bridge, and never enters its reflection.
export function pierWash(weather, points) {
  const g = new T.PlaneGeometry(2.72, 2.34);
  g.rotateX(-Math.PI / 2);
  const foam = new T.ShaderMaterial({
    uniforms: { currents: weather.air, breeze: weather.breeze, night: weather.blue, rain: weather.rain },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 local;
      varying float seed;
      void main(){
        local=position.xz;
        seed=instanceMatrix[3].z*1.31;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      varying float seed;
      uniform sampler2D currents;
      uniform float breeze,night,rain;
      float noise(vec2 p){return texture2D(currents,(p+seed)/256.).r;}
      void main(){
        vec2 p=local;
        float time=breeze*.83+seed;
        vec2 loop=vec2(p.x,max(abs(p.y)-.16,0.));
        float r=length(loop*vec2(.87,1.16));
        float whirl=atan(loop.y,loop.x);
        float phase=r*.93-.24*time+whirl*.019;
        vec2 uv=vec2(phase*24.,whirl*2.6);
        float grain=noise(uv+p*8.)*.46+noise(uv*1.7+p*21.)*.33+noise(p*52.+time)*.21;
        float surf=.5+.5*sin(phase*46.+1.21*sin(whirl*6.)+grain*5.);
        float froth=smoothstep(.43,.8,grain+.105*surf);
        float opacity=pow(1.-smoothstep(.36,1.14,r),1.73);
        float shadow=(1.-smoothstep(.28,.68,r))*.75;
        vec3 col=mix(vec3(.005,.017,.015),vec3(.53,.59,.52)*(1.-.86*night),froth);
        gl_FragColor=vec4(col,opacity*(shadow+froth*.53+surf*.13)*.87);
        #include <colorspace_fragment>
      }`,
  });
  const splash = new T.InstancedMesh(g, foam, points.length);
  const matrix = new T.Matrix4();
  points.forEach(([x, z], i) => splash.setMatrixAt(i, matrix.makeTranslation(x, -0.501, z)));
  return splash;
}

export function lampsAtDusk(weather, points) {
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(1.35, 1.35),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { breeze: weather.breeze, night: weather.blue },
      vertexShader: `varying vec2 spot;varying float pulse;uniform float breeze;
    void main(){
      spot=uv*2.-1.;
      pulse=.91+.07*sin(breeze*4.9+instanceMatrix[3].z);
      vec4 view=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      view.xy+=position.xy;view.z+=.15;
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `varying vec2 spot;varying float pulse;uniform float night;
    void main(){
      float glow=pow(max(.0,1.-length(spot)),3.8);
      gl_FragColor=vec4(1.,.302,.048,pulse*glow*(.175+.63*night));
    }`,
    }),
    points.length,
  );
  const matrix = new T.Matrix4();
  points.forEach(([x, y, z], i) => glow.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
  glow.renderOrder = 3;
  return glow;
}
