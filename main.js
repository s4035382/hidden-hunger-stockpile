import {clickDrop,clearDrops} from './drops.js'
import {cutPaper,paint,paperPass} from './paper.js'
import {fillBasket} from './produce.js'
import {studioMaterial} from './studio.js'
import {createHangingSigns} from './hanging-signs.js'
import {playStageIntro} from './stage-intro.js'
let frame
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
document.body.innerHTML=`<style>body{margin:0;background:#211914;color:#fff9dc;font:13px Arial}canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}footer{position:fixed;bottom:0;left:0;right:0;display:flex;align-items:center;padding:36px 3vw 20px;gap:9px;background:linear-gradient(transparent,#130e09be);pointer-events:none}b{letter-spacing:.16em;font-size:11px}span{margin-right:auto}button{pointer-events:auto;background:#241c18d9;color:inherit;border:1px solid #fff6;border-radius:24px;padding:11px 16px;cursor:pointer}button:hover{background:#b83221}aside{position:absolute;inset:47% 0 auto;text-align:center}@media(max-width:600px){b{display:none}}</style><aside>Stocking the shelves…</aside><footer><b>HIDDEN HUNGER</b><span>Click food to drop it · Drag to look around · Scroll to zoom · ↑ ↓ to move</span><button id="reset">Reset view</button><button id="shuffle">Shuffle</button></footer>`
document.title='Corner Store · Hidden Hunger'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100),renderer=new T.WebGLRenderer({antialias:true})
const stage=new T.Group()
stage.name='Mouth stage'
stage.visible=false
scene.add(stage)
const placards=new T.Group()
stage.add(placards)
const footer=document.querySelector('footer')
footer.style.visibility='hidden'
let ready=false,introPlaying=true
document.body.prepend(renderer.domElement)
const pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.38;pm.dispose()
scene.add(new T.HemisphereLight(0xfff9ed,0xeac099,1.12))
// The lamps and signs share a mounting height just inside the upper teeth.
const overhead={y:7.35,front:4.65,rear:2.45}
const loader=new GLTFLoader()
const textureAnisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
const tunedTextures=new WeakSet()
let mouthFrame
const tile=.55,cols=16,rows=11,halfW=cols*tile/2,halfD=rows*tile/2
// Shape the upper surface into a seat for the existing y=0 physics floor.
// Keep the tip, side rolls and underside of the original tongue.
function seatFloor(mouth,tongue){
 const scale=new T.Vector3(3.36,1.62,2.18)
 const center=new T.Vector3(0,-1.24,.04)
 tongue.scale.copy(scale).divide(mouth.scale)
 tongue.position.copy(center).sub(mouth.position).divide(mouth.scale)
 const g=tongue.geometry,p=g.attributes.position,n=g.attributes.normal
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i)*scale.z+center.z
  const x=p.getX(i)*scale.x*(1+.14*T.MathUtils.smoothstep(z,1.4,3.35))
  const edge=Math.max(Math.abs(x)-halfW,Math.abs(z)-halfD)
  const seat=1-T.MathUtils.smoothstep(edge,.17,1.55)
  const top=T.MathUtils.smoothstep(n.getY(i),.03,.39)
  const groove=.15*Math.exp(-((x*.98)**2))*T.MathUtils.smoothstep(z,halfD,halfD+.78)
  const y=T.MathUtils.lerp(p.getY(i)*scale.y+center.y,-.037,seat*top)-groove*top
  // Tuck the tip behind the lower canines without moving the tile footprint.
  const tip=Math.max(0,z-halfD-.12)
  const taper=T.MathUtils.smoothstep(z,halfD+.12,halfD+1.5)
  p.setXYZ(i,x*(1-.2*taper)/scale.x,(y-.29*taper-center.y)/scale.y,(z-.35*tip-center.z)/scale.z)
 }
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
}
async function loadMouth(){
 const {scene:mouth}=await loader.loadAsync('./assets/open-mouth-studio.glb')
 // Keep the Blender jaw proportions. The tongue is fitted in world space.
 mouth.scale.setScalar(2.82)
 mouth.position.set(0,4.35,1.7)
 const finishes=new Map()
 mouth.traverse(part=>{
  if(!part.isMesh)return
  const material=part.material
  if(material.name.startsWith('Tongue'))seatFloor(mouth,part)
  // Restore the arches recessed in the old shallow web export.
  if(/^(Palatine|Uvula)/.test(part.name))part.position.z+=2.52
  if(!finishes.has(material))finishes.set(material,studioMaterial(material.name))
  part.material=finishes.get(material)
 })
 mouth.name='Open Wide mouth'
 mouthFrame=mouth
 stage.add(mouth)
}
const showCharacter=false
const names='fridge full crate vendor soup shop head basket basin jars bread bottle apple hanh-la cai-thia cai-thao cu-cai-do ca-rot ca-tim ca-chua toi bi-do ot-chuong chivas corona catita electrico graciete minerva-azul minerva-cafe minerva-verde minhota ortiz santa-catarina sumaco cold pantry candy'.split(' ')

