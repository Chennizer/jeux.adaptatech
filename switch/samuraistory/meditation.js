function createMoon() {
  /* =======================
     ASSETS
  ======================= */
  const BG_SRC = "../../images/samuraikata/luneattaqueboulechi.jpg";

  // Moonrock shards (random)
  const ROCK_SRCS = [
    "../../images/samurai/moonrock1.png",
    "../../images/samurai/moonrock2.png",
    "../../images/samurai/moonrock3.png",
  ];

  // SFX
  const SFX_RELEASE = "../../sounds/samurai/energyball.mp3";
  const SFX_IMPACT_SRCS = [
    "../../sounds/samurai/spacerockexplosion1.mp3",
    "../../sounds/samurai/spacerockexplosion2.mp3",
  ];

  /* =======================
     TUNABLES
  ======================= */
  const TAP_CHARGE_MS = 650;
  const FLIGHT_MS = 950;
  const REPEAT_TAPS = 3;
  const END_RADIUS = 10;

  // For glow stops
  const BALL_RGB       = "90,210,245";
  const INFLOW_CORE_RGB = "96,232,190";
  const INFLOW_EDGE_RGB = "74,150,255";

  // Local jitter only
  const ORB_SHAKE_MAX  = 8;
  const ORB_SHAKE_FX   = 23, ORB_SHAKE_FY = 17;

  // Audio (crescendo while charging)
  const HUM_GAIN_MAX   = 0.6;

  // Keep the point of impact aligned with the moon in the watercolor.
  const MOON_X_FRAC = 0.68;
  const MOON_Y_FRAC = 0.26;

  // Impact FX
  const IMPACT_PETALS  = 180;
  const IMPACT_SPEED   = 460;
  const IMPACT_LIFE    = 1.9;
  const SHOCKWAVE_MAX_R= 340;
  const FLASH_MAX_ALPHA= 0.22;

  /* ==== Energy sphere ==== */
  const LIGHT_DIR = { x: -0.6, y: -0.8 }; // normalized later
  const CORE_COLOR      = { r:255, g:255, b:255 };
  const MID_COLOR       = { r:160, g:230, b:255 };
  const EDGE_COLOR      = { r: 70, g:150, b:210 };
  const AURA_COLOR      = { r:120, g:220, b:255 };
  const RING_COUNT      = 3;
  const RING_ALPHA      = 0.18;
  const RING_PULSE_HZ   = 1.8;
  const COLOR_REVEAL_LAUNCHES = 3;

  // Inflow particles: near-rim and outer ring
  const INFLOW_RATE      = 60;
  const INFLOW_MAX       = 260;
  const INFLOW_ALPHA     = 0.55;
  const INFLOW_INNER_MIN = 0.90;
  const INFLOW_INNER_MAX = 1.20;
  const INFLOW_OUTER_MIN = 1.40;
  const INFLOW_OUTER_MAX = 2.30;

  /* =======================
     SETUP
  ======================= */
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let W, H;
  let options;
  let started = false;
  let paused = false;
  let launchCount = 0;
  let lastT = 0;
  let lastDt = 0;
  let rafId = 0;
  let elapsedMs = 0;

  const bgImg = new Image(); bgImg.src = BG_SRC;
  const backdrop = document.createElement('canvas');
  let backgroundCount = -1;

  // Reuse small sprites for the impact instead of scaling full-size art
  // for each moving shard on every frame.
  const rockImgs = ROCK_SRCS.map(src => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 96;
    const img = new Image();
    img.onload = () => sprite.getContext('2d').drawImage(img, 0, 0, 96, 96);
    img.src = src;
    return sprite;
  });

  // Audio
  const sfxRelease = new Audio(SFX_RELEASE); sfxRelease.volume = 0.7;
  const sfxImpactClips = SFX_IMPACT_SRCS.map(p => { const a = new Audio(p); a.volume = 0.75; return a; });
  const play = a => {
    if (options.muted) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  };
  const playImpact = () => {
    const i = (Math.random() * sfxImpactClips.length) | 0;
    play(sfxImpactClips[i]);
  };

  const rand  = (a,b)=>a+Math.random()*(b-a);
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const nowS  = () => elapsedMs / 1000;

  // normalize light dir
  (function(){ const L = Math.hypot(LIGHT_DIR.x, LIGHT_DIR.y)||1; LIGHT_DIR.x/=L; LIGHT_DIR.y/=L; })();

  const moon = { x: 0, y: 0 };
  function resize(){
    W = canvas.width = canvas.clientWidth || window.innerWidth;
    H = canvas.height = canvas.clientHeight || window.innerHeight;
    backgroundCount = -1;
    // Use the original centered cover crop where it keeps the moon visible.
    // On tall or very wide screens, move the painting and impact together.
    const aspect = bgImg.naturalWidth / bgImg.naturalHeight || 2584 / 1712;
    const w = Math.max(W, H * aspect), h = Math.max(H, W / aspect);
    moon.x = Math.min((W - w) / 2 + w * MOON_X_FRAC, Math.max(W * 0.5, W - H * 0.25));
    moon.y = Math.max((H - h) / 2 + h * MOON_Y_FRAC, H * 0.18);
    if (!orb) return;
    if (orb.path) {
      positionFlight();
    } else {
      positionOrb();
    }
    if (paused) render();
  }

  /* =======================
     AUDIO — charging hum
  ======================= */
  let audioCtx=null, masterGain=null;
  let chargeGain=null, filter=null, osc1=null, osc2=null, o1g=null, o2g=null;

  function setupAudio(){
    audioCtx   = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain(); masterGain.gain.value = 0.9; masterGain.connect(audioCtx.destination);

    osc1 = audioCtx.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = 90;
    osc2 = audioCtx.createOscillator(); osc2.type = 'triangle';  osc2.frequency.value = 180;

    o1g = audioCtx.createGain(); o1g.gain.value = 0.35;
    o2g = audioCtx.createGain(); o2g.gain.value = 0.25;

    filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700; filter.Q.value = 0.7;

    chargeGain = audioCtx.createGain(); chargeGain.gain.value = 0.0;

    osc1.connect(o1g); osc2.connect(o2g);
    o1g.connect(filter); o2g.connect(filter);
    filter.connect(chargeGain); chargeGain.connect(masterGain);

    osc1.start(); osc2.start();
  }
  function updateHum(level){
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const gTarget = clamp(HUM_GAIN_MAX * Math.pow(level,1.15), 0, HUM_GAIN_MAX);
    chargeGain.gain.setTargetAtTime(gTarget, t, 0.06);

    const f1 = 90  + (240-90)  * level;
    const f2 = 180 + (520-180) * level;
    const ff = 700 + (4200-700)* level;
    osc1.frequency.setTargetAtTime(f1, t, 0.05);
    osc2.frequency.setTargetAtTime(f2, t, 0.05);
    filter.frequency.setTargetAtTime(ff, t, 0.08);
  }
  function cutHumPunch(){
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const cur = chargeGain.gain.value || 0.0001;
    chargeGain.gain.setValueAtTime(cur, t);
    chargeGain.gain.exponentialRampToValueAtTime(Math.max(0.001, cur*1.6), t+0.05);
    chargeGain.gain.exponentialRampToValueAtTime(0.0001, t+0.18);
    filter.frequency.setTargetAtTime(6000, t, 0.03);
  }

  /* =======================
     ORB (single)
  ======================= */
  let orb = null;
  function spawnOrb(){
    orb = {
      charge: 0, taps: 0, autoCharge: false, humUntil: 0,
      path: null, trail: [], flightMs: 0
    };
    positionOrb();
  }

  function fullRadius(){
    return Math.min(140, H * 0.20, W * 0.22);
  }

  function radiusFromCharge(o){
    return fullRadius() * (0.5 + 0.5 * o.charge);
  }

  // The player never has to find a new target after a launch.
  function positionOrb(){
    orb.cx = W * 0.32;
    orb.cy = H * 0.70;
  }

  function positionFlight(){
    positionOrb();
    const from = { x: orb.cx, y: orb.cy };
    const ctrl = { x: from.x + (moon.x - from.x) * 0.35, y: moon.y - H * 0.34 };
    orb.path = makePathLUT(from, ctrl, moon);
    orb.trail.length = 0;
    orb.startR = radiusFromCharge(orb);
  }

  /* =======================
     IMPACT FX
  ======================= */
  const shards=[];
  function burstAt(x,y){
    const tBorn = nowS();
    for (let i=0;i<IMPACT_PETALS;i++){
      const a = Math.random()*Math.PI*2;
      const sp= IMPACT_SPEED*(0.4+0.6*Math.random());
      const size=rand(24,72);
      shards.push({
        x, y, w:size, h:size, ang:rand(-Math.PI,Math.PI),
        vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - rand(60,120),
        rot:rand(-1.6,1.6), born:tBorn, life:IMPACT_LIFE,
        img: rockImgs[(Math.random()*rockImgs.length)|0]
      });
    }
  }
  let flashLife=0, flashT=0, shockLife=0, shockT=0, shockX=0, shockY=0;
  function flash(){ flashLife=0.16; flashT=0; }
  function shock(cx,cy,life=0.9){ shockLife=life; shockT=0; shockX=cx; shockY=cy; }

  function orbJitter(charge01){
    const t = nowS();
    const amp = ORB_SHAKE_MAX * Math.pow(charge01,1.2);
    const ox = Math.sin(t*ORB_SHAKE_FX*2*Math.PI + 0.31) * amp;
    const oy = Math.cos(t*ORB_SHAKE_FY*2*Math.PI + 1.13) * amp * 0.8;
    return [ox, oy];
  }

  /* =======================
     BACKGROUND + FX
  ======================= */
  function drawBackground(){
    if (!bgImg.naturalWidth) {
      ctx.fillStyle="#041017"; ctx.fillRect(0,0,W,H);
      return;
    }
    const threshold = Math.min(COLOR_REVEAL_LAUNCHES, options.goal);
    const count = Math.min(launchCount, threshold);
    if (count !== backgroundCount) {
      backdrop.width = W;
      backdrop.height = H;
      const layer = backdrop.getContext('2d');
      const scale = Math.max(W / bgImg.width, H / bgImg.height);
      const w = bgImg.width * scale, h = bgImg.height * scale;
      layer.filter = 'grayscale(' + (1 - count / threshold) + ')';
      layer.drawImage(bgImg, moon.x - w * MOON_X_FRAC, moon.y - h * MOON_Y_FRAC, w, h);
      backgroundCount = count;
    }
    ctx.drawImage(backdrop, 0, 0);
  }

  function drawShards(){
    const t=nowS();
    for (let i=shards.length-1; i>=0; i--){
      const s = shards[i];
      const a = Math.max(0, 1 - (t - s.born)/s.life);
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      ctx.drawImage(s.img, -s.w/2, -s.h/2, s.w, s.h);
      ctx.restore();
      if (a<=0) shards.splice(i,1);
    }
  }
  function drawFlash(){
    if (flashLife<=0) return;
    const p = Math.min(1, flashT/flashLife);
    const a = FLASH_MAX_ALPHA*(1-p);
    if (a<=0.01) return;
    ctx.save(); ctx.fillStyle=`rgba(255,255,255,${a})`; ctx.fillRect(0,0,W,H); ctx.restore();
  }
  function drawShockwave(){
    if (shockLife<=0) return;
    const p = Math.min(1, shockT/shockLife);
    const r = SHOCKWAVE_MAX_R*p;
    const a = 0.35*(1-p);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle=`rgba(255,255,255,${a})`;
    ctx.lineWidth = 6*(1-p);
    ctx.beginPath(); ctx.arc(shockX, shockY, r, 0, Math.PI*2); ctx.stroke();
    ctx.restore();
  }

  /* =======================
     CONSTANT-SPEED PATH HELPERS
  ======================= */
  function bezierPoint(p0, p1, p2, t){
    const u = 1 - t;
    const x = u*u*p0.x + 2*u*t*p1.x + t*t*p2.x;
    const y = u*u*p0.y + 2*u*t*p1.y + t*t*p2.y;
    return { x, y };
  }
  function makePathLUT(p0, p1, p2, segments = 260){
    const ts = [], xs = [], ys = [], cum = [];
    let total = 0;
    let prev = bezierPoint(p0, p1, p2, 0);
    ts.push(0); xs.push(prev.x); ys.push(prev.y); cum.push(0);
    for (let i=1;i<=segments;i++){
      const t = i/segments;
      const p = bezierPoint(p0, p1, p2, t);
      total += Math.hypot(p.x - prev.x, p.y - prev.y);
      ts.push(t); xs.push(p.x); ys.push(p.y); cum.push(total);
      prev = p;
    }
    return { ts, xs, ys, cum, total };
  }
  function samplePathByS(lut, s){
    const target = Math.max(0, Math.min(lut.total, s));
    let lo = 0, hi = lut.cum.length - 1;
    while (lo < hi){
      const mid = (lo + hi) >> 1;
      if (lut.cum[mid] < target) lo = mid + 1; else hi = mid;
    }
    if (lo === 0) return { x: lut.xs[0], y: lut.ys[0], t: lut.ts[0] };
    const i = lo, j = lo - 1;
    const c0 = lut.cum[j], c1 = lut.cum[i];
    const ratio = (target - c0) / Math.max(1e-6, (c1 - c0));
    const x = lut.xs[j] + (lut.xs[i] - lut.xs[j]) * ratio;
    const y = lut.ys[j] + (lut.ys[i] - lut.ys[j]) * ratio;
    const t = lut.ts[j] + (lut.ts[i] - lut.ts[j]) * ratio;
    return { x, y, t };
  }

  /* =======================
     ENERGY SPHERE RENDERER
  ======================= */
  const inflow = []; // {x,y,vx,vy,life}
  function rgbStr(c, a=1){ return `rgba(${c.r},${c.g},${c.b},${a})`; }

  function drawEnergySphere(cx, cy, r, charge=0, vel=null){
    ctx.save();
    const opacity = ctx.globalAlpha;
    if (vel){
      const vlen = Math.hypot(vel.vx, vel.vy);
      const stretch = clamp(1 + Math.min(0.35, vlen/900), 1, 1.35);
      const ang = Math.atan2(vel.vy, vel.vx);
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.scale(stretch, 1/stretch);
      cx = 0; cy = 0;
    }

    // 1) Opaque body shading
    ctx.globalCompositeOperation = 'source-over';
    const lightOffset = 0.35 * r;
    const gx = cx - LIGHT_DIR.x * lightOffset;
    const gy = cy - LIGHT_DIR.y * lightOffset;
    let g = ctx.createRadialGradient(gx, gy, r*0.05, cx, cy, r*1.02);
    g.addColorStop(0.00, rgbStr(CORE_COLOR, 0.98));
    g.addColorStop(0.35, rgbStr(MID_COLOR, 0.98));
    g.addColorStop(1.00, rgbStr(EDGE_COLOR, 0.98));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.fill();

    // 2) Rim occlusion
    const ao = ctx.createRadialGradient(cx, cy, r*0.70, cx, cy, r*1.02);
    ao.addColorStop(0.0, 'rgba(0,0,0,0)');
    ao.addColorStop(1.0, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = ao;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.fill();

    // 3) Specular
    ctx.globalCompositeOperation = 'lighter';
    const hx = cx - LIGHT_DIR.x * r*0.35;
    const hy = cy - LIGHT_DIR.y * r*0.35;
    const spec = ctx.createRadialGradient(hx, hy, 0, hx, hy, r*0.45);
    spec.addColorStop(0.00, 'rgba(255,255,255,0.65)');
    spec.addColorStop(1.00, 'rgba(255,255,255,0)');
    ctx.fillStyle = spec;
    ctx.beginPath(); ctx.arc(hx, hy, r*0.48, 0, Math.PI*2); ctx.fill();

    // 4) Hot core glow
    const coreR = r * (0.40 + 0.10*charge);
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
    core.addColorStop(0.00, 'rgba(255,255,255,0.90)');
    core.addColorStop(1.00, `rgba(${BALL_RGB},0.00)`);
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI*2); ctx.fill();

    // 5) Outer aura
    const auraR = r * (1.25 + 0.10*charge);
    const aura = ctx.createRadialGradient(cx, cy, r*0.9, cx, cy, auraR);
    aura.addColorStop(0.00, rgbStr(AURA_COLOR, 0.22 + 0.18*charge));
    aura.addColorStop(1.00, 'rgba(120,220,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(cx, cy, auraR, 0, Math.PI*2); ctx.fill();

    // 6) Pressure rings (no border)
    const t = options.reducedMotion ? 0 : nowS();
    for (let i=0;i<RING_COUNT;i++){
      const k = (i+1)/(RING_COUNT+1);
      const pr = r*(1.05 + 0.25*k + 0.03*Math.sin(2*Math.PI*(RING_PULSE_HZ*t + i*0.17)));
      ctx.globalAlpha = opacity * RING_ALPHA * (0.6 + 0.4*charge);
      ctx.beginPath(); ctx.arc(cx, cy, pr, 0, Math.PI*2); ctx.strokeStyle = rgbStr(AURA_COLOR, 1);
      ctx.lineWidth = Math.max(1, r*0.02*(1-k));
      ctx.stroke();
    }
    // Preserve the soft edge of the original glowing orb by default.
    if (options.outline) {
      ctx.globalAlpha = opacity;
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#194065';
      ctx.lineWidth = Math.max(2, r * 0.045);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.01, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* =======================
     SWITCH ACTIONS
  ======================= */
  // Charge is saved separately from the switch latch. A held switch never
  // triggers a second orb. A brief hold still counts on slow devices.
  let primaryDown = false;
  let heldSince = null;
  const canAct = () => started && !paused && !!orb && !orb.path && !orb.autoCharge;

  function getState(){
    let action = 'wait';
    if (canAct()) {
      if (options.access === 'dual') action = orb.charge === 1 ? 'fire' : 'charge';
      else if (options.chargeMode === 'repeat') action = 'repeat';
      else if (options.chargeMode === 'release' && heldSince !== null) action = 'release';
      else if (options.chargeMode === 'hold' || options.chargeMode === 'release') action = 'hold';
      else action = 'charge';
    }
    return {
      ready: action !== 'wait', action, held: heldSince !== null,
      charge: orb?.charge || 0, taps: orb?.taps || 0,
      complete: started && launchCount >= options.goal
    };
  }

  function launch(){
    heldSince = null;
    orb.autoCharge = false;
    positionFlight();
    cutHumPunch();
    play(sfxRelease);
  }

  function updateHold(){
    if (heldSince === null) return;
    const now = performance.now();
    orb.charge = Math.min(1, orb.charge + (now - heldSince) / options.holdMs);
    heldSince = now;
    if (orb.charge === 1 && options.chargeMode === 'hold') launch();
  }

  function press(which = 'primary'){
    if (!canAct()) return false;
    if (options.access === 'dual') {
      if (which === 'primary' && orb.charge === 0) {
        orb.charge = 1;
        orb.humUntil = elapsedMs + 400;
      } else if (which === 'secondary' && orb.charge === 1) {
        launch();
      } else return false;
      return true;
    }
    if (which !== 'primary' || primaryDown) return false;
    primaryDown = true;
    switch (options.chargeMode) {
      case 'repeat':
        orb.taps++;
        orb.charge = orb.taps / REPEAT_TAPS;
        orb.humUntil = elapsedMs + 220;
        if (orb.taps === REPEAT_TAPS) launch();
        break;
      case 'hold':
      case 'release':
        heldSince = performance.now();
        break;
      default:
        orb.autoCharge = true;
    }
    return true;
  }

  function release(which = 'primary'){
    if (which !== 'primary') return;
    primaryDown = false;
    if (heldSince === null) return;
    updateHold();
    heldSince = null;
    if (options.chargeMode === 'release') launch();
  }

  function assist(){
    if (!canAct()) return false;
    heldSince = null;
    if (orb.charge === 1) launch();
    else orb.autoCharge = true;
    return true;
  }

  function update(dt, deltaMs){
    updateHold();
    if (orb?.autoCharge) {
      orb.charge = Math.min(1, orb.charge + deltaMs / TAP_CHARGE_MS);
      if (orb.charge === 1) launch();
    }

    // inflow while charging
    if (orb && !orb.path && !options.reducedMotion){
      const r = radiusFromCharge(orb);
      const want = Math.min(INFLOW_MAX, inflow.length + INFLOW_RATE*dt*clamp(orb.charge*1.2, 0.2, 1.0));
      while (inflow.length < want){
        const ang = Math.random()*Math.PI*2;
        const useInner = Math.random() < 0.6;
        const bandMin = useInner ? INFLOW_INNER_MIN : INFLOW_OUTER_MIN;
        const bandMax = useInner ? INFLOW_INNER_MAX : INFLOW_OUTER_MAX;
        const rrMul = rand(bandMin, bandMax);
        const rr  = r * rrMul;
        const x = orb.cx + Math.cos(ang)*rr;
        const y = orb.cy + Math.sin(ang)*rr;

        const toCdx = orb.cx - x, toCdy = orb.cy - y;
        const d = Math.hypot(toCdx, toCdy) || 1;
        const sp = (useInner ? 220 : 160) + Math.random()*200;
        const jitterA = (Math.random()-0.5)*0.25;
        const cosJ = Math.cos(jitterA), sinJ = Math.sin(jitterA);
        const ux = toCdx/d, uy = toCdy/d;
        const jx = ux*cosJ - uy*sinJ, jy = ux*sinJ + uy*cosJ;

        inflow.push({ x, y, vx:jx*sp, vy:jy*sp, life: 0.35 + Math.random()*0.45 });
      }
    }

    // There is no sustained tone while waiting for the next press.
    const sounding = orb && !orb.path && (orb.autoCharge || elapsedMs < orb.humUntil ||
      (heldSince !== null && orb.charge < 1));
    updateHum(sounding ? orb.charge : 0);

    if (orb?.path){
      orb.flightMs += deltaMs;
      const u = Math.min(1, orb.flightMs / (options.reducedMotion ? 300 : FLIGHT_MS));
      const P = samplePathByS(orb.path, u * orb.path.total);
      const r = orb.startR + (END_RADIUS - orb.startR) * u;

      orb.trail.push({ x:P.x, y:P.y, r, a:1 });
      if (orb.trail.length>18) orb.trail.shift();
      for (const tr of orb.trail) tr.a *= 0.9;

      orb.cx = P.x; orb.cy = P.y; orb.renderR = r;

      if (u === 1) {
        if (!options.reducedMotion) {
          burstAt(moon.x, moon.y);
          flash();
          shock(moon.x, moon.y);
        }
        playImpact();
        launchCount++;
        orb = null;
        if (launchCount < options.goal) spawnOrb();
      }
    }

    if (flashLife>0){ flashT += dt; if (flashT>=flashLife) flashLife=0; }
    if (shockLife>0){ shockT += dt; if (shockT>=shockLife) shockLife=0; }

    const t = nowS();
    for (let i=shards.length-1;i>=0;i--){
      const s=shards[i];
      s.x += s.vx*dt; s.y += s.vy*dt; s.vy += 360*dt; s.ang += s.rot*dt;
      if (t - s.born > s.life) shards.splice(i,1);
    }
  }

  /* =======================
     RENDER
  ======================= */
  function drawInflow(){
    for (let i=inflow.length-1; i>=0; i--){
      const p = inflow[i];
      p.life -= lastDt;
      p.x += p.vx*lastDt; p.y += p.vy*lastDt;
      if (p.life <= 0){ inflow.splice(i,1); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of inflow){
      const a = INFLOW_ALPHA * Math.max(0, Math.min(1, p.life/0.5));
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 3.4);
      glow.addColorStop(0, `rgba(${INFLOW_CORE_RGB},${Math.min(0.95, a + 0.2)})`);
      glow.addColorStop(0.65, `rgba(${INFLOW_EDGE_RGB},${Math.max(0.18, a * 0.7)})`);
      glow.addColorStop(1, `rgba(${INFLOW_EDGE_RGB},0)`);
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI*2);
      ctx.fillStyle = glow; ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawOrb(){
    if (!orb) return;
    if (!orb.path) {
      const r = radiusFromCharge(orb);
      const charging = orb.autoCharge || heldSince !== null;
      const [ox, oy] = charging && !options.reducedMotion ? orbJitter(orb.charge) : [0, 0];
      drawEnergySphere(orb.cx + ox, orb.cy + oy, r, orb.charge, null);
      if (options.access !== 'dual') {
        if (options.chargeMode === 'repeat') drawChargeDots();
        if (options.chargeMode === 'hold' || options.chargeMode === 'release') drawHoldRing();
      }
    } else if (options.reducedMotion) {
      drawEnergySphere(moon.x, moon.y, orb.startR * 0.45, 1);
    } else {
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      for (const tr of orb.trail){
        if (tr.a<=0.02) continue;
        ctx.globalAlpha = 0.10 * tr.a;
        drawEnergySphere(tr.x, tr.y, tr.r*0.9, 1, null);
      }
      ctx.restore(); ctx.globalAlpha=1;

      const v = (orb.trail.length>=2)
        ? { vx: orb.trail.at(-1).x - orb.trail.at(-2).x,
            vy: orb.trail.at(-1).y - orb.trail.at(-2).y }
        : null;
      drawEnergySphere(orb.cx, orb.cy, orb.renderR||END_RADIUS, 1, v);
    }
  }

  function drawHoldRing(){
    const ringRadius = fullRadius() * 1.18;
    const start = -Math.PI / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#16395c';
    ctx.lineWidth = Math.max(7, ringRadius * 0.095);
    ctx.beginPath();
    ctx.arc(orb.cx, orb.cy, ringRadius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#6ad1c9';
    ctx.lineWidth *= 0.62;
    ctx.beginPath();
    ctx.arc(orb.cx, orb.cy, ringRadius, start, start + 2 * Math.PI * orb.charge);
    ctx.stroke();
    ctx.restore();
  }

  function drawChargeDots(){
    const size = Math.max(5, Math.min(W, H) * 0.013);
    const y = orb.cy + fullRadius() + size;
    ctx.save();
    for (let i = 0; i < REPEAT_TAPS; i++) {
      ctx.beginPath();
      ctx.arc(orb.cx + (i - 1) * size * 3.4, y, size, 0, 2 * Math.PI);
      ctx.fillStyle = i < orb.taps ? '#155381' : '#fff';
      ctx.fill();
      ctx.strokeStyle = '#0f2946';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(){
    drawBackground();
    drawInflow();
    drawOrb();
    drawShards();
    drawShockwave();
    drawFlash();
  }

  function tick(tMs){
    if (!started || paused) return;
    const deltaMs = Math.max(0, tMs - lastT);
    lastT = tMs;
    elapsedMs += deltaMs;
    lastDt = Math.min(0.05, deltaMs / 1000);
    update(lastDt, deltaMs);
    render();
    rafId = requestAnimationFrame(tick);
  }

  /* =======================
     LIFECYCLE
  ======================= */
  const startOverlay = document.getElementById('startOverlay');
  function resume(){
    lastT = performance.now();
    if (audioCtx?.state === 'suspended') audioCtx.resume().catch(() => {});
    rafId = requestAnimationFrame(tick);
  }

  function pause(flag){
    if (!started || paused === flag) return;
    paused = flag;
    if (paused) {
      if (heldSince !== null) updateHold();
      heldSince = null;
      primaryDown = false;
      cancelAnimationFrame(rafId);
      if (audioCtx?.state === 'running') audioCtx.suspend().catch(() => {});
      for (const audio of [sfxRelease, ...sfxImpactClips]) audio.pause();
    } else {
      resume();
    }
  }

  function startExperience(settings = {}){
    if (started) return;
    options = {
      ...settings,
      outline: settings.large || matchMedia('(prefers-contrast: more)').matches,
      chargeMode: settings.access === 'auto' ? 'tap' : settings.chargeMode,
      goal: Math.max(1, Math.round(Number(settings.goal) || COLOR_REVEAL_LAUNCHES)),
      holdMs: Math.max(1, Number(settings.holdMs) || 2000)
    };
    started = true;
    paused = false;
    launchCount = elapsedMs = lastDt = 0;
    if (startOverlay) startOverlay.style.display = 'none';
    resize();
    window.addEventListener('resize', resize);
    spawnOrb();
    if (!options.muted && (window.AudioContext || window.webkitAudioContext)) {
      try { setupAudio(); } catch (_) { audioCtx = null; }
    }
    // The canvas has a fallback background. Delayed assets or blocked
    // autoplay must never prevent the first switch press.
    resume();
  }

  function stopExperience(){
    if (!started) return;
    pause(true);
    started = false;
    window.removeEventListener('resize', resize);
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    orb = null;
    backdrop.width = 0;
    inflow.length = shards.length = 0;
    flashLife = shockLife = 0;
    if (startOverlay) startOverlay.style.display = 'block';
  }

  return {
    start: startExperience, stop: stopExperience,
    getProgress: () => launchCount,
    getState, press, release, pause, assist
  };
}
