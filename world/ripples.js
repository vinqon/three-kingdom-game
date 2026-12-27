// Water rings are functions of the weather clock, never frame counters.
// Centre each in its own padded cell to avoid seams. The second rotated
// grid breaks up the alignment of impacts on still water and wet paving.
export const rainRings = `
vec2 rainCell(vec2 p,float t) {
  vec2 cell=floor(p);
  vec3 rnd=fract(cell.xyx*vec3(.1031,.1030,.0973));
  rnd+=dot(rnd,rnd.yzx+33.33);
  rnd=fract((rnd.xxy+rnd.yzz)*rnd.zyx);
  float age=fract(rnd.z+t*(.81+.51*rnd.x));
  vec2 radial=fract(p)-.5-(rnd.xy-.5)*.354;
  float r=length(radial);
  float radius=.015+.291*age;
  float band=r-radius;
  float wave=sin(band*121.)*exp2(-1629.*band*band);
  wave+=.48*sin((band+.063)*103.)*exp2(-1307.*(band+.063)*(band+.063));
  float force=smoothstep(.0,.095,age)*(1.-smoothstep(.23,.964,age));
  return radial/max(.002,r)*wave*force*(1.-smoothstep(.291,.323,r));
}
vec2 impacts(vec2 p,float t,float distanceFromEye) {
  float resolved=1.-smoothstep(5.,19.,distanceFromEye);
  mat2 skew=mat2(.8,.6,-.6,.8);
  vec2 a=rainCell(p*4.7,t);
  vec2 b=rainCell((skew*p)*3.89+3.14159,t+.71);
  return (a+b*skew)*resolved;
}
`;
