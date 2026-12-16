import * as T from 'three'
import * as C from 'cannon-es'
import {nutritionFor} from './nutrition.js'
const ray=new T.Raycaster(),world=new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:true})
world.defaultContactMaterial.friction=.54
world.defaultContactMaterial.restitution=.28
world.solver.iterations=14
function barrier(x,y,z,w,h,d){
 world.addBody(new C.Body({position:new C.Vec3(x,y,z),shape:new C.Box(new C.Vec3(w/2,h/2,d/2))}))
}
barrier(0,-.1,0,10,.2,7)
for(const side of [-1,1]){
 barrier(4.5*side,1,0,.2,2,7)
 barrier(0,1,3.18*side,10,2,.2)
}
barrier(-.75,1,0,5.3,2,3.55)
for(const [x,z] of [[-.90,2.48],[2.00,2.24]])barrier(x,.24,z,.98,.48,.34)
barrier(-2.29,.14,2.08,2,.28,.63)
barrier(1,.14,1.67,1.35,.28,.67)
const drops=[]
let frame=0
function remove(){
 const {node,body}=drops.shift()
 node.removeFromParent();world.removeBody(body)
}
export function clearDrops(){
 cancelAnimationFrame(frame);frame=0
 while(drops.length)remove()
}
const packs=new Map()
function choose(hit,items){
 const mesh=hit.object,g=mesh.geometry
 if(!mesh.isInstancedMesh){
  let a=mesh
  while(a){
   if(a.userData.goods){
    const source=a.userData.goods
    return {source,nutrition:nutritionFor(source.name)}
   }
   a=a.parent
  }
  return null
 }
 const id=g.userData.asset
 if(id===undefined)return null
 const entry=g.userData.parts.find(r=>hit.face.a<r.end)
 if(!entry)return null
 const src=entry.src
 const name=src.userData.name||src.name
 const part=id===9 ? [name,src.parent?.name].filter(Boolean).join(' ') : name
 const nutrition=nutritionFor(items[id].name,part,mesh.material.name)
 if(id>=35){
  if(!/^[A-Z!]+\s*\|/.test(name)||/^MOVE/.test(name))return null
  return {source:src,nutrition}
 }
 if(id===1){
  if(!/merchandise/i.test(src.name))return null
  const m=mesh.material
  if(!packs.has(m))packs.set(m,new T.Mesh(new T.BoxGeometry(.17,.27,.115),m))
  return {source:packs.get(m),nutrition}
 }
 if(id===9)return {source:src.parent?.parent ? src.parent : src,nutrition}
 if(id===5)return /sign|rail/i.test(name)?null:{source:src,nutrition}
 if(id===3&&/Baguette|Score/i.test(name))return {source:items[10].obj,nutrition}
 if(id===3||id===4)return {source:src,nutrition}
 if(id===0)return null
 return {source:items[id].obj,nutrition}
}

function isVisible(hit){
 for(let object=hit.object;object;object=object.parent)if(!object.visible)return false
 return true
}

export function clickDrop(e,camera,scene,stock,items,render,mouthFrame,showNutrition,canvas){
 if(!stock)return
 const bounds=canvas.getBoundingClientRect()
 const pointerX=(e.clientX-bounds.left)/bounds.width
 const pointerY=(e.clientY-bounds.top)/bounds.height
 ray.setFromCamera({x:pointerX*2-1,y:1-pointerY*2},camera)
 const hit=ray.intersectObjects([stock,...drops.map(drop=>drop.node)],true).find(isVisible)
 if(!hit)return
 const mouthHit=mouthFrame&&ray.intersectObject(mouthFrame,true)[0]
 if(mouthHit&&mouthHit.distance<hit.distance)return
 for(let object=hit.object;object && object!==stock;object=object.parent){
  if(object.userData.droppedNutrition){
   showNutrition(object.userData.droppedNutrition,object.children[0])
   return
  }
 }
 const choice=choose(hit,items)
 if(!choice)return
 const {source,nutrition}=choice
 showNutrition(nutrition,source)
 const copy=source.clone()
 copy.position.set(0,0,0)
 const sourceBounds=new T.Box3().setFromObject(copy,true),size=sourceBounds.getSize(new T.Vector3())
 if(!size.length())return
 copy.position.sub(sourceBounds.getCenter(new T.Vector3()))
 const node=new T.Group();node.add(copy)
 if(nutrition)node.userData.droppedNutrition=nutrition
 const scale=.39/Math.max(...size.toArray())
 node.scale.setScalar(scale);size.multiplyScalar(scale*.49)
 const round=/ca-chua|bi-do|toi|apple/.test(source.name)
 const shape=round?new C.Sphere(Math.min(size.x,size.y,size.z)):new C.Box(new C.Vec3(...size.toArray().map(v=>Math.max(.025,v))))
 const body=new C.Body({mass:.55,shape,linearDamping:.18,angularDamping:.45,sleepSpeedLimit:.13,sleepTimeLimit:.35})
 const forward=camera.getWorldDirection(new T.Vector3());forward.y=0;forward.normalize()
 const start=camera.position.clone().addScaledVector(forward,.78)
 start.set((pointerX-.5)*6,5.4,2.85)
 body.position.copy(start)
 body.velocity.set(forward.x*.3,0,forward.z*.24)
 body.quaternion.setFromEuler(.12,Math.atan2(-forward.x,-forward.z),Math.random()*.44-.22)
 body.angularVelocity.set(Math.random()*2-1,Math.random()-.5,Math.random()*2-1)
 node.position.copy(start);scene.add(node);world.addBody(body)
 drops.push({node,body})
 if(drops.length>45)remove()
 if(frame)return
 let prev=performance.now()
 function tick(now){
  world.step(1/90,Math.min(.08,(now-prev)/1000),8);prev=now
  let moving=false
  for(const {node,body} of drops){
   node.position.copy(body.position);node.quaternion.copy(body.quaternion)
   if(body.sleepState!==C.Body.SLEEPING)moving=true
  }
  render()
  frame=moving?requestAnimationFrame(tick):0
 }
 frame=requestAnimationFrame(tick)
}



