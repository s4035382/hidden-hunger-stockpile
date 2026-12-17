// Structural barriers. All coordinates below are in the stage's design space.
const PILLAR_B = {
  columns: 10, rows: 10,
  density: { lower: 0.16, higher: 0.22 },
  spawnInterval: [0.3, 0.7],
  maxSigns: 14,
  initialSigns: 11,
  minSignDistance: 2,
  projectedBoardClearance: 0.8,
  automaticFoldSeconds: [20, 45],
  foldedSeconds: [0.35, 1.1],
  clickedFoldSeconds: 0.04,
  boardWidth: 0.5, // fraction of projected cell width
  boardHeight: 0.7,
  riseSeconds: 0.32,
  foldSeconds: 0.21,
  stringWidth: 6, // matches the landing suspension stroke in stage units
  floorAnchorTile: { side: 1, depth: 7 },
  raisedTiles: { count: [2, 4], height: [20, 32], rise: 0.65, hold: [2, 4.5], lower: 0.8, interval: [0.6, 1.3],
    foodChance: 0.22, foodDistance: 3, foodCooldown: 6 },
  halftone: { spacing: 7, minRadius: 0.36, maxRadius: 1.52, opacity: 0.55 },
  platform: { thickness: 72, face: "#383836", lip: "#494946", base: "#292927" },
  entrance: { floorDescent: 1.25, floorSettle: 0.35, floorBounce: 12,
    billboardDelay: 1, billboardInterval: [0.15, 0.45] },
  controls: { delay: 10, descent: 1.1, settle: 0.45, top: 92, bounce: 9, gap: 18,
    reloadSize: 50, reloadHeight: 50 * 494 / 384, reloadAnchor: 14 / 494, navigationHeight: 44, navigationWidth: 310, stringOffset: 85 },
  relocationCooldown: 4,
  reactive: { probability: 0.65, distance: 3, cooldown: 1.8 },
  foodCount: 3,
  frameRate: 30,
  foodSize: 96, // longest visible image dimension in stage units
  foodGlitch: { fragmentCount: [3, 5], pulseGap: [0.15, 0.38], pulseDuration: [0.11, 0.24],
    jitterGap: [0.022, 0.05], stateCheck: 0.22, baseline: 0.12, collectSeconds: 0.24,
    chromaticColors: [[150, 1, 9], [0, 97, 173]] }, // restrained red and blue channel separation
  foods: [
    "assets/COMM2754-26t3-s4140838-A1w04-HiddenHunger-EditedPhoto-003.png",
    "assets/COMM2754-26t3-s4140838-A1w04-HiddenHunger-EditedPhoto-004.png",
    "assets/COMM2754-26t3-s4140838-A1w04-HiddenHunger-EditedPhoto-005.png",
    "assets/COMM2754-26t3-s4140838-A1w04-HiddenHunger-EditedPhoto-006.png"
  ],
  foodMinDistance: 4,
  foodMinSpacing: 5,
  foodScreenSpacing: 90,
  spawnSeconds: 0.45,
  characterCount: 6,
  characterHeight: 42,
  characterSpeed: 1.35, // grid cells per second
  posters: [
    "assets/pillar-b/signal_1.png",
    "assets/pillar-b/signal_2.png",
    "assets/pillar-b/signal_3.png",
    "assets/pillar-b/signal_4.png"
  ],
  characters: ["assets/pillar-b/char1.png", "assets/pillar-b/char2.png"]
};

