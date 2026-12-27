// Surfaces share a world-space weather pattern. A wall assembled from
// several bays now has continuous water stains across the joins.
export const ageFunctions = `
uniform sampler2D patina;
float speckle(vec2 xy){return texture2D(patina,(xy+.5)/256.).r;}
float stoneSeed(vec2 cell){
  vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
`;
export const ageMasonry = `
   vec2 stonePosition=site.xz+vec2(.043,.095)*site.y;
   float iron=speckle(stonePosition*.347);
   float coarse=speckle(stonePosition*1.38+site.y*.292);
   float run=.54*speckle(stonePosition*3.27)+.26*speckle(stonePosition*9.43)+.2*speckle(stonePosition*22.8);
   float height=max(0.,site.y);
   float fringe=.2+.58*coarse+.82*run+.53*iron;
   float moss=1.-smoothstep(.07,fringe,height+.52*age);
   float damp=1.-smoothstep(.0,1.19+1.3*iron,height);
   float streak=smoothstep(.43,.72,run)*smoothstep(.23,1.35,height)*smoothstep(.22,.69,coarse);
   float runoff=(.24+.59*wet)*streak;
   float bleed=smoothstep(.56,.85,coarse*.57+.26*age+.24*iron);
   float wear=clamp(.4*moss+.28*damp+.39*runoff,.0,1.);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.328,.496,.302),wear);
   diffuseColor.rgb*=mix(vec3(.83,.861,.89),vec3(1.22,1.083,.97),smoothstep(.14,.83,iron));
   tint*=.84+.17*coarse+.17*run-.27*runoff-.29*damp+.13*bleed;
   tint*=mix(.88,1.,smoothstep(.01,.15,dims.y*.5-abs(coord.y)));
   rough=clamp(.69+age*.237-wet*(.28*runoff+.13*damp),.29,.99);
`;
export const ageSlate = `
   vec2 tileCell=floor(vec2(along*6.,coord.y*8.));
   float alias=1.-smoothstep(19.,81.,length(vViewPosition));
   float variety=(stoneSeed(tileCell+floor(site.xz*.043))-.5)*alias;
   float film=speckle(site.xz*.47)*.43+speckle(site.xz*1.89)*.32+.25*age;
   float lichen=smoothstep(.584,.826,film)*(1.-.58*wet);
   float water=smoothstep(.27,.718,film)*wet;
   diffuseColor.rgb*=mix(vec3(.96,1.005,1.06),vec3(.867,.963,.694),lichen);
   tint*=.924+.307*variety+.178*film-.296*water;
   rough=clamp(rough-.143*water+.143*lichen+.16*variety,.233,.878);
`;
export const ageTimber = `
   vec2 board=site.xz+site.y*vec2(.14,.057);
   float wash=speckle(board*1.47);
   float splitting=speckle(board*21.39);
   float paint=smoothstep(.39,.75,.33*age+.31*wash+.36*splitting);
   float pale=smoothstep(.74,.87,paint)*smoothstep(.267,.471,tint);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.45,1.61),pale*.27);
   tint*=.902+.15*wash+.096*paint-wet*.23;
   rough=.51+.22*age+.18*paint;
`;
