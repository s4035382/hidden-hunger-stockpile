import * as T from 'three'
import {palette} from './palette.js'

const vertical = new T.Vector3(0, 1, 0)
const segment = new T.CylinderGeometry(1, 1, 1, 8)
const cableMaterial = new T.MeshBasicMaterial({color: palette.white})
const lampCableMaterial = new T.MeshBasicMaterial({color: 0x816451})
const railMaterial = new T.MeshBasicMaterial({color: 0x151018})
const housingMaterial = new T.MeshBasicMaterial({color: 0x281e26})
const cube = new T.BoxGeometry()
const dimGlass = new T.Color(0x817873)
const brightGlass = new T.Color(0xfff5d7)

function makeBox(group, material, x, y, z, width, height, depth) {
  const part = new T.Mesh(cube, material)
  part.position.set(x, y, z)
  part.scale.set(width, height, depth)
  group.add(part)
}

function cable(group, material, radius) {
  const mesh = new T.Mesh(segment, material)
  mesh.scale.set(radius, 1, radius)
  group.add(mesh)
  return mesh
}

function connect(mesh, a, b) {
  const direction = new T.Vector3().subVectors(b, a)
  const length = direction.length()
  mesh.position.addVectors(a, b).multiplyScalar(.5)
  mesh.scale.y = Math.max(length, .001)
  mesh.quaternion.setFromUnitVectors(vertical, direction.normalize())
}

function liftRopes(scene, stage, mouth) {
  return [-1, 1].map(side => {
    const x = side * 4.15
    const start = new T.Vector3(x, 14.05, 17)
    const rim = new T.Raycaster(start, new T.Vector3(0, 0, -1)).intersectObject(mouth, true)[0]
    const attachment = rim ? rim.point.clone() : new T.Vector3(x, 14.05, 7.9)
    attachment.z += .045
    const hook = new T.Mesh(new T.TorusGeometry(.16, .042, 9, 24), cableMaterial)
    hook.position.copy(attachment)
    stage.add(hook)
    const rope = cable(scene, cableMaterial, .041)
    const ceiling = new T.Vector3(x + .38 * side, 62, attachment.z - 1)
    const endpoint = new T.Vector3()
    return {rope, hook, ceiling, update() {
      hook.getWorldPosition(endpoint)
      connect(rope, ceiling, endpoint)
    }}
  })
}

function descentProgress(time, start, end) {
  const t = T.MathUtils.clamp((time - start) / (end - start), 0, 1)
  const acceleration = .16
  const braking = .22
  const travel = 1 - (acceleration + braking) / 2
  // Ramp the speed at both ends, with an even descent through the middle.
  if (t < acceleration) return t * t / (2 * acceleration * travel)
  if (t > 1 - braking) return 1 - (1 - t) ** 2 / (2 * braking * travel)
  return (t - acceleration / 2) / travel
}

