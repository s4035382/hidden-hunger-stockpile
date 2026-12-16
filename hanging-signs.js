import * as T from 'three'
import {palette} from './palette.js'
import {drawMarketPoster, fontReady} from './market-poster.js'

const range = (minimum, maximum) => minimum + Math.random() * (maximum - minimum)
const clamp = T.MathUtils.clamp
const artSize = 300
const overlap = (a,b,gap) =>
  Math.max(0, Math.min(a.right,b.right+gap)-Math.max(a.left,b.left-gap)) *
  Math.max(0, Math.min(a.bottom,b.bottom+gap)-Math.max(a.top,b.top-gap))

function thumbnailRenderer(renderer) {
  const target = new T.WebGLRenderTarget(artSize, artSize, {colorSpace: T.SRGBColorSpace})
  const preview = new T.Scene()
  preview.add(new T.HemisphereLight(0xfff8eb,0xb8a2a0,2.25))
  const light = new T.DirectionalLight(0xfff3db,2)
  light.position.set(-3,5,6)
  preview.add(light)
  const camera = new T.OrthographicCamera(-.72,.72,.72,-.72,.1,20)
  camera.position.set(2,1.35,5)
  camera.lookAt(0,0,0)
  const cache = new WeakMap()
  const pixels = new Uint8Array(artSize * artSize * 4)
  return source => {
    if (!source) return null
    if (cache.has(source)) return cache.get(source)
    const model = new T.Group()
    model.add(source.clone(true))
    const bounds = new T.Box3().setFromObject(model,true)
    const size = bounds.getSize(new T.Vector3())
    const extent = Math.max(size.x,size.y,size.z)
    if (!extent) return null
    const center = bounds.getCenter(new T.Vector3())
    model.scale.setScalar(1/extent)
    model.position.copy(center).multiplyScalar(-1/extent)
    preview.add(model)
    const previousTarget = renderer.getRenderTarget()
    const previousColor = renderer.getClearColor(new T.Color())
    const previousAlpha = renderer.getClearAlpha()
    try {
      renderer.setRenderTarget(target)
      renderer.setClearColor(0x000000,0)
      renderer.clear()
      renderer.render(preview,camera)
      renderer.readRenderTargetPixels(target,0,0,artSize,artSize,pixels)
    } finally {
      renderer.setRenderTarget(previousTarget)
      renderer.setClearColor(previousColor,previousAlpha)
      preview.remove(model)
    }

    let minX = artSize, maxX = -1, minY = artSize, maxY = -1
    for (let y=0;y<artSize;y++) {
      for (let x=0;x<artSize;x++) {
        if (pixels[(y*artSize+x)*4+3] <= 16) continue
        minX = Math.min(minX,x)
        maxX = Math.max(maxX,x)
        minY = Math.min(minY,y)
        maxY = Math.max(maxY,y)
      }
    }
    if (maxX < minX) return null
    const image = document.createElement('canvas')
    image.width = maxX-minX+1
    image.height = maxY-minY+1
    const context = image.getContext('2d')
    const cropped = context.createImageData(image.width,image.height)
    for (let y=0;y<image.height;y++) {
      const start = ((maxY-y)*artSize+minX)*4
      cropped.data.set(pixels.subarray(start,start+image.width*4),y*image.width*4)
    }
    context.putImageData(cropped,0,0)
    cache.set(source,image)
    return image
  }
}

function frontBounds(layer, artwork, anchor, drop) {
  const {clientWidth: viewWidth, clientHeight: viewHeight} = layer
  const width = Math.min(viewWidth*.31, artwork.width/artwork.height*viewHeight*.31, 232)
  const height = width*artwork.height/artwork.width
  const limit = Math.max(24,viewHeight*.84-height)
  const top = T.MathUtils.lerp(viewHeight*.065,limit,drop)
  const edge = width/2 + 11 + (top+height)*.075
  const center = clamp(anchor*viewWidth,edge,viewWidth-edge)
  return {width,height,center,top,bottom:top+height,left:center-width/2,right:center+width/2}
}

function foreground(layer, artwork, signs, index) {
  const occupied = signs.filter(sign=>sign.bounds && !sign.world).map(sign=>sign.bounds())
  // Leave more room to click directly on the counter.
  const counter = {left:layer.clientWidth*.36,right:layer.clientWidth*.64,top:layer.clientHeight*.56,bottom:layer.clientHeight*.77}
  let best
  for (let attempt=0;attempt<44;attempt++) {
    const anchor = Math.random()
    const drop = Math.random()
    const bounds = frontBounds(layer,artwork,anchor,drop)
    const score = occupied.reduce((sum, old)=>sum+overlap(bounds,old,13),0)+overlap(bounds,counter,0)*.55
    if (!best || score < best.score) best = {anchor,drop,score}
    if (!score) break
  }
  const bounds = ()=>frontBounds(layer,artwork,best.anchor,best.drop)
  const rig = document.createElement('div')
  rig.className = 'market-sign-rig'
  rig.dataset.layout = index + 1
  const wire = document.createElement('div')
  wire.className = 'market-sign-wire'
  artwork.className = 'market-sign-paper'
  rig.append(wire,artwork)
  layer.append(rig)
  function position(progress, swing) {
    const {width,height,center,top:restingY} = bounds()
    const top = T.MathUtils.lerp(-height,restingY,progress)
    rig.style.left = center+'px'
    rig.style.width = width+'px'
    rig.style.transform = 'translateX(-50%) rotate('+swing+'rad)'
    wire.style.height = Math.max(0,top+5)+'px'
    artwork.style.transform = 'translateY('+top+'px)'
  }
  return {position,bounds}
}

