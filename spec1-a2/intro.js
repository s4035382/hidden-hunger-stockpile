// SVG motion adapts the timing ideas from https://renickbell.net/doku.php?id=p5js-animation
const PUPPET_LAYOUT = {
  design: { width: 1920, height: 1080 },
  source: { width: 2538, height: 2465, visibleBottom: 2164 },
  logo: { centerX: 960, y: 182, width: 664 },
  suspension: [{ x: 666, y: 396 }, { x: 1871, y: 396 }],
  end: { x: 1269, baselineY: 508, fontSize: 104 },
  button: { width: 170, height: 60, gapBelowLogo: 118, radius: 4, fontSize: 29 }
};

const APPLE_LAYOUT = {
  source: { width: 1225, height: 1376 },
  cognitive: {
    x: 410, y: 340, width: 350, centerX: 585, centerY: 537,
    attach: [{ x: 380, y: 185 }, { x: 850, y: 185 }],
    stringStart: [{ x: 520, y: 78 }, { x: 650, y: 78 }]
  },
  structural: {
    x: 1160, y: 340, width: 350, centerX: 1335, centerY: 537,
    attach: [{ x: 380, y: 185 }, { x: 850, y: 185 }],
    stringStart: [{ x: 1270, y: 78 }, { x: 1400, y: 78 }]
  },
  entranceOffset: -430,
  swingWidthFraction: 0.09,
  swingFrequency: 1 / 2.75,
  swingDamping: 1.8,
  tiltDegrees: 2
};

const PREVIEW_LAYOUT = {
  cognitive: { info: "What if feeling full doesn't mean being nourished?" },
  structural: { info: "What if nutritious food is simply out of reach?" },
  info: { x: 610, y: 840, width: 560, height: 62 },
  next: { x: 1188, y: 840, width: 105, height: 62 },
  entranceOffset: 190,
  stringBottom: 1004
};
const MINI_LOGO = { centerX: 960, y: 144, width: 198 };

const INTRO_TIMING = {
  minimumLoadingMs: 1050, fullLoadingHoldMs: 420, loadingFadeMs: 620,
  entranceMs: 1500, settleMs: 550, bouncePx: 26, endFadeMs: 720,
  buttonFadeMs: 650, buttonHoverMs: 280, logoExitMs: 1250,
  logoExitSettleMs: 420, appleEntranceMs: 1250, appleSettleMs: 500,
  previewMs: 520, previewExitMs: 420, handMs: 380
};

const REQUIRED_ASSETS = [
  "assets/pattern_bg.png", "assets/frame_decor.png", "assets/logo_title.png",
  "assets/apple_cognitive.png", "assets/apple_structure.png", "assets/hand edited_black.png"
];

const puppet = document.querySelector("#puppet");
const logo = document.querySelector(".puppet-image");
const mainLines = [...document.querySelectorAll(".suspension .main-string")];
const stageBounds = document.querySelector("#stage-clip rect");
const endWord = document.querySelector(".end-word");
const miniLogo = document.querySelector(".mini-puppet-image");
const miniEnd = document.querySelector(".mini-end-word");
const miniGroup = document.querySelector("#mini-puppet");
const miniLines = [...document.querySelectorAll(".mini-suspension .main-string")];
const exploreButton = document.querySelector(".explore-button");
const counter = document.querySelector("#loading-count");
const theatre = document.querySelector(".theatre");
const selectionScene = document.querySelector("#selection-scene");
const artwork = document.querySelector(".artwork");
const pillarAStage = document.querySelector("#pillar-a-stage");
const cognitiveHash = "#cognitive";
const structuralHash = "#structural";
const appleHits = [...document.querySelectorAll(".apple-hit")];
const previewControls = document.querySelector(".preview-controls");
const previewInfos = [...document.querySelectorAll(".preview-info")];
const previewNexts = [...document.querySelectorAll(".preview-next")];
const logoScale = PUPPET_LAYOUT.logo.width / PUPPET_LAYOUT.source.width;
const logoLeft = PUPPET_LAYOUT.logo.centerX - PUPPET_LAYOUT.logo.width / 2;

