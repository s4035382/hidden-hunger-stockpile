import * as T from 'three'
import {palette} from './palette.js'

const pennants = Array.from({length:40},()=>'<i></i>').join('')

export function createTheatreUI() {
  document.body.innerHTML = `
    <style>
      :root {--ink:${palette.black};--red:${palette.red};--blue:${palette.blue};
        --yellow:${palette.yellow};--white:${palette.white};
        --top:clamp(61px,10.5dvh,104px);--bottom:66px;--side:clamp(8px,1.55vw,24px);}
      * {box-sizing:border-box}
      body {margin:0;background:var(--red);color:var(--white);font:13px Arial,sans-serif;overflow:hidden;}
      #theatre-view {position:fixed;inset:var(--top) var(--side) var(--bottom);background:var(--ink);overflow:hidden;
        border-inline:1px solid var(--yellow);}
      #theatre-view > canvas {display:block;touch-action:none;cursor:grab;}
      #theatre-view > canvas:active {cursor:grabbing}
      #theatre-mast {position:fixed;inset:0 0 auto;height:var(--top);overflow:hidden;background:var(--red);}
      .pennants {position:absolute;z-index:3;left:var(--side);right:var(--side);display:flex;overflow:hidden;
        pointer-events:none;border-block:1px solid var(--yellow);gap:1px;background:var(--red)}
      .pennants i {height:clamp(7px,1.35dvh,14px);flex:1;background:var(--blue);clip-path:polygon(0 0,100% 0,50% 100%);}
      .pennants i:nth-child(even) {background:var(--yellow);}
      .pennants i:nth-child(4n) {background:var(--white);}
      #theatre-mast .pennants {bottom:0;}
      #theatre-footer .pennants {top:0;rotate:180deg;}
      #theatre-controls {position:absolute;z-index:3;top:0;left:calc(50% - 20px);width:40px;height:62px;
        pointer-events:none;--title-delay:9.9s;--title-shift:clamp(48px,9vw,104px);}
      #theatre-controls.started {animation:make-room .9s ease var(--title-delay) both;}
      @keyframes make-room {to {transform:translateX(calc(-1 * var(--title-shift)))}}
      .hanging-control {height:100%;position:relative;display:grid;align-items:end;justify-items:center;
        padding-bottom:6px;visibility:hidden;}
      #theatre-controls.started .hanging-control {visibility:visible;animation:lower-control .72s cubic-bezier(.32,.03,.31,1) both;}
      #theatre-controls.started .hanging-title {animation-duration:.92s;animation-delay:var(--title-delay);}
      .hanging-title {position:absolute;left:calc(100% + 5px);top:0;width:max-content;padding-bottom:13px;}
      #theatre-controls.started .hanging-reload {animation-delay:.34s;}
      @keyframes lower-control {from {transform:translateY(-110%)} to {transform:translateY(0)}}
      .hanging-control::before,.hanging-title::after {content:"";position:absolute;top:0;bottom:38px;
        width:1px;background:var(--white);pointer-events:none;}
      .hanging-title::before {left:25%;bottom:34px}
      .hanging-title::after {right:25%;bottom:34px}
      #reload-stage {pointer-events:auto;z-index:1;position:relative;
        display:grid;place-items:center;width:40px;height:40px;padding:2px;border:0;background:transparent;
        color:var(--white);cursor:pointer;border-radius:50%;transition:scale .15s;filter:drop-shadow(0 2px 3px #1E1E1C);}
      #reload-stage:hover {scale:1.1}
      #reload-stage:active {scale:.92}
      #reload-stage:focus-visible,footer button:focus-visible {outline:2px solid var(--yellow);outline-offset:2px}
      #reload-stage canvas {width:36px;height:36px;pointer-events:none;
        filter:drop-shadow(0 0 .7px var(--white));}
      .hanging-title span {position:relative;z-index:1;white-space:nowrap;
        color:var(--white);background:var(--ink);border:1px solid var(--white);
        padding:4px 9px 5px;border-radius:4px;font:clamp(12px,3.1vw,17px)/1.08 "Bellagia Display",Georgia,serif;
        text-align:center;}
      #theatre-footer {position:fixed;inset:auto 0 0;height:var(--bottom);background:var(--red);color:var(--white);
        display:flex;align-items:center;gap:10px;padding:21px 3vw 6px;}
      #theatre-footer b {letter-spacing:.12em;font-size:11px;}
      #theatre-footer span {margin-right:auto;color:var(--white);font-size:12px;}
      #theatre-footer[data-waiting] > :not(.pennants) {visibility:hidden;}
      #theatre-footer button {background:var(--ink);color:var(--white);border:1px solid var(--yellow);
        border-radius:3px;padding:7px 10px;cursor:pointer;}
      #theatre-footer button:hover {background:var(--blue)}
      #stockpile-loading {position:absolute;z-index:2;inset:46% 0 auto;text-align:center;color:var(--white);}
      @media(max-width:650px) {
        :root {--bottom:76px;--top:74px}
        #theatre-controls {--title-shift:clamp(36px,12vw,60px)}
        #theatre-footer b {display:none;}
        #theatre-footer span {font-size:11px;}
        #theatre-footer button {max-width:66px;}
        .pennants i:nth-child(n+27) {display:none;}
      }
      @media(prefers-reduced-motion:reduce) {
        #theatre-controls.started {animation:none;transform:translateX(calc(-1 * var(--title-shift)));}
        #theatre-controls.started .hanging-control {animation:none;}
        #reload-stage {transition:none;}
      }
    </style>
    <header id="theatre-mast" aria-hidden="true">
      <div class="pennants">${pennants}</div>
    </header>
    <main id="theatre-view" aria-label="Hidden Hunger 3D stage">
      <div id="theatre-controls">
        <div class="hanging-control hanging-reload"><button id="reload-stage" type="button" aria-label="Reload the stage" title="Reload the stage"></button></div>
        <div class="hanging-control hanging-title"><span>To the Hunger We Cannot See</span></div>
      </div>
      <aside id="stockpile-loading">Stocking the shelves…</aside>
    </main>
    <footer id="theatre-footer" data-waiting>
      <div class="pennants" aria-hidden="true">${pennants}</div>
      <b>HIDDEN HUNGER</b><span id="stage-instructions">Click food to drop it · Drag to look around · Scroll to zoom · ↑ ↓ to move</span>
      <button id="reset" type="button">Reset view</button><button id="shuffle" type="button">Shuffle</button>
    </footer>
  `
  const reload = document.querySelector('#reload-stage')
  reload.addEventListener('click',()=>location.reload())
  return {
    viewport:document.querySelector('#theatre-view'),
    footer:document.querySelector('#theatre-footer'),
    start(){document.querySelector('#theatre-controls').classList.add('started')},
    async loadReload(loader) {
      const {scene: model} = await loader.loadAsync('./assets/reload-button.glb')
      const scene = new T.Scene()
      const bounds = new T.Box3().setFromObject(model,true)
      const size = bounds.getSize(new T.Vector3())
      const center = bounds.getCenter(new T.Vector3())
      const scale = 1.72/Math.max(size.x,size.y,size.z)
      model.scale.setScalar(scale)
      model.position.copy(center).multiplyScalar(-scale)
      // The GLB rests in the XZ plane. Turn its front toward the camera.
      const face = new T.Group()
      face.rotation.x = Math.PI/2
      face.add(model)
      const assembly = new T.Group()
      assembly.add(face)
      scene.add(assembly,new T.HemisphereLight(0xffffff,0xe3b58d,2.3))
      const key = new T.DirectionalLight(0xffffff,2.1)
      key.position.set(-3,3,5)
      scene.add(key)
      const camera = new T.OrthographicCamera(-1,1,1,-1,.1,12)
      camera.position.z = 4
      const renderer = new T.WebGLRenderer({alpha:true,antialias:true})
      renderer.setClearColor(0x000000,0)
      renderer.setPixelRatio(Math.min(devicePixelRatio,2))
      renderer.setSize(36,36,false)
      renderer.domElement.setAttribute('aria-hidden','true')
      reload.append(renderer.domElement)
      const draw = active => {
        assembly.rotation.set(.13,active?-.65:-.3,active?.12:0)
        renderer.render(scene,camera)
      }
      reload.addEventListener('pointerenter',()=>draw(true))
      reload.addEventListener('pointerleave',()=>draw(false))
      reload.addEventListener('focus',()=>draw(true))
      reload.addEventListener('blur',()=>draw(false))
      draw(false)
    }
  }
}