window.PillarB = (() => {
  const W = 1760, H = 926;
  const colors = { black: "#1E1E1C", white: "#FFFFFF" };
  const holder = document.getElementById("pillar-b-stage");
  const config = PILLAR_B;
  let posters = [], foodImages = [], characterImages = [], signs = [], people = [], foods = [], collectedFoods = [], running = false, requested = false;
  let lastTime = 0, nextSpawn = 0, nextPopulationCheck = 0, nextReactive = 0, canvas, floorImage;
  let artworkReady = false;
  const floorHeight = H + config.platform.thickness;
  let lastFoodCell = null, lastPersonCell = null;
  let simulationTime = 0, pendingReactive = null;
  let initialSignsRemaining = 0, nextInitialSign = Infinity;
  let raised = [], nextTile = 0;
  let visitStart = 0, simulationStart = 0;
  const reloadButton = holder.querySelector(".pillar-reload");
  const navigation = holder.querySelector(".pillar-navigation");
  const reloadString = holder.querySelector(".reload-string");
  const navigationLines = [...holder.querySelectorAll(".navigation-string")];
  const loading = holder.querySelector(".pillar-loading");
  let controlsSettled = false;
  const vacatedUntil = new Map();
  const key = (c, r) => c + "," + r;
  const random = (a, b) => a + Math.random() * (b - a);
  const pick = items => items[Math.floor(Math.random() * items.length)];
  const ease = t => t * t * (3 - 2 * t);
  const clamp = t => Math.max(0, Math.min(1, t));
  // Week 05's buildArray pattern: create each item in a loop and return the list.
  function buildArray(count, makeItem) {
    const result = [];
    for (let i = 0; i < count; i++) result.push(makeItem(i));
    return result;
  }
  const valid = (c, r) => c >= 0 && r >= 0 && c < config.columns && r < config.rows;
  const same = (a, b) => a.c === b.c && a.r === b.r;
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // Project the grid into a shallow perspective diamond, with a wider foreground.
  function project(c, r) {
    const depth = (c + r) / (config.columns + config.rows);
    const perspective = 0.8 + depth * 0.4;
    return {
      x: W / 2 + (c - r) * W * 0.047 * perspective,
      y: H * (0.25 + 0.76 * depth / (1.22 - 0.22 * depth))
    };
  }

  function occupied(c, r) {
    return people.some(person => {
      const cell = person.cell;
      return (cell.c === c && cell.r === r) ||
        (person.next && person.next.c === c && person.next.r === r);
    });
  }

  const distance = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
  const cells = [];
  for (let c = 0; c < config.columns; c++) {
    for (let r = 0; r < config.rows; r++) cells.push({ c, r });
  }
  const hasSign = (c, r) => signs.some(s => s.c === c && s.r === r);
  const hasFood = (c, r) => foods.some(f => f.c === c && f.r === r);

  function blocked(c, r) {
    return (pendingReactive && same({ c, r }, pendingReactive.cell)) ||
      raised.some(tile => tile.c === c && tile.r === r) ||
      signs.some(sign => sign.c === c && sign.r === r && sign.state !== "down" && sign.height >= 0.22);
  }

  // Grid projection and route finding
  // Queue search is a project extension; it finds the shortest open route.
  function route(from, targetFood = null) {
    const queue = [from], visited = new Map([[key(from.c, from.r), null]]);
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      if (isRouteDestination(cell, targetFood)) return rebuildRoute(cell, from, visited);
      visitRouteNeighbors(cell, visited, queue);
    }
    return [];
  }

  function isRouteDestination(cell, targetFood) {
    const isFood = targetFood ? same(targetFood, cell) : hasFood(cell.c, cell.r);
    return isFood && !raised.some(tile => same(tile, cell));
  }

  function rebuildRoute(cell, from, visited) {
    const path = [];
    let cursor = cell;
    while (!same(cursor, from)) {
      path.unshift(cursor);
      cursor = visited.get(key(cursor.c, cursor.r));
    }
    return path;
  }

  function visitRouteNeighbors(cell, visited, queue) {
    for (const [dc, dr] of directions) {
      const next = { c: cell.c + dc, r: cell.r + dr };
      const id = key(next.c, next.r);
      if (!valid(next.c, next.r) || visited.has(id) || blocked(next.c, next.r)) continue;
      visited.set(id, cell);
      queue.push(next);
    }
  }

  function available(c, r) {
    return valid(c, r) && !occupied(c, r) && !hasSign(c, r) && !hasFood(c, r) &&
      !raised.some(tile => tile.c === c && tile.r === r) &&
      (!pendingReactive || !same({ c, r }, pendingReactive.cell));
  }

  function addSign(c, r, now) {
    // Every newly placed board begins flat and enters the grid as it unfolds.
    signs.push({ c, r, poster: Math.floor(random(0, posters.length)),
      height: 0, from: 0, to: 1, started: now, duration: config.riseSeconds,
      state: "rising", autoAt: now + random(...config.automaticFoldSeconds), clicked: false });
  }

  function changeSign(sign, target, now, clicked = false) {
    sign.from = sign.height;
    sign.to = target;
    sign.started = now;
    sign.duration = Math.max(0.01, (target ? config.riseSeconds : config.foldSeconds) * Math.abs(target - sign.height));
    sign.state = target ? "rising" : "folding";
    if (!target) sign.clicked = clicked;
  }

  // Raised tile lifecycle
  function reset(now) {
    clearSimulationObjects(now);
    spawnStartingPopulation(now);
    scheduleInitialSigns(now);
  }

  function clearSimulationObjects(now) {
    signs = [];
    vacatedUntil.clear();
    pendingReactive = null;
    raised = [];
    nextTile = now + random(...config.raisedTiles.interval);
    simulationTime = now;
    people = [];
    foods = [];
    collectedFoods = [];
    lastFoodCell = lastPersonCell = null;
    nextPopulationCheck = now;
    nextReactive = now + config.reactive.cooldown;
  }

  function spawnStartingPopulation(now) {
    for (let i = 0; i < config.characterCount; i++) spawnPerson(now);
    for (let i = 0; i < config.foodCount; i++) spawnFood(now);
  }

  function scheduleInitialSigns(now) {
    initialSignsRemaining = config.initialSigns;
    nextInitialSign = config.entrance.billboardDelay;
    // Regular relocation begins after the initial boards have emerged one at a time.
    nextSpawn = Infinity;
  }

  function anchorCells() {
    const { side, depth } = config.floorAnchorTile;
    return [{ c: side, r: depth }, { c: depth, r: side }];
  }

  // Food may rise with a tile, but a person or a standing object must never be lifted.
  function canRaise(cell) {
    const food = foods.find(item => same(item, cell));
    return valid(cell.c, cell.r) && !occupied(cell.c, cell.r) && !hasSign(cell.c, cell.r) &&
      !raised.some(tile => same(tile, cell)) && !anchorCells().some(anchor => same(anchor, cell)) &&
      (!food || simulationTime >= (food.nextTileAt || 0)) &&
      (!pendingReactive || !same(cell, pendingReactive.cell));
  }

  function raiseTile(cell, now) {
    const settings = config.raisedTiles;
    if (!canRaise(cell) || raised.length >= settings.count[1]) return false;
    raised.push({ ...cell, started: now, level: 0, hold: random(...settings.hold), height: random(...settings.height) });
    const food = foods.find(item => same(item, cell));
    if (food) food.nextTileAt = now + settings.foodCooldown;
    return true;
  }

  // Sometimes a visible destination rises before the traveller can reach it.
  function raiseApproachingFood(person, path, now) {
    const target = path[path.length - 1];
    const settings = config.raisedTiles;
    if (!target || path.length < 2 || distance(person.cell, target) > settings.foodDistance) return false;
    const food = foods.find(item => same(item, target));
    if (!food || now < (food.nextTileAt || 0) || Math.random() >= settings.foodChance) return false;
    return raiseTile(target, now);
  }

  function updateTiles(now) {
    for (const tile of raised) {
      updateTileLevel(tile, now);
    }
    raised = raised.filter(tile => tileIsActive(tile, now));
    if (now < nextTile) return;
    tryRaiseRandomTile(now);
    nextTile = now + random(...config.raisedTiles.interval);
  }

  function updateTileLevel(tile, now) {
    const settings = config.raisedTiles;
    const age = now - tile.started;
    if (age < settings.rise) tile.level = ease(clamp(age / settings.rise));
    else if (age < settings.rise + tile.hold) tile.level = 1;
    else tile.level = 1 - ease(clamp((age - settings.rise - tile.hold) / settings.lower));
  }

  function tileIsActive(tile, now) {
    const settings = config.raisedTiles;
    return now - tile.started < settings.rise + tile.hold + settings.lower;
  }

  function tryRaiseRandomTile(now) {
    const settings = config.raisedTiles;
    const limit = Math.floor(random(settings.count[0], settings.count[1] + 1));
    if (raised.length >= limit) return;
    const candidates = cells.filter(canRaise);
    if (candidates.length) raiseTile(pick(candidates), now);
  }

  // Billboard placement and animation
  // Keep spacing and balance the projected left, centre and right regions.
  function signLocation() {
    const candidates = signCandidates();
    if (!candidates.length) return null;
    return chooseWeightedCell(candidates, signWeights(candidates));
  }

  function signCandidates() {
    return cells.filter(cell => available(cell.c, cell.r) && mayRelocateTo(cell) &&
      signs.every(sign => distance(cell, sign) >= config.minSignDistance && !boardCrowds(cell, sign)));
  }

  function projectedRegion(cell) {
    const x = project(cell.c + 0.5, cell.r + 0.5).x / W;
    return x < 0.38 ? 0 : x > 0.62 ? 2 : 1;
  }

  function signRegionCounts() {
    const counts = [0, 0, 0];
    signs.forEach(sign => counts[projectedRegion(sign)]++);
    return counts;
  }

  function signWeights(candidates) {
    const counts = signRegionCounts();
    return candidates.map(cell => {
      const density = cell.c > cell.r ? config.density.higher : config.density.lower;
      return density / Math.pow(1 + counts[projectedRegion(cell)], 2);
    });
  }

  function chooseWeightedCell(candidates, weights) {
    let roll = Math.random() * weights.reduce((total, weight) => total + weight, 0);
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  function mayRelocateTo(cell) {
    return (vacatedUntil.get(key(cell.c, cell.r)) ?? 0) <= simulationTime &&
      (!pendingReactive || !same(cell, pendingReactive.cell));
  }

  // Grid distance alone cannot prevent boards from overlapping in projection.
  function boardCrowds(a, b, clearance = config.projectedBoardClearance) {
    const bounds = cell => {
      const base = project(cell.c + 0.5, cell.r + 0.5);
      const unit = W * 0.094 * (0.8 + (cell.c + cell.r + 1) /
        (config.columns + config.rows) * 0.4);
      return { x: base.x, y: base.y, w: unit * config.boardWidth,
        h: unit * config.boardHeight };
    };
    const first = bounds(a), second = bounds(b);
    return Math.abs(first.x - second.x) < (first.w + second.w) * 0.5 * clearance &&
      Math.abs(first.y - second.y) < (first.h + second.h) * 0.5 * clearance;
  }

  // Character and food population
  function spawnPerson(now) {
    const candidates = cells.filter(cell => available(cell.c, cell.r) &&
      (!lastPersonCell || !same(cell, lastPersonCell)) &&
      foods.every(food => distance(cell, food) >= config.foodMinDistance));
    if (!candidates.length) return false;
    people.push({ cell: { ...pick(candidates) }, next: null, progress: 0,
      characterIndex: Math.floor(random(0, config.characters.length)), born: now, history: [], reactiveTarget: null });
    return true;
  }

  function spawnFood(now) {
    const candidates = cells.filter(cell => available(cell.c, cell.r) &&
      (!lastFoodCell || !same(cell, lastFoodCell)) &&
      foods.every(food => distance(cell, food) >= config.foodMinSpacing &&
        Math.hypot(project(cell.c + 0.5, cell.r + 0.5).x - project(food.c + 0.5, food.r + 0.5).x,
          project(cell.c + 0.5, cell.r + 0.5).y - project(food.c + 0.5, food.r + 0.5).y) >= config.foodScreenSpacing) &&
      people.every(person => distance(cell, person.cell) >= config.foodMinDistance &&
        (!person.next || distance(cell, person.next) >= config.foodMinDistance)));
    if (!candidates.length) return false;
    foods.push({ ...pick(candidates), born: now, imageIndex: Math.floor(random(0, foodImages.length)) });
    return true;
  }

  function updateSigns(now) {
    simulationTime = now;
    addNextInitialSign(now);
    signs.forEach(sign => updateSign(sign, now));
    removeRetiredSigns(now);
    addPendingReactiveSign(now);
    maintainSignPopulation(now);
  }

  function addNextInitialSign(now) {
    if (initialSignsRemaining > 0 && now >= nextInitialSign) {
      const cell = signLocation();
      if (cell) {
        // A sign enters collision and rendering together when its unfolding starts.
        addSign(cell.c, cell.r, now);
        initialSignsRemaining--;
      }
      nextInitialSign = now + random(...config.entrance.billboardInterval);
      if (initialSignsRemaining === 0) nextSpawn = now + random(...config.spawnInterval);
    }
  }

  function updateSign(sign, now) {
    if (sign.state === "folding" || sign.state === "rising") updateSignTransition(sign, now);
    else if (sign.state === "up" && !sign.retire && now >= sign.autoAt) changeSign(sign, 0, now);
    else if (sign.state === "down" && now >= sign.toggleAt && !occupied(sign.c, sign.r)) changeSign(sign, 1, now);
  }

  function updateSignTransition(sign, now) {
    const progress = clamp((now - sign.started) / sign.duration);
    sign.height = sign.from + (sign.to - sign.from) * ease(progress);
    if (progress !== 1) return;
    sign.state = sign.to ? "up" : "down";
    if (sign.to) scheduleAutomaticFold(sign, now);
    else sign.toggleAt = now + (sign.clicked ? config.clickedFoldSeconds : random(...config.foldedSeconds));
  }

  function scheduleAutomaticFold(sign, now) {
    sign.clicked = false;
    sign.autoAt = now + random(...config.automaticFoldSeconds);
  }

  function removeRetiredSigns(now) {
    signs = signs.filter(sign => {
      if (!sign.retire || sign.state !== "down") return true;
      vacatedUntil.set(key(sign.c, sign.r), now + config.relocationCooldown);
      return false;
    });
  }

  function addPendingReactiveSign(now) {
    if (!pendingReactive || now < pendingReactive.ready) return;
    const pending = pendingReactive;
    pendingReactive = null;
    if (canPlaceReactiveSign(pending.cell)) addSign(pending.cell.c, pending.cell.r, now);
  }

  function canPlaceReactiveSign(cell) {
    return available(cell.c, cell.r) && mayRelocateTo(cell) &&
      signs.every(sign => distance(cell, sign) >= config.minSignDistance &&
        !boardCrowds(cell, sign, config.projectedBoardClearance * 0.7));
  }

  function maintainSignPopulation(now) {
    if (now < nextSpawn) return;
    const count = signs.filter(sign => !sign.retire).length + (pendingReactive ? 1 : 0);
    if (count < config.maxSigns) {
      const cell = signLocation();
      if (cell) addSign(cell.c, cell.r, now);
    } else {
      retireSign(now);
    }
    nextSpawn = now + random(...config.spawnInterval);
  }

  function retireSign(now) {
    const replaceable = signs.filter(sign => sign.state === "up" && !sign.retire && !sign.clicked);
    if (!replaceable.length) return false;
    const sign = pick(replaceable);
    sign.retire = true;
    changeSign(sign, 0, now);
    return true;
  }

  // Character movement and access reactions
  // Place a barrier ahead of, never underneath, an approaching traveller.
  function reactToApproach(person, path, now) {
    const target = path[path.length - 1];
    if (!canReactToApproach(person, target, path, now)) return false;
    const candidate = reactiveSignCell(path);
    if (!candidate) return false;
    return placeReactiveSign(candidate, person, target, now);
  }

  function canReactToApproach(person, target, path, now) {
    return initialSignsRemaining === 0 && target && path.length >= 2 &&
      distance(person.cell, target) <= config.reactive.distance && !pendingReactive &&
      now >= nextReactive && !(person.reactiveTarget && same(person.reactiveTarget, target)) &&
      Math.random() < config.reactive.probability;
  }

  function reactiveSignCell(path) {
    // Prefer a later open step, leaving the target cell untouched.
    return path.slice(0, -1).reverse().find(cell => available(cell.c, cell.r) && mayRelocateTo(cell) &&
      signs.every(sign => distance(cell, sign) >= config.minSignDistance &&
        !boardCrowds(cell, sign, config.projectedBoardClearance * 0.7)));
  }

  function placeReactiveSign(candidate, person, target, now) {
    if (signs.filter(sign => !sign.retire).length >= config.maxSigns) {
      if (!retireSign(now)) return false;
      pendingReactive = { cell: candidate, ready: now + config.foldSeconds };
    } else {
      addSign(candidate.c, candidate.r, now);
    }
    person.reactiveTarget = { c: target.c, r: target.r };
    nextReactive = now + config.reactive.cooldown;
    return true;
  }

  // When food is temporarily unreachable, explore open cells without repeatedly
  // reversing the last step. Prefer less recently visited cells.
  function searchStep(person) {
    const candidates = directions.map(([dc, dr]) => ({ c: person.cell.c + dc, r: person.cell.r + dr }))
      .filter(cell => valid(cell.c, cell.r) && !blocked(cell.c, cell.r));
    if (!candidates.length) return null;
    const score = cell => {
      const index = person.history.findIndex(previous => same(previous, cell));
      const nearest = foods.length ? Math.min(...foods.map(food => distance(cell, food))) : 0;
      return (index < 0 ? 20 : index * 3) - nearest + Math.random() * 0.5;
    };
    return candidates.map(cell => ({ cell, score: score(cell) }))
      .sort((a, b) => b.score - a.score)[0].cell;
  }

  function updatePeople(dt, now) {
    for (const person of [...people]) movePerson(person, dt, now);
    maintainPopulation(now);
  }

  function movePerson(person, dt, now) {
    let movement = config.characterSpeed * dt;
    while (movement > 0) {
      if (!person.next && !chooseNextCell(person, now)) break;
      const step = Math.min(movement, 1 - person.progress);
      person.progress += step;
      movement -= step;
      if (person.progress >= 1) movement = finishPersonStep(person, movement, now);
      else break;
    }
  }

  function chooseNextCell(person, now) {
    let path = route(person.cell);
    if (raiseApproachingFood(person, path, now)) path = route(person.cell);
    if (reactToApproach(person, path, now)) path = route(person.cell);
    person.next = path[0] || searchStep(person);
    return Boolean(person.next);
  }

  function finishPersonStep(person, movement, now) {
    person.history.push({ ...person.cell });
    if (person.history.length > 5) person.history.shift();
    person.cell = person.next;
    person.next = null;
    person.progress = 0;
    return collectFood(person, now) ? 0 : movement;
  }

  function collectFood(person, now) {
    const food = foods.find(item => same(item, person.cell) && !raised.some(tile => same(tile, item)));
    if (!food) return false;
    lastFoodCell = { c: food.c, r: food.r };
    lastPersonCell = { ...person.cell };
    // Remove collected food from gameplay now, then keep a short visual trace.
    food.collectedAt = now;
    food.glitch.pulseUntil = now + config.foodGlitch.collectSeconds;
    food.glitch.strength = 0.9;
    collectedFoods.push(food);
    foods = foods.filter(item => item !== food);
    people = people.filter(item => item !== person);
    return true;
  }

  function maintainPopulation(now) {
    // Retry later if the board is temporarily too crowded for a safe spawn.
    if (now >= nextPopulationCheck) {
      if (foods.length < config.foodCount) spawnFood(now);
      if (people.length < config.characterCount) spawnPerson(now);
      nextPopulationCheck = now + 0.25;
    }
  }

  // Perspective rendering and hit testing
  function position(person) {
    if (!person.next) return project(person.cell.c + 0.5, person.cell.r + 0.5);
    const t = person.progress;
    return project(person.cell.c + 0.5 + (person.next.c - person.cell.c) * t,
      person.cell.r + 0.5 + (person.next.r - person.cell.r) * t);
  }

  function boardGeometry(sign) {
    const base = project(sign.c + 0.5, sign.r + 0.5);
    const cellWidth = W * 0.094 * (0.8 + (sign.c + sign.r + 1) / (config.columns + config.rows) * 0.4);
    const image = posters[sign.poster];
    const ratio = image.width / image.height;
    const width = Math.min(cellWidth * config.boardWidth, cellWidth * config.boardHeight * ratio);
    const height = width / ratio;
    const angle = sign.height * Math.PI / 2;
    const bottomX = base.x - width / 2, bottomY = base.y;
    const topX = bottomX - width * 0.42 * Math.cos(angle);
    const topY = bottomY - height * Math.sin(angle) - cellWidth * 0.26 * Math.cos(angle);
    return { base, width, height, bottomX, bottomY, topX, topY };
  }

  function containsBoard(sign, x, y) {
    const g = boardGeometry(sign);
    const t = (y - g.topY) / (g.bottomY - g.topY);
    if (t < 0 || t > 1) return false;
    const left = g.topX + (g.bottomX - g.topX) * t;
    return x >= left && x <= left + g.width;
  }

  // Scene lifecycle and controls
  function begin() {
    if (running || !artworkReady) return;
    running = true;
    loading.hidden = true;
    restartScene();
    engine.loop();
  }

  // Entry and Reload share one lifecycle. The existing p5 loop and listeners stay in place.
  function restartScene() {
    visitStart = engine.millis() / 1000;
    simulationStart = visitStart + config.entrance.floorDescent + config.entrance.floorSettle;
    lastTime = 0;
    controlsSettled = false;
    navigation.hidden = true;
    navigation.disabled = true;
    reloadButton.hidden = true;
    reloadButton.disabled = true;
    reloadString.style.visibility = "hidden";
    reset(0);
    updatePuppetControls(0);
    window.hiddenHungerAudio?.play("descent");
  }

  // Move the floor and everything standing on it together during the entrance.
  function floorEntranceOffset(visitTime) {
    const settings = config.entrance;
    const descent = clamp(visitTime / settings.floorDescent);
    const settle = clamp((visitTime - settings.floorDescent) / settings.floorSettle);
    return -H * (1 - ease(descent)) + settings.floorBounce * Math.sin(Math.PI * settle) * (1 - settle);
  }

  // Use the same drop and settling curve for both suspended controls.
  function controlDrop(time, height, restingTop) {
    const settings = config.controls;
    const descent = clamp(time / settings.descent);
    const settle = clamp((time - settings.descent) / settings.settle);
    return -height + (restingTop + height) * ease(descent) +
      settings.bounce * Math.sin(Math.PI * settle) * (1 - settle);
  }

  function placeControl(element, x, top, width, height) {
    element.style.left = (x / W * 100) + "%";
    element.style.top = (top / H * 100) + "%";
    element.style.width = (width / W * 100) + "%";
    element.style.height = (height / H * 100) + "%";
  }

  function attachString(line, x, top) {
    line.setAttribute("x1", x);
    line.setAttribute("x2", x);
    line.setAttribute("y1", 0);
    line.setAttribute("y2", Math.max(0, top));
  }

  function updatePuppetControls(visitTime) {
    if (controlsSettled) return;
    const floorSettledAt = config.entrance.floorDescent + config.entrance.floorSettle;
    const reloadTime = visitTime - floorSettledAt;
    const navTime = visitTime - config.controls.delay;
    const { reloadX, navX } = controlPositions(navTime);
    updateReloadControl(reloadTime, reloadX);
    updateNavigationControl(navTime, navX);
    controlsSettled = navTime >= config.controls.descent + config.controls.settle;
    navigation.disabled = !controlsSettled;
  }

  function controlPositions(navTime) {
    const settings = config.controls;
    const shift = ease(clamp(navTime / settings.descent));
    const groupWidth = settings.reloadSize + settings.gap + settings.navigationWidth;
    const finalReloadX = (W - groupWidth) / 2 + settings.reloadSize / 2;
    const reloadX = W / 2 + (finalReloadX - W / 2) * shift;
    const navX = reloadX + settings.reloadSize / 2 + settings.gap + settings.navigationWidth / 2;
    return { reloadX, navX };
  }

  function updateReloadControl(time, x) {
    const settings = config.controls;
    const entered = time >= 0;
    const top = controlDrop(time, settings.reloadHeight,
      settings.top + (settings.navigationHeight - settings.reloadHeight) / 2);
    reloadButton.hidden = !entered;
    reloadString.style.visibility = entered ? "visible" : "hidden";
    placeControl(reloadButton, x, top, settings.reloadSize, settings.reloadHeight);
    attachString(reloadString, x, top + settings.reloadHeight * settings.reloadAnchor);
    reloadButton.disabled = !entered || time < settings.descent + settings.settle;
  }

  function updateNavigationControl(time, x) {
    const settings = config.controls;
    const top = controlDrop(time, settings.navigationHeight, settings.top);
    navigation.hidden = time < 0;
    placeControl(navigation, x, top, settings.navigationWidth, settings.navigationHeight);
    navigationLines.forEach((line, index) => {
      const anchorX = x + (index ? settings.stringOffset : -settings.stringOffset);
      attachString(line, anchorX, time < 0 ? 0 : top);
    });
  }

  // The shared theatre handles the transition to the cognitive artwork.
  function requestCognitiveBarriers() {
    document.dispatchEvent(new CustomEvent("hiddenhunger:explore-cognitive"));
  }

  reloadButton.addEventListener("click", () => {
    if (running) restartScene();
  });
  navigation.addEventListener("click", requestCognitiveBarriers);

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Unable to load " + url));
      image.src = url;
    });
  }

  function snapshotCanvas(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error("Unable to prepare the artwork image"));
          return;
        }
        const url = URL.createObjectURL(blob);
        loadImage(url).then(resolve, reject).finally(() => URL.revokeObjectURL(url));
      });
    });
  }

  let engine;
  engine = new p5((p) => {
    p.setup = () => {
      // Rasterize the static floor once, then release its drawing surface.
      p.pixelDensity(1);
      const floor = p.createGraphics(W, floorHeight);
      drawGrid(floor);
      p.pixelDensity(Math.min(1.5, window.devicePixelRatio || 1));
      canvas = p.createCanvas(W, H);
      canvas.parent(holder);
      // Target the brief's 30 fps; motion uses elapsed seconds. https://p5js.org/reference/p5/frameRate/
      p.frameRate(config.frameRate);
      p.noLoop();
      const floorCanvas = floor.elt;
      const floorTexture = snapshotCanvas(floorCanvas).finally(() => {
        floor.remove();
        floorCanvas.width = floorCanvas.height = 1;
      });
      Promise.all([floorTexture,
        Promise.all(config.posters.map(loadImage)),
        Promise.all(config.foods.map(prepareFoodImage)),
        Promise.all(config.characters.map(loadImage))
      ]).then(assets => {
        [floorImage, posters, foodImages, characterImages] = assets;
        artworkReady = true;
        if (requested) begin();
      }).catch(error => {
        console.error("Structural Barriers could not load:", error);
        loading.textContent = "Couldn’t load the artwork.";
      });
    };
    function polygon(surface, points, fill) {
      surface.fill(fill);
      surface.beginShape();
      points.forEach(q => surface.vertex(q.x, q.y));
      surface.endShape(surface.CLOSE);
    }
    // Screen-space ordered dots stay fixed between frames and scale with the stage.
    function printedFace(surface, points, base, ink, density, phase = 0) {
      surface.noStroke();
      polygon(surface, points, base);
      const bounds = faceBounds(points);
      if (bounds) drawHalftone(surface, points, bounds, ink, density, phase);
      drawFaceOutline(surface, points);
    }

    function faceBounds(points) {
      const left = Math.max(0, Math.min(...points.map(point => point.x)));
      const right = Math.min(W, Math.max(...points.map(point => point.x)));
      const top = Math.max(0, Math.min(...points.map(point => point.y)));
      const bottom = Math.min(H, Math.max(...points.map(point => point.y)));
      return right > left && bottom > top ? { left, right, top, bottom } : null;
    }

    function drawHalftone(surface, points, bounds, ink, density, phase) {
      const ctx = surface.drawingContext;
      ctx.save();
      clipPolygon(ctx, points);
      ctx.fillStyle = ink;
      ctx.globalAlpha *= config.halftone.opacity;
      ctx.beginPath();
      drawHalftoneRows(ctx, bounds, density, phase);
      ctx.fill();
      ctx.restore();
    }

    function clipPolygon(ctx, points) {
      ctx.beginPath();
      points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
      ctx.closePath();
      ctx.clip();
    }

    function drawHalftoneRows(ctx, bounds, density, phase) {
      const { spacing } = config.halftone;
      for (let row = Math.floor(bounds.top / spacing); row * spacing <= bounds.bottom; row++) {
        drawHalftoneRow(ctx, row, bounds, density, phase, spacing);
      }
    }

    function drawHalftoneRow(ctx, row, bounds, density, phase, spacing) {
      const offset = (row % 2) * spacing / 2;
      for (let col = Math.floor((bounds.left - offset) / spacing); col * spacing + offset <= bounds.right; col++) {
        addHalftoneDot(ctx, col * spacing + offset, row * spacing, density, phase);
      }
    }

    function addHalftoneDot(ctx, x, y, density, phase) {
      const { minRadius, maxRadius } = config.halftone;
      const wave = (Math.sin(x * 0.019 + phase) * Math.cos(y * 0.024) + 1) / 2;
      const radius = minRadius + (maxRadius - minRadius) * density * wave;
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }

    function drawFaceOutline(surface, points) {
      surface.noFill();
      surface.stroke(colors.white);
      surface.strokeWeight(1);
      surface.beginShape();
      points.forEach(point => surface.vertex(point.x, point.y));
      surface.endShape(surface.CLOSE);
    }
    // A constant projected depth gives the platform a straight front edge.
    function platformFront() {
      const y = H;
      const ratio = y / H - 0.25;
      const depth = 1.22 * ratio / (0.76 + 0.22 * ratio);
      const sum = depth * (config.columns + config.rows);
      const perspective = 0.8 + depth * 0.4;
      const pointAt = x => {
        const difference = (x - W / 2) / (W * 0.047 * perspective);
        return { x: project((sum + difference) / 2, (sum - difference) / 2).x, y };
      };
      return { left: pointAt(0), right: pointAt(W), depth, y };
    }

    function drawPlatformEdges(surface, front) {
      const { thickness, face, lip, base } = config.platform;
      const sum = front.depth * (config.columns + config.rows);
      drawRearPlatformEdges(surface, sum, thickness, base);
      drawFrontPlatformEdge(surface, front, thickness, face, lip, base);
    }

    function lowerPoint(point, amount) {
      return { x: point.x, y: point.y + amount };
    }

    function drawRearPlatformEdges(surface, sum, thickness, base) {
      surface.noStroke();
      // Stage clipping hides the outer ends of the rear side faces.
      for (let step = 0; step < Math.ceil(sum); step++) {
        const next = Math.min(sum, step + 1);
        drawRearEdgePair(surface, step, next, thickness, base);
      }
    }

    function drawRearEdgePair(surface, step, next, thickness, base) {
      const edges = [[project(step, 0), project(next, 0)], [project(0, step), project(0, next)]];
      edges.forEach(([a, b]) => polygon(surface,
        [a, b, lowerPoint(b, thickness), lowerPoint(a, thickness)], base));
    }

    function drawFrontPlatformEdge(surface, front, thickness, face, lip, base) {
      surface.noStroke();
      const { left, right } = front;
      polygon(surface, [left, right, lowerPoint(right, thickness), lowerPoint(left, thickness)], face);
      polygon(surface, [left, right, lowerPoint(right, 3), lowerPoint(left, 3)], lip);
      polygon(surface, [lowerPoint(left, thickness - 3), lowerPoint(right, thickness - 3),
        lowerPoint(right, thickness), lowerPoint(left, thickness)], base);
    }

    function drawGrid(surface) {
      const front = platformFront();
      drawPlatformEdges(surface, front);
      // Keep the surface above its front face, including while the layer moves.
      const ctx = surface.drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, front.y);
      ctx.clip();
      const floorExtent = (config.columns + config.rows) * 0.9;
      drawExtendedGrid(surface, floorExtent);
      ctx.restore();
    }

    function drawExtendedGrid(surface, floorExtent) {
      // Extend the projected pattern; only the original cells are navigable.
      for (let depth = 0; depth < floorExtent * 2; depth++) {
        for (let c = 0; c < floorExtent; c++) {
          const r = depth - c;
          if (r < 0 || r >= floorExtent) continue;
          const dark = (c + r) % 2 === 0;
          printedFace(surface, [project(c, r), project(c + 1, r), project(c + 1, r + 1), project(c, r + 1)],
            dark ? colors.black : colors.white, dark ? colors.white : colors.black,
            dark ? 0.65 : 0.9, (c - r) * 0.3);
        }
      }
    }
    function drawRaisedTile(tile) {
      const { c, r } = tile;
      const floor = [project(c, r), project(c + 1, r), project(c + 1, r + 1), project(c, r + 1)];
      const lift = tile.height * tile.level;
      const top = floor.map(q => ({ x: q.x, y: q.y - lift }));
      printedFace(p, [top[1], top[2], floor[2], floor[1]], colors.black, colors.white, 0.8);
      printedFace(p, [top[2], top[3], floor[3], floor[2]], colors.white, colors.black, 1);
      const dark = (c + r) % 2 === 0;
      printedFace(p, top, dark ? colors.black : colors.white, dark ? colors.white : colors.black,
        dark ? 0.65 : 0.9, (c - r) * 0.3);
    }
    function drawFloorStrings(offsetY) {
      p.push();
      p.stroke(colors.white);
      p.strokeWeight(config.stringWidth);
      p.strokeCap(p.SQUARE);
      // Tile centres put the endpoints inside the floor surface.
      const { side, depth } = config.floorAnchorTile;
      for (const anchor of [
        project(side + 0.5, depth + 0.5),
        project(depth + 0.5, side + 0.5)
      ]) {
        if (anchor.y + offsetY > 0) p.line(anchor.x, 0, anchor.x, anchor.y + offsetY);
      }
      p.pop();
    }
    function drawSign(sign) {
      const g = boardGeometry(sign);
      p.noStroke();
      p.fill(30, 30, 28, 65);
      p.ellipse(g.base.x, g.base.y, g.width * 1.3, g.width * 0.23);
      p.push();
      p.applyMatrix(1, 0, (g.bottomX - g.topX) / g.height,
        (g.bottomY - g.topY) / g.height, g.topX, g.topY);
      p.drawingContext.drawImage(posters[sign.poster], 0, 0, g.width, g.height);
      p.pop();
    }
    function drawPerson(person, time) {
      const q = position(person);
      const image = characterImages[person.characterIndex];
      const height = config.characterHeight * (0.8 + (person.cell.c + person.cell.r) / 40);
      const width = height * image.width / image.height;
      const alpha = ease(clamp((time - person.born) / config.spawnSeconds));
      p.push();
      p.drawingContext.globalAlpha = alpha;
      p.noStroke();
      p.fill(30, 30, 28, 100);
      p.ellipse(q.x, q.y, width * 0.8, height * 0.16);
      // Native image ratio and the bottom edge keep the feet on the projected floor.
      p.drawingContext.drawImage(image, q.x - width / 2, q.y - height, width, height);
      p.pop();
    }
    async function prepareFoodImage(url) {
      const image = await loadImage(url);
      const [red, blue] = await Promise.all(config.foodGlitch.chromaticColors.map(color => tintFoodImage(image, color)));
      return { image, red, blue };
    }

    async function tintFoodImage(source, color) {
      const buffer = document.createElement("canvas");
      const scale = Math.min(1, 384 / Math.max(source.width, source.height));
      buffer.width = Math.round(source.width * scale);
      buffer.height = Math.round(source.height * scale);
      const ctx = buffer.getContext("2d");
      if (!ctx) return source;
      const { width, height } = buffer;
      ctx.drawImage(source, 0, 0, width, height);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgb(${color.join(",")})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(source, 0, 0, width, height);
      try {
        return await snapshotCanvas(buffer);
      } catch {
        return source;
      } finally {
        buffer.width = buffer.height = 1;
      }
    }
    function makeFoodFragments() {
      const count = Math.floor(random(config.foodGlitch.fragmentCount[0], config.foodGlitch.fragmentCount[1] + 1));
      // Each food still picks new crops, all read from the same three decoded images.
      return buildArray(count, foodFragmentRect);
    }

    function foodFragmentRect() {
      const u = random(0.08, 0.68), v = random(0.08, 0.68);
      const large = Math.random() < 0.22;
      const w = Math.min(random(large ? 0.42 : 0.24, large ? 0.68 : 0.46), 0.94 - u);
      const h = Math.min(random(large ? 0.34 : 0.22, large ? 0.58 : 0.44), 0.94 - v);
      return { u, v, w, h };
    }
    function makeFoodParts(fragments) {
      return buildArray(fragments.length, index => ({ fragment: fragments[index], dx: 0, dy: 0,
        redX: 0, blueX: 0, zoom: 1 }));
    }
    function foodGlitchState(food, now) {
      if (!food.glitch) initializeFoodGlitch(food, now);
      const state = food.glitch;
      if (food.collectedAt) return state;
      updateFoodPressure(food, state, now);
      updateFoodPulse(state, now);
      updateFoodJitter(state, now);
      return state;
    }

    function initializeFoodGlitch(food, now) {
      const fragments = makeFoodFragments();
      food.glitch = { fragments, parts: makeFoodParts(fragments), nextState: now,
        nextPulse: now + random(0.04, 0.12), pulseUntil: now + random(...config.foodGlitch.pulseDuration),
        nextJitter: now, pressure: config.foodGlitch.baseline, strength: config.foodGlitch.baseline };
    }

    function updateFoodPressure(food, state, now) {
      if (now < state.nextState) return;
      const { tile, reachable, approaching } = foodAccessState(food);
      const baseline = config.foodGlitch.baseline;
      state.pressure = tile ? 0.68 : (approaching ? 0.42 : (people.length && !reachable ? 0.72 : baseline));
      state.nextState = now + config.foodGlitch.stateCheck + random(0, 0.08);
    }

    function foodAccessState(food) {
      const tile = raised.some(item => same(item, food));
      const paths = people.map(person => route(person.cell, food));
      const reachable = people.some((person, index) => same(person.cell, food) || paths[index].length > 0);
      const approaching = people.some((person, index) => same(person.cell, food) ||
        (paths[index].length > 0 && paths[index].length <= 3));
      return { tile, reachable, approaching };
    }

    function updateFoodPulse(state, now) {
      if (now < state.nextPulse) return;
      state.pulseUntil = now + random(...config.foodGlitch.pulseDuration);
      state.strength = Math.min(1, Math.max(config.foodGlitch.baseline, state.pressure) + random(0.12, 0.3));
      state.parts = makeFoodParts(state.fragments);
      state.nextJitter = now;
      state.nextPulse = now + random(...config.foodGlitch.pulseGap) * (1.08 - state.pressure * 0.24);
    }

    function updateFoodJitter(state, now) {
      if (now < state.nextJitter) return;
      const burst = now < state.pulseUntil;
      const travel = burst ? 0.14 + state.strength * 0.14 : 0.035 + state.pressure * 0.025;
      state.parts.forEach(part => jitterFoodPart(part, travel, burst));
      state.nextJitter = now + random(...config.foodGlitch.jitterGap);
    }

    function jitterFoodPart(part, travel, burst) {
      part.dx = random(-travel, travel);
      part.dy = random(-travel * 0.16, travel * 0.16);
      const separation = random(burst ? 0.012 : 0.006, burst ? 0.028 : 0.012);
      part.redX = -separation;
      part.blueX = separation;
      part.zoom = burst && Math.random() < 0.16 ? random(1.12, 1.38) : 1;
    }
    function drawFood(food, time) {
      const images = foodImages[food.imageIndex];
      const bounds = foodBounds(food, images.image);
      const state = foodGlitchState(food, time);
      const alpha = foodOpacity(food, time);
      const active = time < state.pulseUntil || food.collectedAt !== undefined;
      p.push();
      p.drawingContext.globalAlpha = alpha;
      // Keep the full A1 photograph monochrome; only cropped copies carry restrained colour.
      p.drawingContext.drawImage(images.image, bounds.x, bounds.y, bounds.width, bounds.height);
      state.parts.forEach(part => drawFoodFragment(part, images, bounds, alpha, active));
      p.pop();
    }

    function foodBounds(food, image) {
      const point = project(food.c + 0.5, food.r + 0.5);
      const tile = raised.find(item => same(item, food));
      const lift = tile ? tile.height * tile.level : 0;
      const scale = config.foodSize / Math.max(image.width, image.height);
      const width = image.width * scale, height = image.height * scale;
      return { x: point.x - width / 2, y: point.y - lift - height - 5, width, height };
    }

    function foodOpacity(food, time) {
      const born = ease(clamp((time - food.born) / config.spawnSeconds));
      if (food.collectedAt === undefined) return born;
      const collected = 1 - clamp((time - food.collectedAt) / config.foodGlitch.collectSeconds);
      return born * collected;
    }

    function paintCrop(image, fragment, x, y, width, height) {
      const {u, v, w, h} = fragment;
      p.drawingContext.drawImage(image, u * image.width, v * image.height,
        w * image.width, h * image.height, x, y, width, height);
    }

    function drawFoodFragment(part, images, bounds, alpha, active) {
      const fragment = part.fragment;
      const width = fragment.w * bounds.width * part.zoom;
      const height = fragment.h * bounds.height * part.zoom;
      const x = bounds.x + (fragment.u + fragment.w / 2) * bounds.width + part.dx * bounds.width;
      const y = bounds.y + (fragment.v + fragment.h / 2) * bounds.height + part.dy * bounds.height;
      p.drawingContext.globalAlpha = alpha * (active ? 0.56 : 0.3);
      paintCrop(images.image, fragment, x - width / 2, y - height / 2, width, height);
      p.drawingContext.globalAlpha = alpha * (active ? 0.14 : 0.07);
      paintCrop(images.red, fragment, x + part.redX * bounds.width - width / 2, y - height / 2, width, height);
      paintCrop(images.blue, fragment, x + part.blueX * bounds.width - width / 2, y - height / 2, width, height);
    }
    function updateFoodGlitches(now) {
      // Collected images are visual-only traces; gameplay removal happened on contact.
      collectedFoods = collectedFoods.filter(food => now - food.collectedAt < config.foodGlitch.collectSeconds);
    }
    p.draw = () => { if (running) updateFrame(p.millis() / 1000); };

    function updateFrame(now) {
      const dt = lastTime ? Math.min(0.05, now - lastTime) : 0;
      lastTime = now;
      const visitTime = now - visitStart;
      const time = Math.max(0, now - simulationStart);
      updatePuppetControls(visitTime);
      if (now >= simulationStart) updateSimulation(dt, time);
      renderFrame(time, floorEntranceOffset(visitTime));
    }

    function updateSimulation(dt, time) {
      updateSigns(time);
      updateTiles(time);
      updatePeople(dt, time);
      updateFoodGlitches(time);
    }

    function renderFrame(time, floorOffset) {
      p.background(colors.black);
      p.drawingContext.drawImage(floorImage, 0, floorOffset, W, floorHeight);
      drawFloorStrings(floorOffset);
      renderWorldObjects(time, floorOffset);
    }

    function renderWorldObjects(time, floorOffset) {
      p.push();
      p.translate(0, floorOffset);
      buildDrawObjects().sort((a, b) => a.depth - b.depth)
        .forEach(object => drawWorldObject(object, time));
      p.pop();
    }

    function buildDrawObjects() {
      const objects = [];
      addDrawObjects(objects, raised, "tile", item => item.c + item.r + 1);
      addDrawObjects(objects, signs, "sign", item => item.c + item.r + 1);
      addDrawObjects(objects, foods, "food", item => item.c + item.r + 1);
      addDrawObjects(objects, collectedFoods, "food", item => item.c + item.r + 1);
      addDrawObjects(objects, people, "person", personDepth);
      return objects;
    }

    function addDrawObjects(list, items, type, depthOf) {
      items.forEach(item => list.push({ item, type, depth: depthOf(item) }));
    }

    function personDepth(person) {
      const progress = person.next ? ((person.next.c - person.cell.c) + (person.next.r - person.cell.r)) * person.progress : 0;
      return person.cell.c + person.cell.r + 1 + progress;
    }

    function drawWorldObject(object, time) {
      if (object.type === "tile") drawRaisedTile(object.item);
      else if (object.type === "sign") drawSign(object.item);
      else if (object.type === "food") drawFood(object.item, time);
      else drawPerson(object.item, time);
    }
    p.mousePressed = (event) => {
      if (!running || p.millis() / 1000 < simulationStart || event.target !== canvas.elt) return;
      const rect = canvas.elt.getBoundingClientRect();
      const x = (event.clientX - rect.left) * W / rect.width;
      const y = (event.clientY - rect.top) * H / rect.height;
      if (x < 0 || y < 0 || x > W || y > H || !rect.width) return;
      const now = p.millis() / 1000 - simulationStart;
      const hit = [...signs].sort((a, b) => b.c + b.r - a.c - a.r)
        .find(sign => (sign.state === "up" || sign.state === "rising") && containsBoard(sign, x, y));
      if (hit) changeSign(hit, 0, now, true);
    };
  });
  return {
    start() {
      requested = true;
      holder.hidden = false;
      loading.hidden = artworkReady;
      begin();
    },
    stop() {
      requested = false;
      if (running) engine.noLoop();
      running = false;
      holder.hidden = true;
    }
  };
})();
