function createCherry() {
  // The story controller owns switch input, scanning, cues and navigation.
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('startOverlay');
  const flower = new Image();
  const background = new Image();
  const katana = new Image();
  flower.src = '../../images/samurai/cherryblossom.png';
  background.src = '../../images/samuraikata/cerisier.jpg';
  katana.src = '../../images/samurai/katana.png';
  const slash = new Audio('../../sounds/blade.mp3');
  slash.volume = 0.6;

  const bandTop = 0.49;
  const bandBottom = 0.79;
  const fallMs = 1800;
  const random = (min, max) => min + Math.random() * (max - min);
  const petals = [];
  const cuts = [];
  const lastCut = { primary: -Infinity, secondary: -Infinity };
  const backdrop = document.createElement('canvas');
  let width, height, size;
  let active = false, paused = false;
  let frame, lastTime, elapsed, arrival;
  let options = {}, goal = 5, count = 0;
  let sides, scanning, timing;
  let freeFall, swirling, nextSpawn;
  let highlighted = 'primary';

  function resize() {
    width = canvas.width = canvas.clientWidth || innerWidth;
    height = canvas.height = canvas.clientHeight || innerHeight;
    backdrop.width = 0;
    size = Math.min(height * 0.33, width * (sides ? 0.35 : 0.62), 410);
    if (freeFall && !swirling) {
      petals.length = 0;
      ensureVisibleFlower();
    }
    render();
  }

  function getState() {
    const ready = active && !paused && count < goal && (!timing || elapsed >= arrival);
    const action = !ready ? 'wait' : timing ? 'timing' : sides ? 'sides' : 'slice';
    return { ready, action, sides, timing, highlighted };
  }

  // Both sides enter the target band together and remain there until a press.
  // The same timing window works even with very long scan intervals.
  function position(which) {
    const left = which === 'primary';
    const x = sides ? (left ? 0.25 : 0.75) : 0.5;
    const amount = (elapsed - (timing ? arrival : Math.max(0, lastCut[which]))) / fallMs;
    let y = 0.54 + Math.min(1, Math.max(0, amount)) * 0.06;
    if (timing) y = bandTop + Math.min(0.15, amount * 0.18);
    if (options.reducedMotion) y = timing && amount < 0 ? 0.32 : 0.6;
    const angle = options.reducedMotion ? 0 : 0.12 * Math.sin(elapsed / 950 + (left ? 0 : 2));
    return { x: x * width, y: y * height, angle, size };
  }

  // Reuse the story's opening swirl in single-switch play. The first press
  // can cut any time, even before the swirl gives way to falling flowers.
  function startSwirl() {
    for (let i = 0; i < 50; i++) {
      petals.push({
        radius: random(20, 220), orbit: random(0, Math.PI * 2),
        drift: random(16, 42), speed: random(2.2, 4.2) * (Math.random() < 0.5 ? -1 : 1),
        size: random(40, 100), angle: random(-Math.PI, Math.PI), spin: random(-1.6, 1.6)
      });
    }
    updatePetals(0);
  }

  function spawnFlower(visible) {
    const diameter = Math.min(random(216, 414), height * 0.5, width * 0.62);
    petals.push({
      size: diameter, angle: random(-Math.PI, Math.PI), spin: random(-0.5, 0.5),
      x: random(diameter / 2, width - diameter / 2),
      y: visible ? height * 0.36 : -diameter - random(0, 100),
      vx: random(-12, 12), vy: random(40, 95)
    });
    nextSpawn = elapsed + 1400;
  }

  function visible(p) {
    return p.x > 0 && p.x < width && p.y > 0 && p.y < height * 0.8;
  }

  function ensureVisibleFlower() {
    if (petals.some(visible)) return;
    if (petals.length >= 5) petals.shift();
    spawnFlower(true);
  }

  function updatePetals(dt) {
    if (swirling) {
      const progress = Math.max(0, (elapsed - 3000) / 2000);
      const burst = progress * progress * (3 - 2 * progress);
      const blast = Math.max(0, (elapsed - 4650) / 350);
      for (const p of petals) {
        p.orbit += p.speed * (1 + 0.6 * burst) * dt;
        p.radius += (p.drift + 1800 * burst + 2200 * blast) * dt;
        p.angle += p.spin * dt;
        p.x = width / 2 + Math.cos(p.orbit) * p.radius;
        p.y = height * 0.55 + elapsed * 0.012 + Math.sin(p.orbit) * p.radius;
      }
      if (elapsed < 5000 && petals.some(visible)) return;
      swirling = false;
      petals.length = 0;
    }
    if (elapsed >= nextSpawn && petals.length < 5) spawnFlower(false);
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.y > height + p.size / 2 + 40) petals.splice(i, 1);
    }
    ensureVisibleFlower();
  }

  function slice(which, assisted = false) {
    if (!active || paused || count >= goal || (!assisted && !getState().ready)) return false;
    if (!sides) which = 'primary';
    let target = position(which);
    if (freeFall) {
      const index = petals.findIndex(visible);
      if (index !== -1) target = petals.splice(index, 1)[0];
      if (swirling) {
        swirling = false;
        petals.length = 0;
      }
      ensureVisibleFlower();
    }
    cuts.push({ ...target, time: elapsed, which });
    lastCut[which] = elapsed;
    backdrop.width = 0;
    count++;
    arrival = elapsed + (timing ? fallMs : 0);
    if (!options.muted) {
      slash.currentTime = 0;
      slash.play().catch(() => {});
    }
    render();
    return true;
  }

  function drawBackground() {
    if (!background.naturalWidth) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      return;
    }
    // Rebuild the watercolor only after a change, avoiding a full-screen filter each frame.
    if (!backdrop.width) {
      backdrop.width = width;
      backdrop.height = height;
      const layer = backdrop.getContext('2d');
      const scale = Math.max(width / background.width, height / background.height);
      const w = background.width * scale, h = background.height * scale;
      const color = Math.min(1, count / Math.min(goal, 5));
      layer.filter = 'grayscale(' + (1 - color) + ')';
      layer.drawImage(background, (width - w) / 2, (height - h) / 2, w, h);
    }
    ctx.drawImage(backdrop, 0, 0);
  }

  // Keep a recognizable target even while the flower artwork is loading.
  function drawFlower(size) {
    if (flower.naturalWidth) {
      ctx.drawImage(flower, -size / 2, -size / 2, size, size);
      return;
    }
    ctx.save();
    ctx.fillStyle = '#ffc9d4';
    ctx.strokeStyle = '#7e344c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.rotate(Math.PI * 2 / 5);
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.22, size * 0.17, size * 0.23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBand(ready) {
    const y = height * bandTop, h = height * (bandBottom - bandTop);
    ctx.save();
    ctx.fillStyle = ready ? 'rgba(14,77,67,.76)' : 'rgba(29,25,34,.65)';
    ctx.fillRect(0, y, width, h);
    if (!ready) ctx.setLineDash([16, 10]);
    ctx.strokeStyle = ready ? '#fff3ac' : '#fff';
    ctx.lineWidth = ready ? 5 : 3;
    ctx.strokeRect(-5, y + 3, width + 10, h - 6);
    ctx.restore();
  }

  function drawTarget(which, ready) {
    const {x, y, angle} = position(which);
    ctx.save();
    ctx.translate(x, y);
    if (scanning && ready && highlighted === which) {
      // A double outline and a marker distinguish the active scan choice without color.
      const radius = size * 0.57;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#261423';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffe39c';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-radius * 0.19, -radius * 1.26);
      ctx.lineTo(radius * 0.19, -radius * 1.26);
      ctx.lineTo(0, -radius);
      ctx.closePath();
      ctx.fillStyle = '#ffe39c';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#261423';
      ctx.stroke();
    }
    // Let the halves separate before the next flower opens in the same spot.
    // The player's next press is still accepted during the reveal.
    if (!timing) {
      const bloom = Math.min(1, Math.max(0, (elapsed - lastCut[which] - 180) / 510));
      ctx.globalAlpha = 0.25 + 0.75 * bloom;
      if (!options.reducedMotion) ctx.scale(0.3 + 0.7 * bloom, 0.3 + 0.7 * bloom);
    }
    ctx.rotate(angle);
    drawFlower(size);
    ctx.restore();
  }

  function drawCut(cut) {
    const {size} = cut;
    const age = (elapsed - cut.time) / 1000;
    const t = age / 0.85;
    ctx.save();
    ctx.translate(cut.x, cut.y);
    ctx.globalAlpha = 1 - t;
    for (const side of [-1, 1]) {
      ctx.save();
      // Match the original's split, spin and gravity for each half.
      const spread = options.reducedMotion ? size * 0.16 : 190 * 0.75 * age;
      const drop = options.reducedMotion ? 0 : age * (210 * age - 190 * 0.25);
      ctx.translate(side * (size / 4 + spread), drop);
      ctx.rotate(cut.angle + (options.reducedMotion ? 0 : side * 1.2 * age));
      ctx.translate(-side * size / 4, 0);
      ctx.beginPath();
      ctx.rect(0, -size / 2, side * size / 2, size);
      ctx.clip();
      drawFlower(size);
      ctx.restore();
    }
    if (!options.reducedMotion && t < 0.48 && katana.naturalWidth) {
      const w = Math.min(size * 1.12, 124);
      const h = w * katana.height / katana.width;
      if (cut.which === 'secondary') ctx.scale(-1, 1);
      ctx.translate(0, (t / 0.48 - 0.5) * size * 1.5);
      ctx.drawImage(katana, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function render() {
    drawBackground();
    if (count < goal && freeFall) {
      for (const p of petals) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        drawFlower(p.size);
        ctx.restore();
      }
    } else if (count < goal) {
      const {ready} = getState();
      if (timing) drawBand(ready);
      drawTarget('primary', ready);
      if (sides) drawTarget('secondary', ready);
    }
    cuts.forEach(drawCut);
  }

  function tick(time) {
    const dt = Math.max(0, time - lastTime);
    elapsed += dt;
    lastTime = time;
    if (freeFall && count < goal) updatePetals(Math.min(0.033, dt / 1000));
    while (cuts.length && elapsed - cuts[0].time >= 850) cuts.shift();
    render();
    frame = requestAnimationFrame(tick);
  }

  function pause(flag) {
    if (!active || paused === flag) return;
    paused = flag;
    if (paused) {
      cancelAnimationFrame(frame);
      slash.pause();
    } else {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function stop() {
    active = false;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    slash.pause();
    cuts.length = 0;
    petals.length = 0;
    backdrop.width = 0;
  }

  function start(settings = {}) {
    if (active) return;
    options = settings;
    goal = settings.goal || 5;
    scanning = settings.access === 'scan' || settings.access === 'step';
    sides = scanning || settings.access === 'dual';
    timing = settings.mode === 'samurai' && !!settings.timing;
    freeFall = !sides && !timing && !settings.reducedMotion;
    swirling = freeFall;
    highlighted = 'primary';
    lastCut.primary = lastCut.secondary = -Infinity;
    count = elapsed = 0;
    arrival = timing ? fallMs : 0;
    active = true;
    paused = false;
    if (overlay) overlay.style.display = 'none';
    canvas.style.cursor = 'default';
    resize();
    if (swirling) startSwirl();
    window.addEventListener('resize', resize);
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  return {
    start, stop, pause, getState,
    getProgress: () => count,
    highlight(which) { highlighted = which; },
    press: (which = 'primary') => slice(which),
    release() {},
    assist: () => slice(highlighted, true)
  };
}