async function load(name,i){
 const asset=name==='fridge'?'fridge-atlas':name
 const root=(await loader.loadAsync('./assets/'+asset+'.glb')).scene
 if(name==='fridge')root.rotation.y=-Math.PI/2
 root.updateMatrixWorld()
 const sources=new Map(),groups=new Map(),group=new T.Group()
 root.traverse(o=>{
 if(!o.isMesh)return
 const map=o.material.map
 if(map&&!tunedTextures.has(map)){
  map.anisotropy=textureAnisotropy
  map.needsUpdate=true
  tunedTextures.add(map)
 }
 let g=o.geometry.clone().applyMatrix4(o.matrixWorld)
 if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2))
 if(!groups.has(o.material))groups.set(o.material,[])
 groups.get(o.material).push(g)
 sources.set(g,o.userData.name || o.parent===root ? o : o.parent)
 })
 for(const [m,list] of groups){
 const g=list.length===1?list[0]:mergeGeometries(list)
 for(const geo of g?[g]:list){let end=0
 geo.userData.asset=i
 geo.userData.parts=(g?list:[geo]).map(part=>({src:sources.get(part),end:end+=part.attributes.position.count}))
 const mesh=new T.Mesh(geo,m);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)}
 }
 cutPaper(group,name,i)
 const bounds=new T.Box3().setFromObject(group,true),size=bounds.getSize(new T.Vector3()),k=([2.55,2.65,1.95,2.1,2.1,1.78,1.65,1.36,1.4,1.5,1.12,1.19][i]||1.03)/Math.max(...size.toArray())
 group.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-k);group.scale.setScalar(k)
 const obj=new T.Group();obj.name=name;obj.add(group);obj.updateMatrixWorld()
 return {obj,size:size.multiplyScalar(k),name}
}

