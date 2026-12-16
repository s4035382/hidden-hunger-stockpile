import * as T from 'three'

// Blender's Studio vertex colours hold the enamel/lip tint and contact shading.
// The other materials in the stage continue to use their paper lighting.
const finishes = {
  // linear pigment, softbox reflection, gloss width, surface texture, depth falloff
  Carmine:   [[.37,.008,.044], .59, .12, .051, .41],
  Enamel:    [[.85,.84,.81], .38, .080, .013, .66],
  Gingiva:   [[.44,.042,.065], .27, .16, .034, .5],
  Tongue:    [[.45,.044,.083], .10, .145, .078, .25],
  Interior:  [[.138,.008,.028], .055, .29, .023, .85],
  Palate:    [[.30,.018,.05], .31, .16, .022, .77],
  Posterior: [[.043,.002,.011], .025, .4, .028, .87]
}

const vertexShader = `
varying vec3 P, N, tint;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=inverseTransformDirection(normalMatrix*normal,viewMatrix);
  tint=color.rgb;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragmentShader = `
varying vec3 P, N, tint;
uniform vec3 pigment;
uniform float gloss, spread, grain, depthFade;

vec3 hash3(vec3 p) {
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yxz+19.19);
  return fract((p.xxy+p.yzz)*p.zyx)-.5;
}
vec3 noise3(vec3 p){
  vec3 cell=floor(p),q=smoothstep(0.,1.,fract(p));
  vec3 x=vec3(1,0,0),y=x.yxz,z=x.zyx;
  return mix(
    mix(mix(hash3(cell),hash3(cell+x),q.x),mix(hash3(cell+y),hash3(cell+x+y),q.x),q.y),
    mix(mix(hash3(cell+z),hash3(cell+x+z),q.x),mix(hash3(cell+y+z),hash3(cell+x+y+z),q.x),q.y),q.z);
}
// Approximate the reflection of a broad studio panel with a soft rectangular lobe.
float panel(vec3 r,vec3 light,vec2 radius){
  vec3 d=normalize(light-P);
  vec3 u=normalize(cross(vec3(0,1,0),d)),v=cross(d,u);
  vec2 delta=max(abs(vec2(dot(r,u),dot(r,v)))-radius,0.);
  return smoothstep(.48,.85,dot(r,d))*exp(-dot(delta,delta)/(spread*spread));
}
void main(){
  vec3 view=normalize(cameraPosition-P);
  vec3 textureNoise=noise3(P*8.)+.57*noise3(P*32.);
  vec3 n=normalize((gl_FrontFacing?N:-N)+grain*textureNoise*2.);
  vec3 r=reflect(-view,n);
  vec3 mainLight=vec3(-10,15,19),right=vec3(13,6,12),low=vec3(-4,-8,13);
  float key=clamp(dot(n,normalize(mainLight-P))*.84+.16,0.,1.);
  float fill=max(0.,dot(n,normalize(right-P)));
  float bounce=max(0.,dot(n,normalize(low-P)));
  float edge=pow(1.-max(0.,dot(view,n)),3.);
  float falloff=1.-depthFade*(1.-smoothstep(-4.,5.6,P.z));
  vec3 soft=vec3(.125,.116,.152)+key*vec3(.87,.823,.765)
       +fill*vec3(.19,.216,.34)+bounce*vec3(.184,.125,.147);
  vec3 base=pigment*pow(tint,vec3(1.4))*soft*(1.+grain*(textureNoise.x*2.6+noise3(P*3.).y));
  vec3 spec=vec3(1.,.91,.87)*panel(r,mainLight,vec2(.21,.091))
      +vec3(.53,.51,1.)*panel(r,right,vec2(.19,.035))
      +vec3(1.,.55,.64)*panel(r,low,vec2(.21,.05))
      +vec3(.68,.95,1.)*panel(r,vec3(-7,4,17),vec2(.147,.014))
      +vec3(.28,.89,1.)*panel(r,vec3(11,14,-6),vec2(.22,.092))
      +vec3(.97,.12,.23)*panel(r,vec3(-12,1,-6),vec2(.19,.074));
  spec+=edge*mix(vec3(.53,.09,.14),vec3(.13,.45,.69),smoothstep(-5.,6.,P.x))*.58;
  spec*=gloss*tint.r;
  vec3 lit=(base+spec)*falloff*mix(.72,1.,smoothstep(-2.,4.,P.y));
  // Soft shoulder for white enamel and high-intensity reflections.
  vec3 hot=max(vec3(0.),lit-.67);
  lit=min(lit,vec3(.67))+hot/(1.+3.04*hot);
  // The opaque target's alpha masks the studio from the shop colour grade.
  gl_FragColor=vec4(lit,0.);
}`
export function studioMaterial(name){
  const [rgb,gloss,spread,grain,depthFade]=finishes[name.split(' ')[0]]
  return new T.ShaderMaterial({
    name, side:T.DoubleSide, vertexColors:true,
    uniforms:{pigment:{value:new T.Color(...rgb)},gloss:{value:gloss},
      spread:{value:spread},grain:{value:grain},depthFade:{value:depthFade}},
    vertexShader:'#include <common>\n'+vertexShader,fragmentShader
  })
}