function inMouth(scene, mouth, artwork, signs) {
  if (!mouth) return null
  const width = artwork.width > artwork.height ? 3.75 : 2.55
  const height = width * artwork.height/artwork.width
  const occupied = signs.filter(sign=>sign.world).map(sign=>sign.bounds)
  let best
  for (let attempt=0;attempt<16;attempt++) {
    const x = (Math.random() < .5 ? -1 : 1) * range(1.9,5.35)
    const start = new T.Vector3(x,6.55,range(-4.4,1.3))
    const roof = new T.Raycaster(start,new T.Vector3(0,1,0),0,11).intersectObject(mouth,true)[0]
    if (!roof) continue
    const restingTop = Math.min(range(6.1,9.05),roof.point.y-.19)
    // Use -Y for the rectangle because higher objects are visually above lower ones.
    const bounds = {left:x-width/2,right:x+width/2,top:-restingTop,bottom:height-restingTop}
    const score = occupied.reduce((sum, old)=>sum+overlap(bounds,old,.27),0)
    if (!best || score < best.score) best = {roof,restingTop,bounds,score}
    if (!score) break
  }
  if (!best) return null
  const pivot = new T.Group()
  pivot.name = 'Hanging nutrition sign'
  pivot.position.copy(best.roof.point)
  pivot.position.y -= .025
  const map = new T.CanvasTexture(artwork)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const board = new T.Mesh(new T.PlaneGeometry(width,height), new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  board.rotation.y = pivot.position.x < 0 ? .09 : -.09
  const wire = new T.Mesh(new T.CylinderGeometry(.013,.013,1,5),new T.MeshBasicMaterial({color:palette.white}))
  wire.position.z = .013
  pivot.add(wire,board)
  scene.add(pivot)
  const length = Math.max(.16,pivot.position.y-best.restingTop)
  return {
    position(progress, swing) {
      const travel = T.MathUtils.lerp(-height*.55,length,progress)
      pivot.rotation.z = swing
      board.position.y = -travel-height/2
      wire.scale.y = Math.max(.001,travel+.055)
      wire.position.y = -wire.scale.y/2
    },
    world: true,
    bounds:best.bounds
  }
}

export function createHangingSigns({renderer,scene,getMouth,render,viewport}) {
  const style = document.createElement('style')
  style.textContent = `
    #market-signs {position:absolute;inset:0;overflow:hidden;z-index:2;pointer-events:none;}
    .market-sign-rig {position:absolute;top:0;transform-origin:50% 0;}
    .market-sign-wire {position:absolute;width:1.5px;left:50%;top:0;background:${palette.white};
      box-shadow:0 0 2px #352026;}
    .market-sign-paper {position:absolute;top:0;width:100%;height:auto;cursor:inherit;
      box-shadow:2px 5px 8px #120c12a6;}
    #market-sign-announcer {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}
  `
  document.head.append(style)
  const layer = document.createElement('div')
  layer.id = 'market-signs'
  layer.setAttribute('aria-hidden','true')
  const announcer = document.createElement('div')
  announcer.id = 'market-sign-announcer'
  announcer.setAttribute('role','status')
  viewport.append(layer)
  document.body.append(announcer)
  const thumbnail = thumbnailRenderer(renderer)
  const signs = []
  let frame = 0
  let availableLayouts = []

  function update(now) {
    frame = 0
    let skyMoving = false
    let worldMoving = false
    for (const sign of signs) {
      const elapsed = (now - sign.start)/1000
      if (elapsed >= 1.9) {
        if (!sign.settled) {
          sign.position(1,sign.angle)
          sign.settled = true
          worldMoving ||= sign.world
        }
        continue
      }
      const fall = clamp(elapsed/.46,0,1)
      const afterFall = Math.max(0,elapsed-.46)
      const rebound = .11 * Math.sin(afterFall*21) * Math.exp(-afterFall*5.6)
      const stable = sign.angle + sign.direction * (.23*Math.sin(afterFall*10)*Math.exp(-afterFall*2.9))
      sign.position(fall*fall+rebound,stable)
      skyMoving = true
      worldMoving ||= sign.world
    }
    if (worldMoving) render()
    if (skyMoving) frame = requestAnimationFrame(update)
  }

  window.addEventListener('resize',() => {
    for (const sign of signs) if (!sign.world && sign.settled) sign.position(1,sign.angle)
  })

  return async (entry, source) => {
    if (!entry) return
    if (!availableLayouts.length) availableLayouts = [0,1,2,3]
    const pick = Math.floor(Math.random()*availableLayouts.length)
    const [variant] = availableLayouts.splice(pick,1)
    const preferWorld = Math.random() < .5
    await fontReady
    const artwork = drawMarketPoster(variant,entry,thumbnail(source))
    const rig = (preferWorld && inMouth(scene,getMouth(),artwork,signs)) ||
      foreground(layer,artwork,signs,variant)
    const sign = {...rig, start:performance.now(), angle:range(-.072,.072), direction:Math.random() < .5 ? -1 : 1}
    signs.push(sign)
    sign.position(0,sign.angle)
    announcer.textContent = [entry.name, ...(entry.nutrients.length ? entry.nutrients : [entry.note])].join('. ')
    if (!frame) frame = requestAnimationFrame(update)
  }
}