let sceneState = "landing";
let selectedKind = null;
let hoveredKind = null;
const pendulums = {
  cognitive: { active: false, start: 0, residual: 0, residualVelocity: 0 },
  structural: { active: false, start: 0, residual: 0, residualVelocity: 0 }
};
let appleOffsets = { cognitive: APPLE_LAYOUT.entranceOffset, structural: APPLE_LAYOUT.entranceOffset };
let handProgress = { cognitive: 0, structural: 0 };

function sourcePoint(x, y) {
  return { x: logoLeft + x * logoScale, y: PUPPET_LAYOUT.logo.y + y * logoScale };
}

function configureMainLogo() {
  logo.setAttribute("x", logoLeft);
  logo.setAttribute("y", PUPPET_LAYOUT.logo.y);
  logo.setAttribute("width", PUPPET_LAYOUT.logo.width);
  logo.setAttribute("height", PUPPET_LAYOUT.source.height * logoScale);
  const endPosition = sourcePoint(PUPPET_LAYOUT.end.x, PUPPET_LAYOUT.end.baselineY);
  endWord.setAttribute("x", endPosition.x);
  endWord.setAttribute("y", endPosition.y);
  endWord.style.fontSize = `${PUPPET_LAYOUT.end.fontSize * logoScale}px`;
  endWord.style.setProperty("--end-fade-ms", `${INTRO_TIMING.endFadeMs}ms`);
}

function configureMiniLogo() {
  const miniScale = MINI_LOGO.width / PUPPET_LAYOUT.source.width;
  miniLogo.setAttribute("x", MINI_LOGO.centerX - MINI_LOGO.width / 2);
  miniLogo.setAttribute("y", MINI_LOGO.y);
  miniLogo.setAttribute("width", MINI_LOGO.width);
  miniLogo.setAttribute("height", PUPPET_LAYOUT.source.height * miniScale);
  const miniLeft = MINI_LOGO.centerX - MINI_LOGO.width / 2;
  miniEnd.setAttribute("x", miniLeft + PUPPET_LAYOUT.end.x * miniScale);
  miniEnd.setAttribute("y", MINI_LOGO.y + PUPPET_LAYOUT.end.baselineY * miniScale);
  miniEnd.style.fontSize = `${PUPPET_LAYOUT.end.fontSize * miniScale}px`;
}

function configureExploreButton() {
  const button = PUPPET_LAYOUT.button;
  const buttonY = sourcePoint(0, PUPPET_LAYOUT.source.visibleBottom).y + button.gapBelowLogo + button.height / 2;
  exploreButton.style.left = `${PUPPET_LAYOUT.logo.centerX / 19.2}%`;
  exploreButton.style.top = `${buttonY / 10.8}%`;
  exploreButton.style.width = `${button.width / 19.2}%`;
  exploreButton.style.height = `${button.height / 10.8}%`;
  exploreButton.style.setProperty("--button-font-size", `${button.fontSize / 19.2}cqw`);
  exploreButton.style.setProperty("--button-radius", `${button.radius}px`);
  exploreButton.style.setProperty("--button-fade-ms", `${INTRO_TIMING.buttonFadeMs}ms`);
  exploreButton.style.setProperty("--button-hover-ms", `${INTRO_TIMING.buttonHoverMs}ms`);
}

function configureAppleHit(kind, layout) {
  const hit = document.querySelector(`.apple-hit[data-kind="${kind}"]`);
  hit.setAttribute("x", layout.x);
  hit.setAttribute("y", layout.y);
  hit.setAttribute("width", layout.width);
  hit.setAttribute("height", layout.width * APPLE_LAYOUT.source.height / APPLE_LAYOUT.source.width);
}

function configureApple(kind) {
  const layout = APPLE_LAYOUT[kind];
  const image = document.querySelector(`.apple-puppet[data-kind="${kind}"] image`);
  image.setAttribute("x", layout.x);
  image.setAttribute("y", layout.y);
  image.setAttribute("width", layout.width);
  image.setAttribute("height", layout.width * APPLE_LAYOUT.source.height / APPLE_LAYOUT.source.width);
  configureAppleHit(kind, layout);
  configureHand(kind);
}

