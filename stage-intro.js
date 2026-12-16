import * as T from 'three'

const vertical = new T.Vector3(0, 1, 0)
const segment = new T.CylinderGeometry(1, 1, 1, 8)
const cableMaterial = new T.MeshBasicMaterial({color: 0xd2ad80})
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

function stagePoster(capture, camera, ropes) {
  const overlay = document.createElement('div')
  overlay.id = 'stage-descent'
  overlay.setAttribute('aria-hidden','true')
  overlay.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;background:#080709;'
  let image
  const lines = ropes.map(() => {
    const line = document.createElement('div')
    line.style.cssText = 'position:absolute;left:0;top:0;height:1.6px;background:#a68b70;transform-origin:0 0;will-change:transform;'
    overlay.append(line)
    return line
  })
  document.body.append(overlay)
  const vector = new T.Vector3()
  const screen = point => {
    vector.copy(point).project(camera)
    return {x:(vector.x*.5+.5)*innerWidth,y:(.5-vector.y*.5)*innerHeight}
  }
  function draw(progress, opacity, seconds) {
    const offsetY = (progress-1)*(innerHeight+20)
    const hooks = ropes.map(({hook}) => screen(hook.getWorldPosition(new T.Vector3())))
    const pivotX = (hooks[0].x+hooks[1].x)/2
    const pivotY = (hooks[0].y+hooks[1].y)/2
    const smooth = T.MathUtils.smoothstep
    const sway = smooth(progress, 0, .24)*(1-smooth(progress, .53, 1))
    const swingTime = seconds*2*Math.PI
    const shiftX = Math.sin(swingTime*2.65)*Math.min(7,innerWidth*.012)*sway
    const angle = (Math.sin(swingTime*2.35+.72)*.017 + Math.sin(swingTime*4.7)*.004)*sway
    const cosine = Math.cos(angle), sine = Math.sin(angle)
    image.style.transformOrigin = `${pivotX}px ${pivotY}px`
    image.style.transform = `translate3d(${shiftX}px,${offsetY}px,0) rotate(${angle}rad)`
    overlay.style.opacity = opacity
    for (const [index,end] of hooks.entries()) {
      const start = screen(ropes[index].ceiling)
      const localX = end.x-pivotX, localY = end.y-pivotY
      const x = pivotX+localX*cosine-localY*sine+shiftX-start.x
      const y = pivotY+localX*sine+localY*cosine+offsetY-start.y
      lines[index].style.width = Math.hypot(x,y)+'px'
      lines[index].style.transform = `translate3d(${start.x}px,${start.y}px,0) rotate(${Math.atan2(y,x)}rad)`
    }
  }
  let progress = 0
  let opacity = 1
  let seconds = 0
  let resizeFrame = 0
  function refresh() {
    resizeFrame = 0
    image?.remove()
    image = capture()
    image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:inherit;will-change:transform;'
    overlay.prepend(image)
    draw(progress,opacity,seconds)
  }
  function onResize() {
    if (!resizeFrame) resizeFrame = requestAnimationFrame(refresh)
  }
  window.addEventListener('resize',onResize)
  refresh()
  return {
    draw(nextProgress, nextOpacity, nextSeconds) {
      progress = nextProgress
      opacity = nextOpacity
      seconds = nextSeconds
      draw(progress,opacity,seconds)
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

export function playStageIntro({scene, stage, mouth, overhead, camera, setFrontDisplay, capture, draw, finish}) {
  stage.updateMatrixWorld(true)
  const ropes = liftRopes(scene, stage, mouth)
  const rear = lampRail(stage, mouth, overhead, overhead.rear)
  const front = lampRail(stage, mouth, overhead, overhead.front)
  const smooth = T.MathUtils.smoothstep
  const mix = T.MathUtils.lerp
  const unlit = .68
  const duration = 3.7
  const descentEnds = 1.63
  const handoffEnds = 2.07

  function pose(seconds) {
    const rearDown = smooth(seconds, 2.16, 2.95)
    const frontDown = smooth(seconds, 2.42, 3.28)
    const rearLit = smooth(seconds, 2.95, 3.22)
    const frontLit = smooth(seconds, 3.28, duration)
    rear(rearDown, rearLit)
    const frontLift = front(frontDown, frontLit)
    setFrontDisplay(frontDown > 0, frontLift)
    return mix(unlit, 1, (rearLit + frontLit) / 2)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const brightness = pose(duration)
    ropes.forEach(({update}) => update())
    draw(brightness)
    finish()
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
  },camera,ropes)
  let showingPoster = true
  let previous
  let elapsed = 0
  function step(now) {
    // Keep both descents visible after a slow frame or a background-tab pause.
    const timestep = previous === undefined ? 0 : Math.min((now - previous) / 1000, .14)
    previous = now
    elapsed = Math.min(elapsed + timestep, duration)
    if (elapsed < handoffEnds) {
      const progress = smooth(elapsed, .06, descentEnds)
      const blend = smooth(elapsed, descentEnds+.11, handoffEnds)
      poster.draw(progress,1-blend,elapsed)
    } else {
      if (showingPoster) {
        poster.remove()
        showingPoster = false
      }
      draw(pose(elapsed))
    }
    if (elapsed < duration) requestAnimationFrame(step)
    else finish()
  }
  requestAnimationFrame(step)
}

