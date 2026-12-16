import * as T from 'three'

// Use one deformation field per asset so seams and printed labels stay together.
export function cutPaper(group,name,index){
 const bounds=new T.Box3().setFromObject(group,true)
 const c=bounds.getCenter(new T.Vector3()),s=bounds.getSize(new T.Vector3())
 const angular=['basket','basin','corona','chivas','bottle','apple'].includes(name)
 const strength=index===0?0:[3,4,5].includes(index)?.001:index>=35||index<2?.006:index>=25?.013:.024
 const sides=name==='basin'?10:12
 const step=Math.PI*2/sides
 const wave=t=>2*Math.abs(t-Math.floor(t)-.5)-.5
 group.children.forEach(({geometry:g,material:m})=>{
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   let x=(p.getX(i)-c.x)/s.x,y=(p.getY(i)-c.y)/s.y,z=(p.getZ(i)-c.z)/s.z
   if(angular){
    const angle=Math.atan2(z,x)+.13
    const r=Math.cos(step*.5)/Math.cos(angle-step*Math.round(angle/step))
    x*=r;z*=r
   }
   const a=strength*wave(y*3+x*.48+index*.41)
   const b=strength*wave(x*2.9+z*1.3+index*.17)
   const d=strength*wave(y*2.7-z*.6+index*.77)
   p.setXYZ(i,c.x+s.x*(x+a),c.y+s.y*(y+b*Math.min(1,(y+.5)*9)),c.z+s.z*(z+d))
  }
  g.computeBoundingBox();g.computeBoundingSphere()
  if(name==="jars" && m.transmission>0){m.transmission=.92;m.roughness=.12;m.ior=1.46;m.side=T.FrontSide;return}
  if(m.transmission>0){m.transmission=0;m.transparent=true;m.opacity=.14;m.depthWrite=false;m.side=T.FrontSide}
  paint(m)
 })
}
export function paint(m){
 if(!m.isMeshStandardMaterial)return m
 m.flatShading=true;m.metalness=0;m.roughness=1
 m.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 worldN=inverseTransformDirection(normal,viewMatrix);
  float lightness=dot(worldN,normalize(vec3(-.52,.84,.34)));
  float tone=.57+.16*floor(clamp(lightness*.5+.51,0.,.999)*4.);
  vec3 pigment=diffuseColor.rgb*tone*mix(vec3(.81,.76,1.),vec3(1.14,1.03,.87),smoothstep(-.55,.85,lightness));
  outgoingLight=mix(pigment,outgoingLight,.21)+vec3(.016,.008,.012);
  #include <opaque_fragment>
 `)
 }
 return m
}

export function paperPass(renderer,scene,camera){
 const fullSamples=Math.min(4,renderer.capabilities.maxSamples)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:fullSamples,colorSpace:T.SRGBColorSpace})
 const pass=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const pixel=new T.Vector2(),size=new T.Vector2()
 const shader=new T.ShaderMaterial({
 uniforms:{paper:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:pixel},detail:{value:0},stageBrightness:{value:1},capture:{value:false}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform vec2 pixel;
 uniform float detail;
 uniform float stageBrightness;
 uniform bool capture;
 uniform sampler2D paper,depthMap;
 float depth(vec2 uv){return 1.001-texture2D(depthMap,uv).x;}
 void main(){
 vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
 float z=depth(v);
 float edge=max(max(depth(v+dx),depth(v-dx)),max(depth(v+dy),depth(v-dy)))/z-1.;
 vec4 source=texture2D(paper,v);
 vec3 col=source.rgb;
 col=pow(col,vec3(.92))*vec3(1.025,.974,.893);
 col=mix(col,vec3(.067,.031,.058),smoothstep(.045,.21,edge)*mix(.47,.17,detail));
 float lamp=1.-smoothstep(.08,.64,length((v-vec2(.51,.25))*vec2(1.42,.83)));
 float floorGlow=1.-smoothstep(.0,.33,length((v-vec2(.51,.135))*vec2(1.46,1.12)));
 col*=mix(.32+.57*lamp+.34*floorGlow+smoothstep(.67,.94,v.y)*.26,.97,detail*.62);
 float geometry=1.-step(.999999,texture2D(depthMap,v).x);
 vec3 graded=mix(source.rgb,col,source.a)*stageBrightness;
 gl_FragColor=vec4(mix(source.rgb,graded,geometry),capture?geometry:1.);
 #include <colorspace_fragment>
 }`
 })
 pass.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
 function draw(detail=0,stageBrightness=1,preview=false,output=null){
 shader.uniforms.detail.value=detail
 shader.uniforms.stageBrightness.value=stageBrightness
 shader.uniforms.capture.value=Boolean(output)
 renderer.getDrawingBufferSize(size)
 const samples=preview?0:fullSamples
 if(target.samples!==samples){target.dispose();target.samples=samples}
 if(size.x!==target.width||size.y!==target.height){target.setSize(size.x,size.y);pixel.set(1/size.x,1/size.y)}
 renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(output);renderer.render(pass,ortho)
 renderer.setRenderTarget(null)
 }
 draw.snapshot=brightness=>{
  renderer.getDrawingBufferSize(size)
  const width=size.x,height=size.y
  const output=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,depthBuffer:false})
  const bytes=new Uint8Array(width*height*4)
  try{
   draw(0,brightness,true,output)
   renderer.readRenderTargetPixels(output,0,0,width,height,bytes)
   const canvas=document.createElement('canvas')
   canvas.width=width;canvas.height=height
   const context=canvas.getContext('2d')
   const image=context.createImageData(width,height)
   const rowSize=width*4
   for(let row=0;row<height;row++){
    const start=(height-1-row)*rowSize
    image.data.set(bytes.subarray(start,start+rowSize),row*rowSize)
   }
   context.putImageData(image,0,0)
   return canvas
  }finally{output.dispose()}
 }
 return draw
}