const home={turn:.08,tilt:.165,roll:.13,distance:43,fov:35}
const closestFov=15
camera.fov=home.fov
let stock,hangingStock,items,turn=home.turn,tilt=home.tilt,z=home.distance
const drawPaper=paperPass(renderer,scene,camera)
let renderPixelRatio=0,stageBrightness=1
function setRenderResolution(close,preview){
 const baseRatio=Math.min(devicePixelRatio*(close?1.35:1),close?2:1.5,Math.max(1,Math.sqrt(4500000/(innerWidth*innerHeight))))
 const pixelRatio=preview?Math.min(1,baseRatio):baseRatio
 if(pixelRatio!==renderPixelRatio){
  renderer.setPixelRatio(pixelRatio)
  renderPixelRatio=pixelRatio
 }
 renderer.transmissionResolutionScale=preview?.45:1
}
const render=()=>{
 const orbitDistance=z*Math.max(1,.815/camera.aspect)
 const detail=1-T.MathUtils.smoothstep(camera.fov,closestFov,31)
 // Keep a usable strip of the shelves in frame at maximum zoom, even in portrait.
 const distanceForShelf=3.85/(camera.aspect*Math.tan(T.MathUtils.degToRad(closestFov/2)))+1.5
 const distance=T.MathUtils.lerp(orbitDistance,Math.min(orbitDistance,distanceForShelf),detail)
 const wide=T.MathUtils.smoothstep(distance*Math.tan(T.MathUtils.degToRad(camera.fov/2)),6,14.6)
 const focusHeight=T.MathUtils.lerp(2.05,4.1,wide),focusDepth=4.6*wide
 camera.position.set(distance*Math.sin(turn)*Math.cos(tilt),focusHeight+distance*Math.sin(tilt),focusDepth+distance*Math.cos(turn)*Math.cos(tilt))
 camera.lookAt(0,focusHeight,focusDepth)
 camera.rotateZ(home.roll*wide)
 // Render extra pixels for the close view, with a fixed buffer budget.
 setRenderResolution(detail>.34,introPlaying)
 drawPaper(detail,stageBrightness,introPlaying)
}
const showNutrition=createHangingSigns({renderer,scene,getMouth:()=>mouthFrame,render})
onresize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);render()}
onresize()
const canvas=renderer.domElement
let last,down
canvas.onpointerdown=e=>{if(ready){canvas.setPointerCapture(e.pointerId);down=last=e}}
canvas.onpointerup=e=>{
 if(down&&e.button===0)clickDrop(e,camera,scene,stock,items,render,mouthFrame,showNutrition,canvas)
 down=last=null
}
canvas.onlostpointercapture=()=>{down=last=null}
canvas.onpointermove=e=>{if(last){if(down&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<6)return;down=null;turn=T.MathUtils.clamp(turn-(e.clientX-last.clientX)*.003,-.28,.28);tilt=T.MathUtils.clamp(tilt+(e.clientY-last.clientY)*.005,-.06,.23);last=e;render()}}
canvas.onwheel=e=>{if(!ready)return;camera.fov=T.MathUtils.clamp(camera.fov+e.deltaY*.035,closestFov,53);camera.updateProjectionMatrix();render()}
onkeydown=e=>{if(ready&&['w','s','ArrowUp','ArrowDown'].includes(e.key)){z=T.MathUtils.clamp(z+(['w','ArrowUp'].includes(e.key)?-.55:.55)*Math.cos(turn),16,54);render()}}
document.querySelector('#reset').onclick=()=>{z=home.distance;turn=home.turn;tilt=home.tilt;camera.fov=home.fov;onresize()}
scene.background=new T.Color(0x080709)
const cube=new T.BoxGeometry(),materials={ [0xffd861]:new T.MeshBasicMaterial({color:0xfdd867}), [0x0050a5]:new T.MeshBasicMaterial({color:0x0049a3}) }
for(const h of [0x080709,0x151018,0x231920,0x332530,0x544437])materials[h]=new T.MeshBasicMaterial({color:h})
function build(){
 if(!items)return
 clearDrops();cancelAnimationFrame(frame)
 const baskets=[]
 if(stock){
  stock.removeFromParent()
  stock.traverse(object=>{if(object.isInstancedMesh)object.dispose()})
 }
 stock=new T.Group();stage.add(stock)
 hangingStock=new T.Group();stock.add(hangingStock)
 const batches=new Map(),o=new T.Object3D(),wall=new T.Object3D()
 function add(g,m,parent){
 let key=g.uuid+m.uuid+parent.uuid
 if(!batches.has(key))batches.set(key,{g,m,parent,ms:[]})
 batches.get(key).ms.push(new T.Matrix4().multiplyMatrices(wall.matrix,o.matrix))
 }
 function box(x,y,z,w,h,d,color,parent=stock){
 o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.set(w,h,d);o.updateMatrix()
 add(cube,materials[color]??=paint(new T.MeshStandardMaterial({color})),parent)
 }
 const dark=0x354855,wood=0xa5b4bb,trim=0xcb9b59
 function place(i,x,y,z,w,h,d,up=false,parent=stock){
 const {obj,size:v}=items[i],height=up?v.z:v.y
 const k=Math.min(w/v.x,h/height,d/(up?v.y:v.z))
 o.position.set(x,y+height*k/2,z);o.scale.setScalar(k);o.rotation.set(up?Math.PI/2:0,0,0);o.updateMatrix()
 const base=o.matrix.clone()
 for(let mesh of obj.children[0].children){o.matrix.multiplyMatrices(base,mesh.matrixWorld);add(mesh.geometry,mesh.material,parent)}
 return height*k
 }
 const rnd=n=>Math.floor(Math.random()*n),deck=n=>Array.from({length:n},(_,i)=>i).sort(()=>Math.random()-.5)
 const tins=deck(10).map(i=>25+i),veg=deck(11).map(i=>12+i),drinks=[11,23,24].sort(()=>Math.random()-.5)

 box(0,-.055,0,2*halfW,.065,2*halfD,0x151018)
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)box((i+.5)*tile-halfW,-.025,(j+.5)*tile-halfD,tile-.002,.05,tile-.002,(i+j)%2?0xffd861:0x0050a5)
 function fixture(id,x,z,w,H,d,angle=0){
  const v=items[id].size
  const base=new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(w/v.x,H/v.y,d/v.z)).setPosition(x,H/2,z)
  for(const mesh of items[id].obj.children[0].children){
   o.matrix.multiplyMatrices(base,mesh.matrixWorld);add(mesh.geometry,mesh.material,stock)
  }
 }
 function stacks(x,y,z,width,rows,seed){
  const count=Math.round(width/.26),gap=width/count
  for(let i=0;i<count;i++){
   const id=tins[(seed+Math.floor(i/3))%10]
   let top=y
   for(let n=0;n<rows;n++)top+=place(id,x-width/2+gap*(i+.5),top,z,gap*.99,.126,.29)
  }
 }
 const order=deck(4).map(i=>[35,36,35,0][i])
 for(let i=0;i<4;i++){
  const x=-1.94+i*1.09
  fixture(order[i],x,-1.31,1.09,3.35,.83)
  box(x,3.36,-1.31,1.09,.04,.84,0x647885)
  for(let j=0;j<8;j++)place(drinks[i%3],x+(j-3.5)*.133,3.38,-1.04,.128,.32,.2)
 }
 stacks(1.06,3.38,-1.52,.52,6,0)
 for(let i=0;i<3;i++){
  const x=-1.97+i*1.17
  fixture([36,35,37][i],x,-.39,1.17,2.63,.92)
  box(x,2.635,-.39,1.17,.04,.94,0x647885)
  stacks(x,2.655,-.05,1.16,3,i+2)
 }
 fixture(1,1.19,-.32,1.06,2.84,.97,-.22)
 fixture(37,2.32,-1.25,1,2.14,.78,-.34)
 fixture(1,-2.99,-.67,.92,2.05,.9,.32)
 fixture(37,-1.96,.5,1.09,1.81,.78)
 fixture(36,-.87,.5,1.09,1.81,.78)
 stacks(-1.43,1.81,.72,2.14,3,3)
 fixture(37,-2.58,1.29,1.31,1.12,.72,.08)
 stacks(-2.58,1.12,1.29,1.24,4,1)
 fixture(1,.47,.65,1.31,2.24,.96,-.17)
 fixture(37,-.65,1.36,1.59,.82,.78)
 stacks(-.65,.82,1.54,1.56,4,5)
 const referenceBottleHeight=Math.max(...drinks.map(id=>{
  const {x,y,z}=items[id].size
  return Math.min(.128/x,.32/y,.2/z)*y
 }))
 const jarHeight=referenceBottleHeight*1.5
 // The model contains three jars. Allow room for the whole row to reach the target height.
 place(9,-.90,0,2.48,Infinity,jarHeight,Infinity)
 place(9,2.00,0,2.24,Infinity,jarHeight,Infinity)
 // Suspend Tuổi Thơ and its packet strips from the front rail.
 const signSize=items[5].size
 const signScale=Math.min(1.58/signSize.x,1.78/signSize.y,.7/signSize.z)
 const signTop=overhead.y-.27
 place(5,0,signTop-signSize.y*signScale,overhead.front,Infinity,signSize.y*signScale,Infinity,false,hangingStock)
 for(const x of [-.46,.46])box(x,overhead.y-.17,overhead.front,.024,.22,.024,0x231920,hangingStock)
 place(3,-3.21,0,2.58,2.223,1.56,1.092)
 place(4,3.22,0,1.58,2.2425,1.56,1.1115)
 for(const [j,x,z] of [[0,-2.98,1.98],[1,-2.36,2.04],[2,-1.61,2.12],[3,.65,1.61],[4,1.36,1.71]]){
  const type=[2,7,8,2,7][j],width=type===2?.51:.72
  const h=place(type,x,0,z,width,.39,width)
  const ids=j===2?[10]:[0,1,2].map(l=>veg[(j*3+l)%11])
  baskets.push(fillBasket(items,ids,type,x,z,h,stock))
 }
 for(let {g,m,ms,parent} of batches.values()){
 const inst=new T.InstancedMesh(g,m,ms.length);ms.forEach((v,i)=>inst.setMatrixAt(i,v));parent.add(inst)
 }
 let previous=performance.now(),elapsed=0
 function tick(now){
  const dt=Math.min(.08,(now-previous)/1000)
  previous=now;elapsed+=dt
  let moving=false
  for(const step of baskets)if(step(dt))moving=true
  if(!introPlaying)render()
  if(moving&&elapsed<7)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
}
document.querySelector('#shuffle').onclick=()=>{if(ready)build()}
Promise.all([Promise.all(names.map((name,i)=>i===6 && !showCharacter ? null : load(name,i))),loadMouth(),loadSignalPlacards()])
 .then(([assets])=>{
  items=assets
  build()
  stage.visible=true
  playStageIntro({
   scene,stage,mouth:mouthFrame,overhead,camera,
   setFrontDisplay(visible,raise){
    placards.visible=hangingStock.visible=visible
    placards.position.y=hangingStock.position.y=raise
   },
   capture(brightness){setRenderResolution(false,true);return drawPaper.snapshot(brightness)},
   draw(brightness){stageBrightness=brightness;render()},
   onStageReady(){ready=true;footer.style.visibility='visible'},
   finish(){introPlaying=false;render()}
  })
  document.querySelector('aside').remove()
 }).catch(e=>{console.error(e);document.querySelector('aside').textContent='Couldn’t load the products.'})