function configureHand(kind) {
  const hand = document.querySelector(`.hand-puppet[data-kind="${kind}"] image`);
  hand.setAttribute("x", 0);
  hand.setAttribute("y", 260);
  hand.setAttribute("width", 480);
  hand.setAttribute("height", 720);
  hand.style.transform = kind === "structural" ? "scaleX(-1)" : "";
  hand.style.transformBox = "fill-box";
  hand.style.transformOrigin = "center";
  setHand(kind, 0);
}

function configureLayout() {
  configureMainLogo();
  configureMiniLogo();
  configureExploreButton();
  ["cognitive", "structural"].forEach(configureApple);
  configurePanels();
}

function configurePanels() {
  const panelStyle = (element, rect) => {
    element.style.setProperty("--panel-x", `${rect.x / 19.2}%`);
    element.style.setProperty("--panel-y", `${rect.y / 10.8}%`);
    element.style.setProperty("--panel-width", `${rect.width / 19.2}%`);
    element.style.setProperty("--panel-height", `${rect.height / 10.8}%`);
  };
  previewInfos.forEach((panel) => panelStyle(panel, PREVIEW_LAYOUT.info));
  previewNexts.forEach((button) => panelStyle(button, PREVIEW_LAYOUT.next));
}

function designRect(element) {
  const theatreRect = theatre.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  return {
    x: (rect.left - theatreRect.left) * PUPPET_LAYOUT.design.width / theatreRect.width,
    y: (rect.top - theatreRect.top) * PUPPET_LAYOUT.design.height / theatreRect.height,
    width: rect.width * PUPPET_LAYOUT.design.width / theatreRect.width,
    height: rect.height * PUPPET_LAYOUT.design.height / theatreRect.height
  };
}

function setEndOffset(offsetY) {
  endWord.setAttribute("transform", `translate(0 ${offsetY})`);
}

function placePuppet(offsetY) {
  puppet.setAttribute("transform", `translate(0 ${offsetY})`);
  setEndOffset(offsetY);
  const stageTop = stageBounds.y.baseVal.value;
  mainLines.forEach((line, index) => {
    const point = sourcePoint(PUPPET_LAYOUT.suspension[index].x, PUPPET_LAYOUT.suspension[index].y);
    const bottom = point.y + offsetY;
    line.setAttribute("x1", point.x);
    line.setAttribute("y1", stageTop);
    line.setAttribute("x2", point.x);
    line.setAttribute("y2", bottom);
    line.style.visibility = bottom > stageTop ? "visible" : "hidden";
  });
}

function transformPoint(layout, point, angle, offsetY) {
  const scale = layout.width / APPLE_LAYOUT.source.width;
  const localX = layout.x + point.x * scale;
  const localY = layout.y + point.y * scale;
  const radians = angle * Math.PI / 180;
  const dx = localX - layout.centerX;
  const dy = localY - layout.centerY;
  return {
    x: layout.centerX + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: layout.centerY + dx * Math.sin(radians) + dy * Math.cos(radians) + offsetY
  };
}

function setAppleTransform(kind, offsetY, swing = 0) {
  const layout = APPLE_LAYOUT[kind];
  const group = document.querySelector(`.apple-puppet[data-kind="${kind}"]`);
  const ropeLength = layout.centerY - stageBounds.y.baseVal.value;
  const dx = ropeLength * Math.sin(swing);
  const dy = ropeLength * (1 - Math.cos(swing));
  const amplitude = Math.asin(layout.width * APPLE_LAYOUT.swingWidthFraction / ropeLength);
  const tilt = swing / amplitude * APPLE_LAYOUT.tiltDegrees;
  group.setAttribute("transform", `translate(${layout.centerX + dx} ${layout.centerY + offsetY + dy}) rotate(${tilt}) translate(${-layout.centerX} ${-layout.centerY})`);
  updateAppleStrings(kind, layout, tilt, offsetY + dy, dx);
}

function updateAppleStrings(kind, layout, tilt, offsetY, dx) {
  const strings = document.querySelector(`.apple-strings[data-kind="${kind}"]`);
  const stageTop = stageBounds.y.baseVal.value;
  const lines = [...strings.querySelectorAll("line")];
  lines.forEach((line, index) => {
    const start = layout.stringStart[index];
    const end = transformPoint(layout, layout.attach[index], tilt, offsetY);
    end.x += dx;
    line.setAttribute("x1", start.x);
    line.setAttribute("y1", stageTop);
    line.setAttribute("x2", end.x);
    line.setAttribute("y2", end.y);
    line.style.visibility = end.y > stageTop ? "visible" : "hidden";
  });
}