function stagePoster(capture, camera, ropes, viewport) {
  const overlay = document.createElement('div')
  overlay.id = 'stage-descent'
  overlay.setAttribute('aria-hidden','true')
  overlay.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1;background:${palette.black};`
  let image
  const lines = ropes.map(() => {
    const line = document.createElement('div')
    line.style.cssText = `position:absolute;left:0;top:0;height:1.6px;background:${palette.white};transform-origin:0 0;will-change:transform;`
    overlay.append(line)
    return line
  })
  viewport.append(overlay)
  const vector = new T.Vector3()
  const screen = point => {
    vector.copy(point).project(camera)
    return {x:(vector.x*.5+.5)*viewport.clientWidth,y:(.5-vector.y*.5)*viewport.clientHeight}
  }
  function draw(progress, opacity) {
    const offsetY = (progress-1)*(viewport.clientHeight+20)
    image.style.transform = `translate3d(0,${offsetY}px,0)`
    overlay.style.opacity = opacity
    for (const [index,{hook,ceiling}] of ropes.entries()) {
      const end = screen(hook.getWorldPosition(new T.Vector3()))
      const start = screen(ceiling)
      const x = end.x-start.x
      const y = end.y+offsetY-start.y
      lines[index].style.width = Math.hypot(x,y)+'px'
      lines[index].style.transform = `translate3d(${start.x}px,${start.y}px,0) rotate(${Math.atan2(y,x)}rad)`
    }
  }
  let progress = 0
  let opacity = 1
  let resizeFrame = 0
  function refresh() {
    resizeFrame = 0
    image?.remove()
    image = capture()
    image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:inherit;will-change:transform;'
    overlay.prepend(image)
    draw(progress,opacity)
  }
  function onResize() {
    if (!resizeFrame) resizeFrame = requestAnimationFrame(refresh)
  }
  window.addEventListener('resize',onResize)
  refresh()
  return {
    draw(nextProgress, nextOpacity) {
      progress = nextProgress
      opacity = nextOpacity
      draw(progress,opacity)
    },
    remove() {
      window.removeEventListener('resize',onResize)
      cancelAnimationFrame(resizeFrame)
      overlay.remove()
    }
  }
}

function lampRail(stage, mouth, overhead, depth) {
  const rig = new T.Group()
  rig.name = depth === overhead.front ? 'Front light rail' : 'Rear light rail'
  rig.position.set(0, overhead.y, depth)
  stage.add(rig)
  const tubeMaterial = new T.MeshBasicMaterial({color: dimGlass})
  makeBox(rig, railMaterial, 0, .17, 0, 8.68, .055, .06)
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.72
    makeBox(rig, housingMaterial, x, 0, 0, 1.63, .105, .19)
    makeBox(rig, tubeMaterial, x, -.056, .07, 1.51, .061, .07)
    for (const offset of [-.61, .61]) {
      makeBox(rig, railMaterial, x + offset, .13, 0, .014, .25, .013)
    }
  }
  const anchors = [-3.45, 3.45].map(x => {
    const mount = new T.Vector3(x, overhead.y + .17, depth)
    const roof = new T.Raycaster(mount, vertical).intersectObject(mouth, true)[0]
    const ceiling = roof?.point.clone() ?? mount.clone().addScaledVector(vertical, 2)
    return {wire: cable(stage, lampCableMaterial, .027), ceiling, endpoint: mount.clone()}
  })
  const spot = new T.PointLight(0xfff5df, 0, 12)
  stage.add(spot)
  spot.position.set(0, overhead.y-.22, depth+.12)
  return (progress, lit) => {
    const ceilingClearance = Math.min(...anchors.map(({ceiling}) => ceiling.y - overhead.y - .32))
    const raise = Math.max(.3, Math.min(3.3, ceilingClearance)) * (1 - progress)
    rig.position.y = overhead.y + raise
    spot.position.y = rig.position.y-.22
    rig.visible = progress > 0
    for (const {wire, ceiling, endpoint} of anchors) {
      wire.visible = rig.visible
      endpoint.y = rig.position.y + .17
      connect(wire, ceiling, endpoint)
    }
    spot.intensity = 27 * lit
    tubeMaterial.color.lerpColors(dimGlass, brightGlass, lit)
    return raise
  }
}

export function playStageIntro({scene, stage, mouth, overhead, camera, viewport, setFrontDisplay, capture, draw, begin, onStageReady, finish}) {
  stage.updateMatrixWorld(true)
  const ropes = liftRopes(scene, stage, mouth)
  const rear = lampRail(stage, mouth, overhead, overhead.rear)
  const front = lampRail(stage, mouth, overhead, overhead.front)
  const smooth = T.MathUtils.smoothstep
  const mix = T.MathUtils.lerp
  const unlit = .68
  const duration = 2.85
  const descentEnds = 1.19
  const handoffEnds = 1.34

  function pose(seconds) {
    const rearDown = smooth(seconds, 1.47, 2.12)
    const frontDown = smooth(seconds, 1.73, 2.48)
    const rearLit = smooth(seconds, 2.12, 2.37)
    const frontLit = smooth(seconds, 2.48, duration)
    rear(rearDown, rearLit)
    const frontLift = front(frontDown, frontLit)
    setFrontDisplay(frontDown > 0, frontLift)
    return mix(unlit, 1, (rearLit + frontLit) / 2)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const brightness = pose(duration)
    ropes.forEach(({update}) => update())
    draw(brightness)
    begin(()=>{
      onStageReady()
      finish()
    })
    return
  }
  pose(0)
  ropes.forEach(({update}) => update())
  const poster = stagePoster(() => {
    ropes.forEach(({rope}) => {rope.visible=false})
    const image = capture(unlit)
    ropes.forEach(({rope}) => {rope.visible=true})
    // Paint the parked 3D frame before the descent starts. The overlay can then
    // fade out on top of the exact same framing before either light moves.
    draw(unlit)
    return image
  },camera,ropes,viewport)
  let showingPoster = true
  let previous
  let elapsed = 0
  function step(now) {
    // Keep both descents visible after a slow frame or a background-tab pause.
    const timestep = previous === undefined ? 0 : Math.min((now - previous) / 1000, .14)
    previous = now
    elapsed = Math.min(elapsed + timestep, duration)
    if (elapsed < handoffEnds) {
      const progress = descentProgress(elapsed,.05,descentEnds)
      const blend = smooth(elapsed,descentEnds,handoffEnds)
      poster.draw(progress,1-blend)
    } else if (showingPoster) {
      // The parked view is already rendered, so input can start at the handoff.
      poster.remove()
      showingPoster = false
      onStageReady()
    } else {
      draw(pose(elapsed))
    }
    if (elapsed < duration) requestAnimationFrame(step)
    else finish()
  }
  begin(()=>requestAnimationFrame(step))
}

