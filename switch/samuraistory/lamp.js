function createLanterns() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const layout = document.getElementById('layout');
  const panel = layout.querySelector('#modePanel');
  const tiles = [...panel.querySelectorAll('.mode-tile')];
  const SLOT_COUNT = 5;
  const LIFT_MS = 1100;
  const labels = {
    en: {chi: 'Light', katana: 'Release'},
    fr: {chi: 'Allumer', katana: 'Libérer'},
    ja: {chi: '灯す', katana: '放す'}
  };

  // These tiles are cues. The story controller owns the accessible controls.
  const style = document.createElement('style');
  style.textContent = `
    #layout { display:flex; width:100%; height:100%; overflow:hidden; }
    #layout #playArea { flex:1; position:relative; min-height:0; min-width:0; }
    #layout #game { position:absolute; inset:0; width:100%; height:100%; display:block; }
    #layout #modePanel {
      display:grid; align-items:center; width:clamp(96px,18vw,280px); padding:1.5vw;
      background:linear-gradient(165deg,#141724,#090c12 75%);
    }
    #modePanel #modeSelector {
      display:flex; flex-direction:column; align-items:center; gap:clamp(12px,4vh,40px);
    }
    #modePanel .mode-tile {
      width:min(100%,28vh); aspect-ratio:1; pointer-events:none; opacity:.65;
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      gap:5%; border-radius:clamp(10px,1.5vw,24px); border:2px solid #384155;
    }
    #modePanel .mode-tile.active {
      opacity:1; border:3px solid #ffdc94; background:#29232a;
      box-shadow:0 0 0 2px #11111c,0 0 24px #ffc55b44;
    }
    #modePanel .mode-tile.active[data-mode="chi"] {
      border-color:#91ebff; background:#0a2839; box-shadow:0 0 0 2px #11111c,0 0 24px #61d7ff44;
    }
    #modePanel .mode-tile img { width:70%; height:60%; object-fit:contain; }
    #modePanel .mode-tile .label {
      font-size:clamp(11px,min(1.5vw,3vh),22px);
      line-height:1.1; font-weight:700; letter-spacing:.02em; color:#fff;
    }
    @media (orientation:portrait) {
      #layout {flex-direction:column-reverse;}
      #layout #modePanel {width:100%; max-width:none; padding:14px;}
      #modePanel #modeSelector {flex-direction:row; justify-content:center; gap:9vw;}
      #modePanel .mode-tile {width:min(30vw,16vh);}
      #modePanel .mode-tile .label {font-size:clamp(12px,3.6vw,20px);}
    }
  `;
  layout.appendChild(style);

  function image(src) {
    const img = new Image();
    img.src = src;
    return img;
  }
  const background = image('../../images/samuraikata/texte1.jpg');
  const closed = [1, 2].map(i => image(`../../images/samurai/closedlamp${i}.png`));
  const lit = [1, 2].map(i => image(`../../images/samurai/litlamp${i}.png`));
  const lightSounds = [1, 2, 3].map(i => new Audio(`../../sounds/samurai/lamplit${i}.mp3`));
  const drawSound = new Audio('../../sounds/katana.mp3');
  const releaseSound = new Audio('../../sounds/blade.mp3');
  const sounds = [...lightSounds, drawSound, releaseSound];

  let options, started = false, paused = false, frame = 0, lastTime = 0;
  let elapsed = 0, scanElapsed = 0, liftedAt = 0, finaleAt = 0;
  let selected = 0, released = 0, phase = 'wait';
  let slots = [], flying = [];
  let W, H, spacing, lampW, lampH, groundY, restY;
  let stars, fireflies, distant, nextStar;
  const backdrop = document.createElement('canvas');
  let backgroundProgress = -1;

  function play(sound) {
    if (options.muted) return;
    sound.currentTime = 0;
    sound.volume = 0.75;
    sound.play().catch(() => {});
  }

  function cue() {
    if (!options.muted) options.cue?.();
  }

  function setPhase(next) {
    phase = next;
    const icon = next === 'closed' ? 'chi' : next === 'lit' ? 'katana' : null;
    for (const tile of tiles) tile.classList.toggle('active', tile.dataset.mode === icon);
  }

  function automaticRelease() {
    return options.access === 'auto' || (options.access === 'single' && options.mode === 'story');
  }

  function getState() {
    if (!started || paused || phase === 'wait' || phase === 'lifting') {
      return {ready: false, action: 'wait', complete: started && released >= options.goal};
    }
    let action = 'light';
    if (phase === 'lit') action = 'free';
    else if (automaticRelease()) action = 'lantern';
    else if (options.access === 'scan' || options.access === 'step') action = 'chooseLamp';
    return {ready: true, action, slot: selected + 1};
  }

  // Never move remaining choices when a lantern departs. Refill in batches.
  function fillSlots() {
    slots = Array(SLOT_COUNT).fill(true);
    selected = 0;
    scanElapsed = 0;
  }

  function advanceSelection() {
    const previous = selected;
    do {
      selected = (selected + 1) % SLOT_COUNT;
    } while (!slots[selected] && selected !== previous);
    scanElapsed = 0;
    if (selected !== previous && (options.access === 'scan' || options.access === 'step')) cue();
  }

  function freeLantern() {
    play(releaseSound);
    flying.push({slot: selected, born: elapsed});
    slots[selected] = false;
    released++;
    if (released >= options.goal) {
      finaleAt = elapsed;
      setPhase('wait');
      return;
    }
    setPhase('closed');
    if (slots.some(Boolean)) advanceSelection();
    else fillSlots();
  }

  function press(which = 'primary') {
    if (!getState().ready) return false;
    if (options.access === 'step' && which === 'secondary' && phase === 'closed') {
      advanceSelection();
      return true;
    }
    const expected = options.access === 'dual' && phase === 'lit' ? 'secondary' : 'primary';
    if (which !== expected) {
      cue();
      return false;
    }
    if (phase === 'closed') {
      play(lightSounds[Math.floor(Math.random() * lightSounds.length)]);
      liftedAt = elapsed;
      setPhase('lifting');
    } else {
      freeLantern();
    }
    return true;
  }

  function update(dt) {
    elapsed += dt;
    if (phase === 'closed' && options.access === 'scan') {
      scanElapsed += dt;
      if (scanElapsed >= options.scanMs) advanceSelection();
    }
    if (phase === 'lifting' && elapsed - liftedAt >= LIFT_MS) {
      if (automaticRelease()) freeLantern();
      else {
        setPhase('lit');
        play(drawSound);
      }
    }
    const flightMs = options.reducedMotion ? 550 : 5400;
    flying = flying.filter(l => elapsed - l.born < flightMs);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(bounds.width));
    H = Math.max(1, Math.round(bounds.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spacing = W / SLOT_COUNT;
    lampH = Math.min(spacing * 1.08, H * 0.34);
    lampW = lampH * 2 / 3;
    groundY = H * 0.91 - lampH / 2;
    restY = groundY - H * 0.2;
    backdrop.width = W;
    backdrop.height = H;
    backgroundProgress = -1;
    render();
  }

  // Cache the color reveal so the large watercolor is only filtered at milestones.
  function drawBackground() {
    if (!background.naturalWidth) {
      ctx.fillStyle = '#001028';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const progress = Math.min(1, released / Math.min(SLOT_COUNT, options.goal));
    if (backgroundProgress !== progress) {
      const surface = backdrop.getContext('2d');
      const scale = Math.max(W / background.width, H / background.height);
      const w = background.width * scale, h = background.height * scale;
      surface.filter = `grayscale(${(1 - progress) * 100}%)`;
      surface.drawImage(background, (W-w)/2, (H-h)/2, w, h);
      backgroundProgress = progress;
    }
    ctx.drawImage(backdrop, 0, 0, W, H);
  }

  function glow(x, y, r, alpha) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(255,201,94,${alpha})`);
    glow.addColorStop(1, 'rgba(255,201,94,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x-r, y-r, r*2, r*2);
  }

  const particles = n => Array.from({length: n}, () => ({
    u: Math.random(), v: Math.random(), speed: Math.random() + 0.5, phase: Math.random() * Math.PI * 2
  }));

  function ambience(time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffe8c3';
    for (const s of stars) {
      ctx.globalAlpha = 0.3 + 0.24 * Math.sin(time * 2 * s.speed + s.phase);
      ctx.fillRect(W*s.u, H*s.v, s.speed*2, s.speed*2);
    }
    for (const f of fireflies) {
      const x = W*f.u + 10*Math.cos(f.phase + time);
      const y = H*(0.68 + 0.22*f.v) + 6*Math.sin(f.phase + time);
      ctx.globalAlpha = 0.6 + 0.36*Math.sin(f.phase + time * f.speed * 4);
      glow(x, y, 10, 0.4);
      ctx.fillStyle = '#f8f3af';
      ctx.beginPath();
      ctx.arc(x, y, 2*f.speed, 0, 2*Math.PI);
      ctx.fill();
    }
    for (const l of distant) {
      const x = W*l.u + Math.sin(time + l.phase)*6;
      const y = H*(1 - ((l.v + time*l.speed/50) % 1));
      const h = 20*l.speed;
      const img = lit[l.u > 0.5 ? 1 : 0];
      ctx.globalAlpha = 0.32;
      glow(x, y, h*2, 0.5);
      if (img.naturalWidth) ctx.drawImage(img, x-h/3, y-h/2, h*2/3, h);
    }
    if (time > nextStar) {
      const t = (time-nextStar)/1.2;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffefb7';
      ctx.beginPath();
      ctx.moveTo(t*W, (0.16 + t*0.18)*H);
      ctx.lineTo((t-0.1)*W, (0.14 + t*0.18)*H);
      ctx.stroke();
      if (t >= 1.1) nextStar = time + 18 + Math.random()*27;
    }
    ctx.restore();
  }

  function drawLamp(slot, x, y, illuminated) {
    const img = (illuminated ? lit : closed)[slot % 2];
    if (illuminated) glow(x, y, lampH, 0.7);
    if (img.naturalWidth) ctx.drawImage(img, x-lampW/2, y-lampH/2, lampW, lampH);
    else {
      // A missing or slow image must never block play.
      ctx.fillStyle = illuminated ? '#ffc54a' : '#e7d5b3';
      ctx.strokeStyle = '#39200e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, lampW*0.4, lampH*0.45, 0, 0, 2*Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  function tether(x, y, snap = 0) {
    const top = y + lampH*0.4;
    const cut = (top + H)/2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = 1 - snap;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, cut - snap*(cut-top));
    ctx.moveTo(x, H);
    ctx.lineTo(x, cut + snap*(H-cut));
    ctx.strokeStyle = '#3b2113';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#e6bb86';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function focusRing(x, y) {
    const edge = Math.min(spacing*0.43, lampW*0.65);
    const top = y - lampH*0.56;
    const size = Math.min(19, spacing*0.18, H*0.035);
    const width = Math.min(5, spacing*0.04);
    const accent = phase === 'closed' ? '#83efff' : '#ffdd80';
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x-edge, top, edge*2, lampH*1.12, size);
    else ctx.rect(x-edge, top, edge*2, lampH*1.12);
    ctx.strokeStyle = '#071320';
    ctx.lineWidth = width*2;
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = width;
    ctx.stroke();
    // Shape and position provide the same cue with or without color.
    ctx.beginPath();
    ctx.moveTo(x, top - size*0.42);
    ctx.lineTo(x-size, top - size*1.55);
    ctx.lineTo(x+size, top - size*1.55);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#071320';
    ctx.lineWidth = width*0.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    const time = options.reducedMotion ? 0 : elapsed/1000;
    drawBackground();
    ambience(time);
    // A festival of distant lights celebrates the final release.
    if (released >= options.goal) {
      const t = options.reducedMotion ? 1 : Math.min(1, (elapsed - finaleAt)/1800);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 2*t);
      for (const [i, l] of fireflies.entries()) {
        const h = lampH * (0.12 + l.u*0.18);
        const x = (i + 0.5)*W/fireflies.length;
        const y = H * (1 - t*(0.22 + l.v*0.68));
        glow(x, y, h, 0.65);
        const img = lit[i%2];
        if (img.naturalWidth) ctx.drawImage(img, x-h/3, y-h/2, h*2/3, h);
      }
      ctx.restore();
    }
    for (const l of flying) {
      const age = elapsed - l.born;
      const t = age / 5400;
      const x = spacing*(l.slot+0.5);
      ctx.save();
      if (options.reducedMotion) {
        ctx.globalAlpha = 1 - age/550;
        drawLamp(l.slot, x, restY, true);
      } else {
        if (age < 600) tether(x, restY, age/600);
        const drift = spacing * (0.12*Math.sin(t*8) + (l.slot%2 ? -1 : 1)*0.18*t);
        drawLamp(l.slot, x + drift, restY - t*(restY+lampH), true);
      }
      ctx.restore();
    }
    for (let i=0; i<SLOT_COUNT; i++) {
      if (!slots[i]) continue;
      const x = spacing*(i+0.5);
      const focused = i === selected && phase !== 'wait';
      const illuminated = focused && phase !== 'closed';
      const fraction = options.reducedMotion ? 1 : Math.min(1, (elapsed-liftedAt)/LIFT_MS);
      const lift = illuminated ? 1 - (1-fraction)**3 : 0;
      const y = groundY + (restY-groundY)*lift;
      tether(x, y);
      drawLamp(i, x, y + 2*Math.sin(time*1.5 + i), illuminated);
      if (focused) focusRing(x, y);
    }
  }

  function tick(now) {
    if (!started || paused) return;
    update(Math.max(0, now-lastTime));
    lastTime = now;
    render();
    frame = requestAnimationFrame(tick);
  }

  function pause(flag) {
    if (!started || paused === flag) return;
    paused = flag;
    if (paused) {
      cancelAnimationFrame(frame);
      sounds.forEach(sound => sound.pause());
    } else {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function start(settings = {}) {
    if (started) return;
    options = {access: 'single', mode: 'story', goal: 5, scanMs: 3000, ...settings};
    for (const tile of tiles) {
      tile.querySelector('.label').textContent = (labels[options.lang] || labels.en)[tile.dataset.mode];
    }
    started = true;
    paused = false;
    elapsed = released = 0;
    flying = [];
    stars = particles(60);
    fireflies = particles(22);
    distant = particles(10);
    nextStar = 18 + Math.random()*27;
    fillSlots();
    setPhase('closed');
    window.addEventListener('resize', resize);
    resize();
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    pause(true);
    started = false;
    window.removeEventListener('resize', resize);
  }

  return {
    start, stop, pause, getState, press,
    getProgress: () => released,
    release() {},
    assist: () => press(options?.access === 'dual' && phase === 'lit' ? 'secondary' : 'primary')
  };
}