function setHand(kind, progress) {
  const group = document.querySelector(`.hand-puppet[data-kind="${kind}"]`);
  const rest = kind === "cognitive" ? -80 : 210;
  const reach = kind === "cognitive" ? 30 : 125;
  const x = rest + (reach - rest) * progress;
  const rotation = 90;
  const structuralMirror = kind === "structural" ? " scale(1 -1)" : "";
  group.setAttribute("transform", `translate(${x} 0) rotate(${rotation} 240 620)${structuralMirror}`);
}

function samplePendulum(kind, time) {
  const state = pendulums[kind];
  const layout = APPLE_LAYOUT[kind];
  const amplitude = pendulumAmplitude(layout);
  const frequency = 2 * Math.PI * APPLE_LAYOUT.swingFrequency;
  const phase = frequency * time + (kind === "structural" ? 1 : 0);
  const elapsed = Math.max(0, time - state.start);
  const residual = dampedResidual(state, frequency, elapsed, APPLE_LAYOUT.swingDamping);
  const { target, targetVelocity } = pendulumTargets(amplitude, frequency, phase);
  return {
    angle: (state.active ? target : 0) + residual.angle,
    velocity: (state.active ? targetVelocity : 0) + residual.velocity,
    target,
    targetVelocity
  };
}

function pendulumAmplitude(layout) {
  const length = layout.centerY - stageBounds.y.baseVal.value;
  return Math.asin(layout.width * APPLE_LAYOUT.swingWidthFraction / length);
}

function pendulumTargets(amplitude, frequency, phase) {
  return { target: amplitude * Math.sin(phase),
    targetVelocity: amplitude * frequency * Math.cos(phase) };
}

function dampedResidual(state, frequency, elapsed, damping) {
  const decay = Math.exp(-damping * elapsed);
  const cos = Math.cos(frequency * elapsed), sin = Math.sin(frequency * elapsed);
  const a = state.residual;
  const b = (state.residualVelocity + damping * a) / frequency;
  const wave = a * cos + b * sin;
  const derivative = frequency * (-a * sin + b * cos) - damping * wave;
  return { angle: decay * wave, velocity: decay * derivative };
}

function updateAppleMotion(now) {
  if (sceneState !== "selection-ready" && sceneState !== "preview-open") return;
  const time = now / 1000;
  ["cognitive", "structural"].forEach(kind => updateAppleMotionForKind(kind, time));
  requestAnimationFrame(updateAppleMotion);
}

function updateAppleMotionForKind(kind, time) {
  const active = hoveredKind === kind;
  const state = pendulums[kind];
  if (active !== state.active) transitionPendulum(kind, time, active);
  const swing = samplePendulum(kind, time).angle;
  setAppleTransform(kind, appleOffsets[kind], active || Math.abs(swing) >= 0.00001 ? swing : 0);
  handProgress[kind] += ((active ? 1 : 0) - handProgress[kind]) * 0.06;
  setHand(kind, handProgress[kind]);
}

function transitionPendulum(kind, time, active) {
  const state = pendulums[kind];
  const current = samplePendulum(kind, time);
  state.active = active;
  state.start = time;
  state.residual = current.angle - (active ? current.target : 0);
  state.residualVelocity = current.velocity - (active ? current.targetVelocity : 0);
}

function animateValue(duration, update, done) {
  const started = performance.now();
  function frame(now) {
    const progress = Math.min((now - started) / duration, 1);
    update(progress);
    if (progress < 1) requestAnimationFrame(frame);
    else done?.();
  }
  requestAnimationFrame(frame);
}

function beginAppleEntrance() {
  selectionScene.classList.add("active");
  selectionScene.setAttribute("aria-hidden", "false");
  sceneState = "apple-entrance";
  ["cognitive", "structural"].forEach(kind => {
    appleOffsets[kind] = APPLE_LAYOUT.entranceOffset;
    setAppleTransform(kind, appleOffsets[kind]);
  });
  miniGroup.style.opacity = "1";
  miniGroup.setAttribute("transform", "translate(0 -260)");
  window.hiddenHungerAudio?.play("descent");
  animateValue(INTRO_TIMING.appleEntranceMs, updateAppleEntrance, finishAppleEntrance);
}

