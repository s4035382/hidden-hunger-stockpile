import * as C from 'cannon-es'
import * as T from 'three'

// Local units are decimetres so the small vegetables remain stable.
export function fillBasket(items,ids,container,x,z,h,parent){
 const world=new C.World({gravity:new C.Vec3(0,-58,0),allowSleep:true})
 world.defaultContactMaterial.friction=.58
 world.defaultContactMaterial.restitution=.055
 world.solver.iterations=14
 const box=container===2, H=h*10
 const {size}=items[container], W=H*size.x/size.y/2,D=H*size.z/size.y/2
 const base=new C.Body({mass:0})
 base.addShape(new C.Box(new C.Vec3(W,.15,D)),new C.Vec3(0,box?.12:.01,0))
 const sides=box?4:14
 for(let i=0;i<sides;i++){
  const a=i*Math.PI*2/sides,r=box?(i%2?W:D):W
  const q=new C.Quaternion()
  q.setFromEuler(box?0:.29,a,0,'YXZ')
  const dist=r-(box?.10:container===8?.49:.56)
  base.addShape(new C.Box(new C.Vec3(box?Math.max(W,D):.91,H*.53,.105)),new C.Vec3(Math.sin(a)*dist,H*.49,Math.cos(a)*dist),q)
 }
 world.addBody(base)
 const parts=[]
 const countPerBasket=container===7?24:12
 for(let n=0;n<countPerBasket;n++){
  const id=ids[n%ids.length],{obj,size:v}=items[id]
  const node=obj.clone(),bread=id===10
  const k=(.93+Math.random()*.12)*(bread?.31:Math.min(.139/Math.max(v.x,v.z),.253/v.y))
  node.userData.goods=items[id].obj;node.scale.setScalar(k);parent.add(node)
  const body=new C.Body({mass:1,linearDamping:.38,angularDamping:.66,sleepSpeedLimit:.18,sleepTimeLimit:.38})
  const r=bread?.686:Math.min(Math.max(v.x,v.z),v.y)*k*4.85
  const half=Math.max(0,(bread?v.x:v.y)*k*5-r)
  const count=half<.12?1:Math.ceil(half/r)+1
  for(let j=0;j<count;j++){
   let offset=count===1?0:half*(2*j/(count-1)-1)
   body.addShape(new C.Sphere(r),new C.Vec3(bread?offset:0,bread?0:offset,0))
  }
  const a=n%4*Math.PI/2+Math.PI/4+Math.floor(n/4)*.24
  body.position.set(bread?0:1.22*Math.cos(a),H+2.4+(bread?Math.floor(n/2)*1.82:Math.floor(n/4)*3.1)+Math.random()*.45,bread?(n%2?-.89:.89):1.15*Math.sin(a))
  body.quaternion.setFromEuler(Math.random()*.48-.24,bread?Math.random()*.35-.175:Math.random()*6,Math.random()*.46-.23)
  body.angularVelocity.set(Math.random()-.5,Math.random()*2-1,Math.random()-.5)
  world.addBody(body);parts.push({node,body})
 }
 return dt=>{
  world.step(1/90,dt,8)
  for(const {node,body} of parts){
   const p=body.position
   // Spilled pieces should not reappear below the lip in the wide view.
   node.visible=p.y>-3
   node.position.set(x+p.x*.1,p.y*.1,z+p.z*.1)
   node.quaternion.copy(body.quaternion)
  }
  return parts.some(p=>p.body.sleepState!==C.Body.SLEEPING)
 }
}




