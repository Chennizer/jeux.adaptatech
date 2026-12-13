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
    #layout {
      display:flex; width:100%; height:100%; overflow:hidden; background:#000;
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
    }
    #layout #playArea { flex:1; position:relative; min-height:0; min-width:0; background:#000; }
    #layout #game { position:absolute; inset:0; width:100%; height:100%; display:block; }
    #layout #modePanel {
      position:relative; display:flex; align-items:center; justify-content:center;
      width:clamp(180px,20vw,320px); padding:clamp(32px,5vh,72px) clamp(16px,1.8vw,32px);
      background:#050505; border-right:1px solid rgba(255,255,255,.04);
      box-shadow:10px 0 26px rgba(0,0,0,.55); pointer-events:none;
    }
    #modePanel .panel-ornaments { position:absolute; inset:0; overflow:hidden; }
    #modePanel .branch-corner {
      position:absolute; width:clamp(110px,14vw,160px); opacity:.18;
      filter:blur(.2px) drop-shadow(0 6px 10px rgba(0,0,0,.55));
      bottom:clamp(18px,6vh,32px); left:clamp(12px,2vw,28px); transform:rotate(-12deg);
    }
    #modePanel #modeSelector {
      display:flex; flex-direction:column; width:100%; align-items:center;
      gap:clamp(36px,5vh,48px); color:#f8eacb; text-transform:uppercase;
    }
    #modePanel .mode-tile {
      position:relative; width:min(100%,clamp(120px,16vw,220px),32vh); aspect-ratio:1;
      display:flex; align-items:center; justify-content:center;
      background:rgba(18,18,22,.92); border:1px solid rgba(255,255,255,.08);
      border-radius:24px; box-shadow:0 12px 26px rgba(0,0,0,.5);
    }
    #modePanel .mode-tile.active {
      border-color:rgba(255,210,120,.6); box-shadow:0 16px 36px rgba(255,180,60,.24);
    }
    #modePanel .mode-tile img {
      width:68%; height:68%; object-fit:contain; filter:drop-shadow(0 6px 10px rgba(0,0,0,.55));
    }
    #modePanel .mode-tile .label {
      position:absolute; bottom:-28px; font-size:13px; line-height:1.2;
      letter-spacing:.12em; color:rgba(255,240,200,.75); text-shadow:0 2px 6px rgba(0,0,0,.6);
    }
    #modePanel .mode-tile.active .label { color:#fff0c8; }
    @media (max-width:820px), (max-height:480px) {
      #layout #modePanel { width:clamp(96px,20vw,172px); padding:12px 10px 36px; }
      #modePanel .mode-tile { width:min(100%,29vh); border-radius:16px; }
    }
    @media (orientation:landscape) and (max-height:480px) {
      #layout #modePanel { padding-top:64px; }
      #modePanel .mode-tile { width:min(100%,29vh,calc(50dvh - 68px)); }
    }
    @media (orientation:portrait) {
      #layout {flex-direction:column-reverse;}
      #layout #modePanel {width:100%; padding:12px 10px max(36px,env(safe-area-inset-bottom));}
      #modePanel #modeSelector {flex-direction:row; justify-content:center; gap:9vw;}
      #modePanel .mode-tile {width:min(30vw,16vh);}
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
  const chi = image('../../images/samurai/transparentchi.png');
  const katana = image('../../images/samurai/katana.png');
  const lightSounds = [1, 2, 3].map(i => new Audio(`../../sounds/samurai/lamplit${i}.mp3`));
  const drawSound = new Audio('../../sounds/katana.mp3');
  const releaseSound = new Audio('../../sounds/blade.mp3');
  const sounds = [...lightSounds, drawSound, releaseSound];

  let options, started = false, paused = false, frame = 0, lastTime = 0;
  let elapsed = 0, scanElapsed = 0, liftedAt = 0, finaleAt = 0;
  let selected = 0, released = 0, phase = 'wait';
  let slots = [], flying = [];
  let W, H, spacing, lampH;
  // Vary size, sway and rope angle as in the illustrated game. Each lantern
  // keeps its own lane so the order never changes during a scan or resize.
  const lanterns = Array.from({length:SLOT_COUNT}, (_, i) => ({
    type: i % 2, scale: 0.78 + Math.random()*0.22,
    offset: Math.random()*0.12 - 0.06, anchor: Math.random()*2 - 1,
    phase: Math.random()*Math.PI*2, frequency: 0.2 + Math.random()*0.15
  }));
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
    lampH = Math.min(spacing * 1.25, H * 0.39, 300);
    lanterns.forEach((l, i) => {
      l.x = spacing * (i + 0.5 + l.offset);
      l.h = lampH*l.scale;
      l.w = l.h*2/3;
      l.groundY = H - l.h/2 + 2;
      l.restY = l.groundY - Math.min(142, H*0.2);
      l.anchorX = l.x + l.anchor*Math.min(30, spacing*0.15);
    });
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

  function glow(x, y, r, alpha, color = "255,210,120") {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(${color},${alpha})`);
    glow.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x-r, y-r, r*2, r*2);
  }

  const particles = n => Array.from({length: n}, () => ({
    u: Math.random(), v: Math.random(), speed: Math.random() + 0.5, phase: Math.random() * Math.PI * 2
  }));

  const fireflyColors = ['255,230,140', '185,255,185', '255,185,185', '185,220,255'];
  function drawFireflies(time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, f] of fireflies.entries()) {
      const x = W*f.u + 10*Math.cos(f.phase + time);
      const y = H*(0.68 + 0.24*f.v) + 6*Math.sin(f.phase + time);
      const color = fireflyColors[i % fireflyColors.length];
      const radius = 1.8 + 1.4*f.v;
      const alpha = 0.21 + 0.09*Math.sin(f.phase + time*f.speed*5);
      glow(x, y, radius*4.5, alpha, color);
      ctx.fillStyle = `rgba(${color},${alpha*2.3})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2*Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function ambience(time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffe8c3';
    for (const s of stars) {
      ctx.globalAlpha = 0.3 + 0.24 * Math.sin(time * 2 * s.speed + s.phase);
      ctx.fillRect(W*s.u, H*s.v, s.speed*2, s.speed*2);
    }
    for (const l of distant) {
      const x = W*l.u + Math.sin(time + l.phase)*6;
      const y = H*(1 - ((l.v + time*l.speed/50) % 1));
      const h = 20*l.speed;
      const img = lit[l.u > 0.5 ? 1 : 0];
      ctx.globalAlpha = 0.20;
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

  function drawLamp(l, x, y, illuminated, time) {
    const img = (illuminated ? lit : closed)[l.type];
    const angle = time * Math.PI * 2 * l.frequency;
    const bob = Math.sin(l.phase + angle) * (illuminated ? 3.6 : 2.2);
    ctx.save();
    if (illuminated) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y, l.h*1.25, 0.22);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.translate(x, y + bob);
    ctx.rotate(0.015 * Math.sin(l.phase*0.7 + angle*0.8));
    if (img.naturalWidth) ctx.drawImage(img, -l.w/2, -l.h/2, l.w, l.h);
    else {
      // A missing or slow image must never block play.
      ctx.fillStyle = illuminated ? '#ffc54a' : '#e7d5b3';
      ctx.strokeStyle = '#39200e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.w*0.4, l.h*0.45, 0, 0, 2*Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function tether(l, y, time, snap = 0) {
    const top = y + l.h*0.4;
    const sway = Math.sin(l.phase + time*Math.PI*2*l.frequency)*4;
    const midX = (l.anchorX+l.x)/2 + sway*0.6;
    const midY = (H+top)/2 + Math.min(120, Math.hypot(l.anchorX-l.x, H-top)*0.36) + sway*0.2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = 1 - snap;
    ctx.beginPath();
    ctx.moveTo(l.x, top);
    if (snap) {
      const cutX = (l.x + l.anchorX + 2*midX)/4;
      const cutY = (top + H + 2*midY)/4;
      ctx.lineTo(l.x + (cutX-l.x)*(1-snap), top + (cutY-top-6)*(1-snap));
      ctx.moveTo(l.anchorX, H);
      ctx.lineTo(l.anchorX + (cutX-l.anchorX)*(1-snap), H + (cutY-H+4)*(1-snap));
    } else {
      ctx.quadraticCurveTo(midX, midY, l.anchorX, H);
    }
    ctx.strokeStyle = 'rgba(210,180,140,.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  function focusCue(l, y, time) {
    // The game places the original Chi/katana cursor at the current action.
    // A two-tone outline also marks the selected position when scanning.
    const scanning = options.access === 'step' || options.access === 'scan';
    const top = y - l.h*0.5;
    ctx.save();
    if (scanning || !(phase === 'lit' ? katana : chi).naturalWidth) {
      const width = Math.min(4, spacing*0.04);
      const edge = Math.min(spacing*0.4, l.w*0.57);
      const bottom = Math.min(y+l.h*0.5, H-width-1);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(l.x-edge, top, edge*2, bottom-top, Math.min(24,edge*0.5));
      else ctx.rect(l.x-edge, top, edge*2, bottom-top);
      ctx.strokeStyle = '#20160f';
      ctx.lineWidth = width*2;
      ctx.stroke();
      ctx.strokeStyle = '#ffdd80';
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 6;
    if (phase === 'closed' && chi.naturalWidth) {
      const size = Math.min(96,spacing*0.74,H*0.18)*(1+0.05*Math.sin(time*2*Math.PI*0.8));
      const cy = top - size*0.38;
      glow(l.x, cy, size*0.75, 0.35, '180,255,255');
      ctx.drawImage(chi, l.x-size/2, cy-size/2, size, size);
    } else if (phase === 'lit' && katana.naturalWidth) {
      const w = Math.min(124,spacing*0.9,(H-y-l.h/2)*1.4);
      ctx.drawImage(katana, (l.x+l.anchorX)/2 - w/2, (H+y+l.h/2)/2 - w/3, w, w*2/3);
    }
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
    for (const flight of flying) {
      const age = elapsed - flight.born;
      const t = age / 5400;
      const l = lanterns[flight.slot];
      ctx.save();
      if (options.reducedMotion) {
        ctx.globalAlpha = 1 - age/550;
        drawLamp(l, l.x, l.restY, true, time);
      } else {
        if (age < 600) tether(l, l.restY, time, age/600);
        const drift = spacing * (0.12*Math.sin(t*8) + (flight.slot%2 ? -1 : 1)*0.18*t);
        drawLamp(l, l.x + drift, l.restY - t*(l.restY+l.h), true, time);
      }
      ctx.restore();
    }
    for (let i=0; i<SLOT_COUNT; i++) {
      if (!slots[i]) continue;
      const l = lanterns[i];
      const focused = i === selected && phase !== 'wait';
      const illuminated = focused && phase !== 'closed';
      const fraction = options.reducedMotion ? 1 : Math.min(1, (elapsed-liftedAt)/LIFT_MS);
      const lift = illuminated ? 1 - (1-fraction)**3 : 0;
      const y = l.groundY + (l.restY-l.groundY)*lift;
      tether(l, y, time);
      drawLamp(l, l.x, y, illuminated, time);
      if (focused) focusCue(l, y, time);
    }
    drawFireflies(time);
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