function updateAppleEntrance(progress) {
  const eased = easeInOutCubic(progress);
  ["cognitive", "structural"].forEach((kind, index) => updateAppleAtEntrance(kind, index, progress, eased));
  updateMiniLogoAtEntrance(progress, eased);
}

function updateAppleAtEntrance(kind, index, progress, eased) {
  const delay = index * 0.08;
  const local = clampValue((progress - delay) / (1 - delay));
  appleOffsets[kind] = APPLE_LAYOUT.entranceOffset * (1 - eased) + (index ? 4 : -4) * Math.sin(local * Math.PI);
  setAppleTransform(kind, appleOffsets[kind]);
}

function updateMiniLogoAtEntrance(progress, eased) {
  const offset = -260 * (1 - eased) + 9 * Math.sin(progress * Math.PI);
  miniGroup.setAttribute("transform", `translate(0 ${offset})`);
  miniLines.forEach((line, index) => updateMiniSuspensionLine(line, index, offset));
}

function updateMiniSuspensionLine(line, index, offset) {
  const scale = MINI_LOGO.width / PUPPET_LAYOUT.source.width;
  const anchor = PUPPET_LAYOUT.suspension[index];
  const x = MINI_LOGO.centerX - MINI_LOGO.width / 2 + anchor.x * scale;
  const y = MINI_LOGO.y + anchor.y * scale + offset;
  line.setAttribute("x1", x);
  line.setAttribute("y1", stageBounds.y.baseVal.value);
  line.setAttribute("x2", x);
  line.setAttribute("y2", y);
  line.style.visibility = y > stageBounds.y.baseVal.value ? "visible" : "hidden";
}

function finishAppleEntrance() {
  animateValue(INTRO_TIMING.appleSettleMs, updateAppleSettle, finishAppleSettle);
}

function updateAppleSettle(progress) {
  ["cognitive", "structural"].forEach(kind => {
    appleOffsets[kind] = (1 - progress) * Math.sin(progress * Math.PI) * 12;
    setAppleTransform(kind, appleOffsets[kind]);
  });
}

function finishAppleSettle() {
  appleOffsets = { cognitive: 0, structural: 0 };
  sceneState = "selection-ready";
  selectionScene.classList.add("ready");
  appleHits.forEach(hit => hit.setAttribute("tabindex", "0"));
  requestAnimationFrame(updateAppleMotion);
}

function clampValue(value) {
  return Math.max(0, Math.min(1, value));
}

function exitLogo() {
  sceneState = "logo-exit";
  exploreButton.disabled = true;
  exploreButton.classList.remove("revealing");
  const logoBottom = PUPPET_LAYOUT.logo.y + PUPPET_LAYOUT.source.height * logoScale;
  const exitOffset = stageBounds.y.baseVal.value - logoBottom - 210;
  animateValue(INTRO_TIMING.logoExitMs, progress => updateLogoExit(progress, exitOffset),
    () => settleLogoExit(exitOffset));
}

function updateLogoExit(progress, exitOffset) {
  const anticipation = progress < 0.12 ? -16 * Math.sin(progress / 0.12 * Math.PI) : 0;
  const pull = progress < 0.12 ? 0 : (progress - 0.12) / 0.88;
  placePuppet(anticipation + exitOffset * pull);
}

function settleLogoExit(exitOffset) {
  animateValue(INTRO_TIMING.logoExitSettleMs, progress => {
    placePuppet(exitOffset - 16 * Math.sin(progress * Math.PI) * (1 - progress));
  }, finishLogoExit);
}

function finishLogoExit() {
  puppet.classList.remove("entered");
  endWord.classList.remove("visible");
  selectionScene.classList.add("active");
  beginAppleEntrance();
}

