// Independent p5 sketch keeps the film texture separate from scene timing.
// Animation timing follows the supplemental lesson: https://renickbell.net/doku.php?id=p5js-animation
const FILM_SETTINGS = {
  overallOpacity: 1,
  grainOpacity: 0.02,
  dustSize: [1.5, 5.5],
  dustOpacity: [0.22, 0.62],
  brightDustOpacity: 0.8,
  dustInterval: [0.045, 0.14],
  fiberOpacity: [0.2, 0.45],
  fiberInterval: [3, 9],
  scratchOpacity: [0.15, 0.4],
  scratchWidth: [0.5, 1.5],
  scratchLifetime: [0.2, 0.8],
  scratchInterval: [2, 5],
  refreshRate: 12
};

new p5((p) => {
  const settings = FILM_SETTINGS;
  const marks = [];
  const grainFrames = [];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let grainIndex = 0;
  let nextDust = 0;
  let nextFiber = 0;
  let nextScratch = 0;
  const range = (min, max) => p.random(min, max);
  const scale = () => Math.max(0.5, Math.min(2, p.width / 1920, p.height / 1080));

  function makeGrain() {
    for (let frame = 0; frame < 4; frame++) {
      const image = p.createImage(512, 288);
      image.loadPixels();
      for (let i = 0; i < image.pixels.length; i += 4) {
        const shade = p.random() < 0.5 ? 0 : 255;
        image.pixels[i] = image.pixels[i + 1] = image.pixels[i + 2] = shade;
        image.pixels[i + 3] = Math.floor(255 * settings.grainOpacity * range(0.3, 1));
      }
      image.updatePixels();
      grainFrames.push(image);
    }
  }

  function addDust(now) {
    const s = scale();
    const cx = p.random(p.width);
    const cy = p.random(p.height);
    const count = Math.floor(range(2, 7));
    const clustered = p.random() < 0.22;
    for (let n = 0; n < count; n++) marks.push(makeDustMark(now, cx, cy, clustered, s));
  }

  function makeDustMark(now, cx, cy, clustered, factor) {
    const size = range(...settings.dustSize) * factor * (p.random() < 0.08 ? 1.5 : 1);
    const vertices = makeDustVertices(size);
    return { type: "dust", x: dustX(cx, clustered, factor), y: dustY(cy, clustered, factor),
      vertices, opacity: dustOpacity(), born: now, life: range(0.09, 0.28) };
  }

  function makeDustVertices(size) {
    const sides = Math.floor(range(5, 10));
    const aspect = range(0.35, 1.3);
    const vertices = [];
    for (let i = 0; i < sides; i++) {
      const angle = i / sides * p.TWO_PI;
      const radius = size * range(0.25, 0.65);
      vertices.push([Math.cos(angle) * radius, Math.sin(angle) * radius * aspect]);
    }
    return vertices;
  }

  function dustX(center, clustered, factor) {
    return clustered ? center + range(-22, 22) * factor : p.random(p.width);
  }

  function dustY(center, clustered, factor) {
    return clustered ? center + range(-28, 28) * factor : p.random(p.height);
  }

  function dustOpacity() {
    return p.random() < 0.1 ? settings.brightDustOpacity : range(...settings.dustOpacity);
  }

  function addScratch(now) {
    const s = scale();
    const length = p.random() < 0.35 ? p.height * range(0.8, 1.12) : p.height * range(0.12, 0.55);
    marks.push({ type: "scratch", x: p.random(p.width),
      y: range(Math.min(0, p.height - length), Math.max(0, p.height - length)),
      segments: scratchSegments(length, s), width: range(...settings.scratchWidth) * s,
      opacity: range(...settings.scratchOpacity), born: now, life: range(...settings.scratchLifetime) });
  }

  function scratchSegments(length, factor) {
    const segments = [];
    let x = 0;
    for (let y = 0; y < length; y += range(10, 35) * factor) {
      const nextX = x + range(-0.8, 0.8) * factor;
      if (p.random() > 0.13) segments.push([x, y, nextX, Math.min(length, y + range(10, 34) * factor)]);
      x = nextX;
    }
    return segments;
  }

  function addFiber(now) {
    const length = range(9, 30) * scale();
    marks.push({ type: "fiber", x: p.random(p.width), y: p.random(p.height),
      angle: p.random(p.TWO_PI), length, bend: range(-0.7, 0.7) * length,
      opacity: range(...settings.fiberOpacity), born: now, life: range(0.25, 0.75) });
  }

  function drawMark(mark, opacity) {
    p.push();
    p.translate(mark.x, mark.y);
    if (mark.type === "dust") drawDust(mark, opacity);
    else drawFiberOrScratch(mark, opacity);
    p.pop();
  }

  function drawDust(mark, opacity) {
    p.noStroke();
    // Three uneven outlines soften the edge of each irregular particle.
    [[1.35, 0.16], [1, 0.42], [0.65, 0.58]].forEach(([size, alpha]) => {
      p.push();
      p.scale(size);
      drawDustShape(mark.vertices, opacity * alpha);
      p.pop();
    });
  }

  function drawDustShape(vertices, opacity) {
    p.fill(248, 247, 239, 255 * opacity);
    p.beginShape();
    vertices.forEach(([x, y]) => p.vertex(x, y));
    p.endShape(p.CLOSE);
  }

  function drawFiberOrScratch(mark, opacity) {
    p.noFill();
    p.stroke(248, 247, 239, 255 * opacity);
    p.strokeWeight(mark.type === "scratch" ? mark.width : 0.9 * scale());
    if (mark.type === "scratch") drawScratch(mark.segments);
    else drawFiber(mark);
  }

  function drawScratch(segments) {
    segments.forEach(([x1, y1, x2, y2]) => p.line(x1, y1, x2, y2));
  }

  function drawFiber(mark) {
    p.rotate(mark.angle);
    p.bezier(0, 0, mark.length * 0.3, mark.bend,
      mark.length * 0.7, mark.bend, mark.length, 0);
  }

  function schedule(now) {
    nextDust = now + range(...settings.dustInterval);
    nextFiber = now + range(...settings.fiberInterval);
    nextScratch = now + range(...settings.scratchInterval);
  }

  p.setup = () => {
    p.pixelDensity(1);
    const canvas = p.createCanvas(window.innerWidth, window.innerHeight);
    canvas.parent("film-overlay");
    canvas.elt.style.opacity = settings.overallOpacity;
    p.frameRate(settings.refreshRate);
    makeGrain();
    schedule(p.millis() / 1000);
    if (reducedMotion.matches) p.noLoop();
  };

  p.draw = () => {
    const now = p.millis() / 1000;
    p.clear();
    p.push();
    p.noSmooth();
    p.image(grainFrames[grainIndex++ % grainFrames.length], 0, 0, p.width, p.height);
    p.pop();
    if (!reducedMotion.matches) {
      if (now >= nextDust) {
        addDust(now);
        nextDust = now + range(...settings.dustInterval);
      }
      if (now >= nextFiber) {
        addFiber(now);
        nextFiber = now + range(...settings.fiberInterval);
      }
      if (now >= nextScratch) {
        addScratch(now);
        nextScratch = now + range(...settings.scratchInterval);
      }
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      const mark = marks[i];
      const age = (now - mark.born) / mark.life;
      if (age >= 1) {
        marks.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, age * 8 + 0.5, (1 - age) * 6);
      drawMark(mark, mark.opacity * fade);
    }
  };

  p.windowResized = () => {
    p.resizeCanvas(window.innerWidth, window.innerHeight);
    marks.length = 0;
    if (reducedMotion.matches) p.redraw();
  };

  reducedMotion.addEventListener("change", () => {
    marks.length = 0;
    const now = p.millis() / 1000;
    nextDust = now + range(...settings.dustInterval);
    nextFiber = now + range(...settings.fiberInterval);
    nextScratch = now + range(...settings.scratchInterval);
    if (reducedMotion.matches) {
      p.noLoop();
      p.redraw();
    } else {
      p.loop();
    }
  });
}, "film-overlay");