function hangPlacard(name,map,x,drop,width,height){
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=textureAnisotropy
 const y=overhead.y-drop
 const sign=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,alphaTest:.45,side:T.DoubleSide}))
 sign.name=name
 sign.position.set(x,y,overhead.front+.02)
 placards.add(sign)
 const cordLength=drop-height/2+.055
 const cable=new T.Mesh(new T.BoxGeometry(.025,cordLength,.025),new T.MeshBasicMaterial({color:0xa4805b}))
 cable.position.set(x,overhead.y-cordLength/2,overhead.front)
 placards.add(cable)
}

function starPlacard(text,x,drop,colour){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d');ctx.fillStyle=colour
 for(let i=0;i<32;i++){const r=i%2?88:127;ctx.lineTo(128+r*Math.cos(i*Math.PI/16),128+r*Math.sin(i*Math.PI/16))}
 ctx.fill()
 ctx.fillStyle='#2b180d';ctx.font='900 61px Arial';ctx.textAlign='center';ctx.fillText(text,128,149)
 hangPlacard(text,new T.CanvasTexture(c),x,drop,1.08,1.08)
}

async function loadSignalPlacards(){
 const textureLoader=new T.TextureLoader()
 const signals=[
  {name:'Need money',file:'need-money.png',x:1.57,drop:1.46,height:1.48},
  {name:'Too far',file:'too-far.png',x:2.81,drop:1.78,height:1.52},
  {name:'Sold out',file:'sold-out.png',x:4.08,drop:1.49,height:1.53}
 ]
 const textures=await Promise.all(signals.map(({file})=>textureLoader.loadAsync('./assets/signals/'+file)))
 signals.forEach(({name,x,drop,height},i)=>{
  const texture=textures[i]
  hangPlacard(name,texture,x,drop,height*texture.image.width/texture.image.height,height)
 })
}

starPlacard('SALE',-3.25,1.23,'#b7cb45')
starPlacard('0₫',-1.92,.94,'#ff832d')