function animatePreview(kind, opening) {
  const offsetStart = opening ? PREVIEW_LAYOUT.entranceOffset : 0;
  const offsetEnd = opening ? 0 : PREVIEW_LAYOUT.entranceOffset;
  const duration = opening ? INTRO_TIMING.previewMs : INTRO_TIMING.previewExitMs;
  const info = previewInfos.find((panel) => panel.dataset.kind === kind);
  const next = previewNexts.find((button) => button.dataset.kind === kind);
  if (opening) preparePreview(kind, info, next);
  animateValue(duration, (progress) => {
    const offset = offsetStart + (offsetEnd - offsetStart) * (1 - (1 - progress) ** 3);
    info.style.transform = `translateY(${offset}px)`;
    next.style.transform = `translateY(${offset}px)`;
    updatePreviewStrings(kind, info, next);
  }, () => finishPreview(kind, opening, info, next));
}

function preparePreview(kind, info, next) {
  previewControls.classList.add("visible");
  previewControls.setAttribute("aria-hidden", "false");
  info.classList.add("active");
  next.classList.add("active");
  info.textContent = PREVIEW_LAYOUT[kind].info;
  next.textContent = "Next";
  info.setAttribute("aria-hidden", "false");
}

function updatePreviewStrings(kind, info, next) {
  const lines = [...document.querySelectorAll(`.panel-strings[data-kind="${kind}"] line`)];
  const infoRect = designRect(info), nextRect = designRect(next);
  const starts = [infoRect.y + infoRect.height, infoRect.y + infoRect.height, nextRect.y + nextRect.height];
  const anchors = [infoRect.x + 54, infoRect.x + infoRect.width - 54, nextRect.x + nextRect.width / 2];
  lines.forEach((line, index) => setPanelString(line, anchors[index], starts[index]));
}

function setPanelString(line, x, startY) {
  line.setAttribute("x1", x);
  line.setAttribute("y1", startY);
  line.setAttribute("x2", x);
  line.setAttribute("y2", PREVIEW_LAYOUT.stringBottom);
}

function finishPreview(kind, opening, info, next) {
  if (opening) return;
  info.classList.remove("active");
  next.classList.remove("active");
  if (sceneState === "preview-open" && selectedKind !== kind) return;
  previewControls.classList.remove("visible");
  previewControls.setAttribute("aria-hidden", "true");
  document.querySelector(`.panel-strings[data-kind="${kind}"]`).classList.remove("active");
}

function openPreview(kind) {
  if (sceneState !== "selection-ready" && sceneState !== "preview-open") return;
  if (selectedKind === kind) return;
  if (selectedKind) animatePreview(selectedKind, false);
  selectedKind = kind;
  sceneState = "preview-open";
  document.querySelector(`.panel-strings[data-kind="${kind}"]`).classList.add("active");
  animatePreview(kind, true);
  previewNexts.forEach((button) => { button.disabled = button.dataset.kind !== kind; });
}

function dismissPreview() {
  if (!selectedKind || sceneState !== "preview-open") return;
  const closing = selectedKind;
  selectedKind = null;
  sceneState = "selection-ready";
  animatePreview(closing, false);
  previewNexts.forEach((button) => { button.disabled = true; });
}

function handleExploreClick() {
  if (sceneState === "landing") {
    document.dispatchEvent(new CustomEvent("hiddenhunger:explore"));
    exitLogo();
  }
}

function handlePillarClick(event) {
  event.stopPropagation();
  const kind = event.currentTarget.dataset.kind;
  if (sceneState !== "preview-open" || selectedKind !== kind) return;
  enterPillar(kind);
  document.dispatchEvent(new CustomEvent("hiddenhunger:pillar", { detail: { kind } }));
}

function enterPillar(kind) {
  sceneState = "pillar-transition";
  animatePreview(kind, false);
  previewNexts.forEach(button => { button.disabled = true; });
  selectedKind = null;
  hoveredKind = null;
  appleHits.forEach(hit => hit.setAttribute("tabindex", "-1"));
  window.setTimeout(() => {
    animateValue(1200, updatePillarTransition, () => finishPillarTransition(kind));
  }, INTRO_TIMING.previewExitMs);
}

function updatePillarTransition(progress) {
  const retract = Math.min(1, progress / 0.3);
  ["cognitive", "structural"].forEach(kind => setHand(kind, handProgress[kind] * (1 - retract) ** 3));
  const pull = easeInOutCubic(Math.max(0, (progress - 0.18) / 0.82));
  selectionScene.setAttribute("transform", `translate(0 ${-1100 * pull})`);
}

