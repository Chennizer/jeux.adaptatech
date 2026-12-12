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
  const cuts = [];
  const lastCut = { primary: -Infinity, secondary: -Infinity };
  const backdrop = document.createElement('canvas');
  let width, height, size;
  let active = false, paused = false;
  let frame, lastTime, elapsed, arrival;
  let options = {}, goal = 5, count = 0;
  let sides, scanning, timing;
  let highlighted = 'primary';

  function resize() {
    width = canvas.width = canvas.clientWidth || innerWidth;
    height = canvas.height = canvas.clientHeight || innerHeight;
    backdrop.width = 0;
    size = Math.min(height * 0.33, width * (sides ? 0.35 : 0.62), 410);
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
    return { x: x * width, y: y * height, angle, which };
  }

  function slice(which, assisted = false) {
    if (!active || paused || count >= goal || (!assisted && !getState().ready)) return false;
    if (!sides) which = 'primary';
    cuts.push({ ...position(which), time: elapsed });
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
      ctx.fillStyle = '#efe6d9';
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
  function drawFlower() {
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
    const selected = ready && (!scanning || highlighted === which);
    const radius = size * 0.57;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = selected ? 'rgba(54,20,40,.86)' : 'rgba(43,28,42,.6)';
    ctx.fill();
    if (selected) {
      // A double outline and a marker distinguish the active scan choice without color.
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#261423';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffe39c';
      ctx.stroke();
      if (scanning) {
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
    }
    // Let the halves separate before the next flower opens in the same spot.
    // The player's next press is still accepted during the reveal.
    if (!timing) {
      const bloom = Math.min(1, Math.max(0, (elapsed - lastCut[which] - 180) / 510));
      ctx.globalAlpha = 0.25 + 0.75 * bloom;
      if (!options.reducedMotion) ctx.scale(0.3 + 0.7 * bloom, 0.3 + 0.7 * bloom);
    }
    ctx.rotate(angle);
    drawFlower();
    ctx.restore();
  }

  function drawCut(cut) {
    const t = (elapsed - cut.time) / 850;
    ctx.save();
    ctx.translate(cut.x, cut.y);
    ctx.rotate(cut.angle);
    ctx.globalAlpha = 1 - t;
    for (const side of [-1, 1]) {
      ctx.save();
      const spread = options.reducedMotion ? 0.16 : t * 0.78;
      ctx.translate(side * size * spread, options.reducedMotion ? 0 : size * (t * t - 0.4 * t));
      if (!options.reducedMotion) ctx.rotate(side * t);
      ctx.beginPath();
      ctx.rect(0, -size / 2, side * size / 2, size);
      ctx.clip();
      drawFlower();
      ctx.restore();
    }
    if (!options.reducedMotion && t < 0.48 && katana.naturalWidth) {
      const w = size * 1.12;
      const h = w * katana.height / katana.width;
      if (cut.which === 'secondary') ctx.scale(-1, 1);
      ctx.translate(0, (t / 0.48 - 0.5) * size * 1.5);
      ctx.drawImage(katana, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function render() {
    drawBackground();
    if (count < goal) {
      const {ready} = getState();
      if (timing) drawBand(ready);
      drawTarget('primary', ready);
      if (sides) drawTarget('secondary', ready);
    }
    cuts.forEach(drawCut);
  }

  function tick(time) {
    elapsed += Math.max(0, time - lastTime);
    lastTime = time;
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
    backdrop.width = 0;
  }

  function start(settings = {}) {
    if (active) return;
    options = settings;
    goal = settings.goal || 5;
    scanning = settings.access === 'scan' || settings.access === 'step';
    sides = scanning || settings.access === 'dual';
    timing = settings.mode === 'samurai' && !!settings.timing;
    highlighted = 'primary';
    lastCut.primary = lastCut.secondary = -Infinity;
    count = elapsed = 0;
    arrival = timing ? fallMs : 0;
    active = true;
    paused = false;
    if (overlay) overlay.style.display = 'none';
    canvas.style.cursor = 'default';
    resize();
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