function finishPillarTransition(kind) {
  selectionScene.classList.remove("active", "ready");
  selectionScene.setAttribute("aria-hidden", "true");
  if (kind === "cognitive") {
    openCognitiveArtwork();
    return;
  }
  openStructuralArtwork();
}

function openCognitiveArtwork() {
  if (location.hash !== cognitiveHash) history.pushState(null, "", cognitiveHash);
  showCognitiveArtwork();
}

function openStructuralArtwork() {
  if (location.hash !== structuralHash) history.pushState(null, "", structuralHash);
  showStructuralArtwork();
}

async function leaveCognitiveArtwork() {
  // A link opened straight into the mouth may receive its first audio gesture here.
  const ready = window.hiddenHungerAudio?.unlock();
  if (ready) await Promise.race([ready, wait(300)]);
  if (sceneState === "pillar-a") openStructuralArtwork();
}

function showCognitiveArtwork() {
  if (sceneState === "pillar-a") return;
  window.PillarB?.stop();
  theatre.classList.remove("pillar-b-active");
  theatre.classList.add("pillar-a-active");
  sceneState = "pillar-a";
  counter.classList.add("hidden");
  pillarAStage.hidden = false;
  if (!pillarAStage.hasAttribute("src")) pillarAStage.src = "./pillar-a/?embedded=1";
  if (!pillarAStage.isConnected) artwork.before(pillarAStage);
  pillarAStage.focus();
}

function showStructuralArtwork() {
  if (sceneState === "pillar-b") return;
  pillarAStage.remove();
  theatre.classList.remove("pillar-a-active");
  theatre.classList.add("pillar-b-active");
  sceneState = "pillar-b";
  counter.classList.add("hidden");
  window.PillarB.start();
}

function syncArtworkHistory() {
  if (location.hash === cognitiveHash) {
    showCognitiveArtwork();
  } else if (location.hash === structuralHash) {
    showStructuralArtwork();
  } else if (sceneState === "pillar-a" || sceneState === "pillar-b") {
    const previousKind = sceneState === "pillar-a" ? "cognitive" : "structural";
    pillarAStage.remove();
    window.PillarB.stop();
    theatre.classList.remove("pillar-a-active", "pillar-b-active");
    selectionScene.removeAttribute("transform");
    selectionScene.classList.add("active");
    selectionScene.setAttribute("aria-hidden", "false");
    miniGroup.style.opacity = "1";
    updateAppleEntrance(1);
    finishAppleSettle();
    appleHits.find(hit => hit.dataset.kind === previousKind).focus({ preventScroll: true });
  }
}

function setupInteractions() {
  exploreButton.addEventListener("click", handleExploreClick);
  appleHits.forEach(setupAppleInteraction);
  previewNexts.forEach(button => button.addEventListener("click", handlePillarClick));
  previewInfos.forEach(panel => panel.addEventListener("click", event => event.stopPropagation()));
  artwork.addEventListener("click", dismissPreviewFromArtwork);
  document.addEventListener("hiddenhunger:explore-cognitive", openCognitiveArtwork);
  document.addEventListener("hiddenhunger:explore-structural", leaveCognitiveArtwork);
  window.addEventListener("popstate", syncArtworkHistory);
}

function setupAppleInteraction(group) {
  const kind = group.dataset.kind;
  group.addEventListener("mouseenter", () => { hoveredKind = kind; });
  group.addEventListener("mouseleave", () => clearHoveredApple(kind));
  group.addEventListener("focus", () => { hoveredKind = kind; });
  group.addEventListener("blur", () => clearHoveredApple(kind));
  group.addEventListener("keydown", event => handleAppleKeydown(event, kind));
  group.addEventListener("click", event => { event.stopPropagation(); openPreview(kind); });
}

function clearHoveredApple(kind) {
  if (hoveredKind === kind) hoveredKind = null;
}

function handleAppleKeydown(event, kind) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  openPreview(kind);
}

function dismissPreviewFromArtwork(event) {
  if (sceneState === "preview-open" && !event.target.closest(".apple-puppet")) dismissPreview();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(url);
    image.onerror = () => reject(new Error("Could not load " + url));
    image.src = url;
    if (image.complete && image.naturalWidth) resolve(url);
  });
}

function wait(ms) { return new Promise((resolve) => window.setTimeout(resolve, ms)); }
function easeInOutCubic(value) { return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2; }

function createLoadingState() {
  return { ready: 0, target: 0, shown: 0, complete: false, lastFrame: 0 };
}

function trackLoadingAsset(promise, state, total) {
  return promise.then(result => {
    state.ready++;
    state.target = state.ready / total * 0.92;
    return result;
  });
}

function loadIntroAssets(state) {
  const total = REQUIRED_ASSETS.length + 1;
  const images = REQUIRED_ASSETS.map(url => trackLoadingAsset(loadImage(url), state, total));
  const font = document.fonts?.load ? document.fonts.load('48px "Bellagia Display"').catch(() => []) : Promise.resolve([]);
  return Promise.all([...images, trackLoadingAsset(font, state, total)]);
}

function waitForAssets(promise, timeout) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Asset loading timed out")), timeout);
    promise.then(value => { window.clearTimeout(timer); resolve(value); }, error => {
      window.clearTimeout(timer);
      reject(error);
    });
  });
}

function animateLoadingCounter(state) {
  return new Promise(resolve => {
    function tick(now) {
      const elapsed = Math.max(1, now - (state.lastFrame || now));
      const smoothing = 1 - Math.exp(-elapsed / 150);
      state.shown += (state.target - state.shown) * smoothing;
      if (state.complete) state.shown += (1 - state.shown) * smoothing;
      state.lastFrame = now;
      counter.textContent = `${Math.floor(state.shown * 100)}%`;
      if (state.complete && state.shown >= 0.999) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}

async function finishLoading(state, beganAt) {
  await waitForAssets(loadIntroAssets(state), 10000);
  const remaining = INTRO_TIMING.minimumLoadingMs - (performance.now() - beganAt);
  await wait(Math.max(0, remaining));
  state.complete = true;
  state.target = 1;
  counter.textContent = "100%";
  await wait(INTRO_TIMING.fullLoadingHoldMs);
  counter.classList.add("hidden");
  await wait(INTRO_TIMING.loadingFadeMs);
}

function animatePuppetEntrance() {
  return new Promise(resolve => {
    const started = performance.now();
    function frame(now) {
      const offset = puppetEntranceOffset(now - started);
      placePuppet(offset);
      puppet.classList.add("entered");
      if (now - started < INTRO_TIMING.entranceMs + INTRO_TIMING.settleMs) requestAnimationFrame(frame);
      else { placePuppet(0); resolve(); }
    }
    requestAnimationFrame(frame);
  });
}

function puppetEntranceOffset(elapsed) {
  const descent = clampValue(elapsed / INTRO_TIMING.entranceMs);
  const settle = clampValue((elapsed - INTRO_TIMING.entranceMs) / INTRO_TIMING.settleMs);
  const logoBottom = PUPPET_LAYOUT.logo.y + PUPPET_LAYOUT.source.height * logoScale;
  const offstage = stageBounds.y.baseVal.value - logoBottom;
  const bounce = INTRO_TIMING.bouncePx * Math.sin(Math.PI * settle) * (1 - settle);
  return offstage * (1 - easeInOutCubic(descent)) + bounce;
}

async function revealLandingControls() {
  endWord.classList.add("visible");
  await wait(INTRO_TIMING.endFadeMs);
  exploreButton.classList.add("revealing");
  await wait(INTRO_TIMING.buttonFadeMs);
  exploreButton.disabled = false;
}

async function playIntro() {
  const beganAt = performance.now();
  const loading = createLoadingState();
  const loadingAnimation = animateLoadingCounter(loading);
  try {
    await finishLoading(loading, beganAt);
    await loadingAnimation;
    await animatePuppetEntrance();
    await revealLandingControls();
    sceneState = "landing";
  } catch (error) {
    counter.textContent = "Asset error";
    console.error("Hidden Hunger intro could not start:", error);
  }
}

configureLayout();
setupInteractions();
if (location.hash === cognitiveHash || location.hash === structuralHash) {
  window.addEventListener("DOMContentLoaded", syncArtworkHistory, { once: true });
} else {
  playIntro();
}
