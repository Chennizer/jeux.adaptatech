(() => {
  'use strict';

  const scene = document.querySelector('main');
  const animals = document.querySelector('#animals');
  const pause = document.querySelector('#pause');
  const sound = document.querySelector('#sound');
  const fullscreen = document.querySelector('#fullscreen');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;

  // Match the Adaptatech portal. Direct links and offline copies can use the browser language.
  let lang = document.referrer.startsWith(location.origin + '/') ? 'fr' : navigator.language.slice(0, 2);
  try { lang = localStorage.getItem('siteLanguage') || lang; } catch { /* Private browsing */ }
  const languages = {
    en: {
      title: 'Coral Cove', hint: 'Look at an animal to interact',
      back: 'Back to eye control games', sound: 'Sound', pause: 'Pause animation',
      resume: 'Resume animation', fullscreen: 'Full screen',
      clownfish: 'Clownfish', turtle: 'Sea turtle', jelly: 'Jellyfish',
      manta: 'Reef manta ray', emperor: 'Emperor angelfish', butterfly: 'Longnose butterflyfish',
      tang: 'Blue tang', idol: 'Moorish idol', day: 'Daylight', dusk: 'Sunset', moon: 'Moonlight',
      cycle: 'Time of day'
    },
    fr: {
      title: 'La baie corail', hint: 'Regarde un animal pour le faire réagir',
      back: 'Retour aux jeux pour contrôle oculaire', sound: 'Son', pause: 'Mettre en pause',
      resume: 'Reprendre l’animation', fullscreen: 'Plein écran',
      clownfish: 'Poisson-clown', turtle: 'Tortue de mer', jelly: 'Méduse',
      manta: 'Raie manta de récif', emperor: 'Ange empereur', butterfly: 'Poisson-papillon à long bec',
      tang: 'Chirurgien bleu', idol: 'Zancle cornu', day: 'Plein jour', dusk: 'Crépuscule', moon: 'Clair de lune',
      cycle: 'Moment de la journée'
    },
    ja: {
      title: 'サンゴの入り江', hint: '生き物を見つめてみよう',
      back: '視線入力ゲームに戻る', sound: 'サウンド', pause: '一時停止',
      resume: '再開', fullscreen: '全画面表示',
      clownfish: 'クマノミ', turtle: 'ウミガメ', jelly: 'クラゲ',
      manta: 'ナンヨウマンタ', emperor: 'タテジマキンチャクダイ', butterfly: 'フエヤッコダイ',
      tang: 'ナンヨウハギ', idol: 'ツノダシ', day: '昼', dusk: '夕暮れ', moon: '月夜',
      cycle: '時間帯'
    }
  };
  if (!Object.hasOwn(languages, lang)) lang = 'en';
  const labels = languages[lang];
  document.documentElement.lang = lang;
  document.title = labels.title + ' · Adaptatech';
  document.querySelector('h1').textContent = labels.title;
  document.querySelector('#hint span').textContent = labels.hint;
  document.querySelectorAll('[aria-label]').forEach(el => el.setAttribute('aria-label', labels[el.id]));

  // Optional, softly plucked pentatonic notes. No permission or audio is needed to play.
  const notes = {
    clownfish: [523, 659], turtle: [294, 392], jelly: [659, 784, 880],
    manta: [196, 294, 392], emperor: [440, 659, 880], butterfly: [330, 294],
    tang: [392, 523, 440], idol: [330, 440, 494]
  };
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  let enabled = false;
  let lastNote = -Infinity;
  function play(notes) {
    if (!enabled || paused || audio.currentTime - lastNote < .34) return;
    lastNote = audio.currentTime;
    notes.forEach((frequency, i) => {
      const start = audio.currentTime + i * .22;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.07, start + .055);
      gain.gain.exponentialRampToValueAtTime(.0001, start + 1.75);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 1.8);
    });
  }
  sound.hidden = !AudioEngine;
  sound.addEventListener('click', async () => {
    if (!enabled) {
      audio = new AudioEngine();
      await audio.resume();
      lastNote = -Infinity;
      enabled = true;
      play([392, 523]);
    } else {
      enabled = false;
      audio.close();
    }
    sound.setAttribute('aria-pressed', enabled);
  });

  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { fullscreen.hidden = true; }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.setAttribute('aria-pressed', Boolean(document.fullscreenElement));
  });

  const { sin, cos, PI, min, max, abs } = Math;
  const TAU = 2 * PI;
  const wrap = (n, period) => (n % period + period) % period;
  const clamp = n => min(1, max(0, n));
  const water = document.querySelector('#water');
  const ctx = water.getContext('2d');
  const fishLayer = document.querySelector('#fish');
  const atlas = document.querySelector('#scales');
  const carapace = document.querySelector('#carapace');
  const sun = document.querySelector('.sunlight');
  const reef = document.querySelector('.night');
  const sunset = document.querySelector('.sunset');
  const caption = document.querySelector('#caption');
  let painter, w, h, unit, tall;
  let time = 0;
  let focus = null;
  let waterSpot = null;
  let lastTime = 0;
  let frameId;
  let night = 0;
  let amber = 0;
  let cycleTime = 0;
  const periods = [...document.querySelectorAll('#cycle button')];

  // Each lighting change blends into the next. Selecting a phase jumps to the
  // start of that visit and the natural cycle continues from there.
  function changeLight(dt) {
    const stage = cycleTime < 36 ? 0 : cycleTime < 56 ? 1 : cycleTime < 94 ? 2 : 1;
    const rate = reducedMotion.matches ? 1 : 1 - Math.exp(-dt * .72);
    night += (Number(stage === 2) - night) * rate;
    amber += (Number(stage === 1) - amber) * rate;
    if (periods[stage].getAttribute('aria-pressed') !== 'true') {
      periods.forEach((el, i) => el.setAttribute('aria-pressed', i === stage));
    }
    // The sunset layer sits above the night layer. Compensate for their
    // overlap so daylight doesn't flash through a dusk-to-night transition.
    reef.style.opacity = clamp(night / max(.001, 1 - amber)).toFixed(3);
    sunset.style.opacity = amber.toFixed(3);
    sun.style.transform = 'scaleX(1.25) rotate(' + (5 * sin(time * .19)) + 'deg)';
    sun.style.opacity = (.65 + .3 * sin(time * .46) - .26 * night).toFixed(2);
  }

  periods.forEach((btn, i) => {
    let timer;
    function select() {
      clearTimeout(timer);
      if (paused) return;
      cycleTime = [0, 36, 56][i];
      if (reducedMotion.matches) render(0);
    }
    btn.title = labels[btn.id];
    btn.addEventListener('click', select);
    btn.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch') timer = setTimeout(select, 1100);
    });
    btn.addEventListener('pointerleave', () => clearTimeout(timer));
  });

  // Tracks use fractions of the viewport. Width is in units of a 1440 × 850 dive.
  // Each animal keeps its own travel clock so looking at one doesn't stop the reef.
  const tracks = [
    // id, Latin name, landscape x/y, portrait x/y, speed, width, stroke period
    ['manta', 'Mobula alfredi', .21, .19, -.19, .19, .041, 286, 5.2],
    ['turtle', 'Chelonia mydas', .58, .28, .54, .20, -.023, 338, 6],
    ['jelly', 'Mastigias papua', .875, .34, .78, .41, -.013, 144, 3.8],
    ['butterfly', 'Forcipiger flavissimus', 1.095, .67, -.18, .61, -.044, 172, 1.45],
    ['emperor', 'Pomacanthus imperator', .51, .775, .57, .825, .026, 214, 2.1],
    ['idol', 'Zanclus cornutus', .28, .65, .24, .64, .023, 166, 2.4],
    ['tang', 'Paracanthurus hepatus', .73, .53, .74, .625, -.035, 196, 1.65],
    ['clownfish', 'Amphiprion ocellaris', .29, .385, .245, .39, .037, 180, 1.42]
  ];
  const life = tracks.map(([id, latin, x, y, tx, ty, speed, width, period], i) => {
    const el = document.createElement('button');
    el.hidden = true;
    el.id = id;
    el.className = 'animal';
    el.setAttribute('aria-label', labels[id]);
    animals.append(el);
    const phase = id === 'turtle' ? 1.7 : 1.87 * i;
    return { id, el, latin, x0:x, y0:y, tx, ty, speed, width, period, phase, i,
      dir: Math.sign(speed), travel:0, shift:0, active:0, opacity:1, hold:0, response:0 };
  });

  let dwell;
  let captionTimer;
  function engage(f) {
    if (paused || focus !== f) return;
    clearTimeout(captionTimer);
    caption.firstElementChild.textContent = labels[f.id];
    caption.lastElementChild.textContent = f.latin;
    caption.parentElement.classList.add('found');
    if (!f.el.classList.contains('active')) {
      f.el.classList.add('active');
      f.hold = 2.15;
      f.response = 0;
      f.nextBubble = 0;
      play(notes[f.id]);
    }
    if (reducedMotion.matches) render(0);
  }

  function look(f, instant = false) {
    if (paused) return;
    if (focus !== f) {
      clearTimeout(dwell);
      if (focus) {
        focus.el.classList.remove('looking');
        focus.hold = max(focus.hold, .34);
        clearTimeout(captionTimer);
        captionTimer = setTimeout(() => caption.parentElement.classList.remove('found'), 1600);
      }
      focus = f;
      if (f) {
        waterSpot = null;
        f.el.classList.add('looking');
        if (!instant) dwell = setTimeout(() => engage(f), 120);
      }
      if (reducedMotion.matches) render(0);
    }
    if (f && instant) {
      clearTimeout(dwell);
      engage(f);
    }
  }

  // Real buttons follow the projected silhouettes, including during keyboard
  // navigation. Looking arrests forward travel immediately, before the dwell.
  for (const f of life) {
    const el = f.el;
    el.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch' && !keyboardFocus()) look(f);
    });
    el.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && focus === f && !keyboardFocus()) look(null);
    });
    el.addEventListener('focus', () => {
      if (el.matches(':focus-visible')) look(f, true);
    });
    el.addEventListener('blur', () => { if (focus === f) look(null); });
    el.addEventListener('click', () => {
      if (!el.classList.contains('active')) {
        look(f, true);
        if (!el.matches(':hover,:focus-visible')) look(null);
      }
    });
  }

  function keyboardFocus() {
    return document.activeElement.matches('.animal:focus-visible');
  }
  function track(e) {
    if (paused) return;
    const touch = e.pointerType === 'touch';
    const target = touch ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
    const f = life.find(item => item.el === target);
    look(f || null, touch || e.type === 'pointerdown');
    waterSpot = target === scene ? { x: e.clientX, y: e.clientY } : null;
  }
  function leave() {
    waterSpot = null;
    look(null);
  }
  scene.addEventListener('pointermove', track);
  scene.addEventListener('pointerdown', track);
  scene.addEventListener('pointerup', e => { if (e.pointerType === 'touch') leave(); });
  scene.addEventListener('pointerleave', leave);
  scene.addEventListener('pointercancel', leave);
  window.addEventListener('blur', leave);
  window.addEventListener('focus', () => {
    const hovered = life.find(f => f.el.matches(':hover,:focus-visible'));
    if (hovered) look(hovered);
  });

  function move(f, dt) {
    const still = reducedMotion.matches;
    const watched = f === focus;
    f.hold = still ? 0 : max(0, f.hold - dt);
    if (!watched && !f.hold) f.el.classList.remove('active');
    const active = f.el.classList.contains('active');
    f.active += (Number(active) - f.active) * (still ? 1 : 1 - Math.exp(-dt * 3.6));
    if (active) f.response += dt;
    if (!watched && !active) f.travel += dt * (1 - f.active);
    f.phase += dt * TAU / f.period * (1 + .78 * f.active);
    const u = f.travel;
    const drift = u + .55 * sin(.74 * u + f.i) - .55 * sin(f.i);
    const startX = tall ? f.tx : f.x0;
    const startY = tall ? f.ty : f.y0;
    const jelly = f.id === 'jelly';
    const tide = sin(.36 * u + f.i) - sin(f.i);
    let x = jelly ? startX + .093 * tide :
      wrap(startX + .24 + drift * f.speed * (tall ? 1.21 : 1), 1.48) - .24;
    let y = jelly ? wrap(startY + .18 + drift * f.speed, 1.36) - .18 :
      startY + .048 * tide + .022 * sin(.79 * u);
    if (still) {
      x = startX;
      y = startY;
      if (f.id === 'butterfly') [x, y] = tall ? [.21, .81] : [.87, .69];
      if (f.id === 'manta' && tall) [x, y] = [.19, .17];
      if (f.id === 'turtle' && tall) x = .65;
      f.shift = 0;
    }
    const perspective = 1 + .09 * sin(.29 * u + f.i * 3);
    f.size = f.width * unit * perspective;
    f.cx = x * w;
    f.cy = y * h;
    const aspect = species[f.id] ? species[f.id][3] / species[f.id][2] :
      jelly ? 1.59 : f.id === 'manta' ? .68 : .54;
    f.bw = max(84, f.size * 1.15);
    f.bh = max(86, f.size * aspect * 1.24);
  }

  // Resolve nearby silhouettes together so that yielding to one neighbour
  // does not push another fish into the current gaze target.
  function separate(dt) {
    if (reducedMotion.matches) return;
    for (const f of life) {
      f.locked = f === focus || f.el.classList.contains('active');
      f.lane = f.cy + (f.locked ? f.shift : 0);
      f.margin = f.id === 'jelly' ? -h : min(h * .18, max(f.bh * .5, h * .14));
    }
    for (let pass = 0; pass < 4; pass++) {
      for (const f of life) {
        if (f.locked) continue;
        for (const other of life) {
          if (other === f) continue;
          const dx = abs(f.cx - other.cx) / ((f.bw + other.bw) * .59);
          if (dx >= 1) continue;
          const gap = (f.bh + other.bh) * .49 * Math.sqrt(1 - dx * dx);
          const direction = f.cy + f.shift > other.cy + other.shift ? 1 : -1;
          const overlap = gap - direction * (f.lane - other.lane);
          if (overlap > 0) f.lane += direction * overlap * (other.locked ? 1 : .59);
        }
        f.lane = max(f.margin, min(h - f.margin, f.lane));
      }
    }
    for (const f of life) {
      if (!f.locked) f.shift += (f.lane - f.cy - f.shift) * (1 - Math.exp(-dt * 3));
    }
  }

  function pose(f) {
    const jelly = f.id === 'jelly';
    const bob = sin(f.phase) * (species[f.id] ? .012 : .037);
    const a = reducedMotion.matches ? 0 : f.active;
    const pulse = a * sin(f.response * (1.5 + .23 * f.i));
    const dart = f.id === 'clownfish' || f.id === 'butterfly';
    const rise = jelly ? .19 : dart ? .05 : .083;
    f.x = f.cx + f.size * (dart ? .135 : .065) * pulse * f.dir;
    f.y = f.cy + f.shift + f.size * (bob - a * rise - (dart ? .067 * pulse : 0));
    f.bank = jelly ? .18 * sin(f.travel * .53) + .17 * pulse :
      f.dir * (.09 * cos(f.travel * .43 + f.i) - .05 + .035 * cos(f.phase) - .19 * pulse);
    f.yaw = .18 * sin(f.travel * .52) + (f.id === 'tang' ? .52 : .25) * pulse;
    f.roll = .08 * sin(f.phase + 1) + .29 * pulse;
    f.size *= 1 + a * (.16 + .055 * sin(f.response * 2.25));
    f.opacity = f.id === 'manta' ? .62 + .34 * f.active : 1;
    const visible = f.cx > -f.size * .28 && f.cx < w + f.size * .28 &&
      f.cy + f.shift > -f.bh * .15 && f.cy + f.shift < h + f.bh * .15;
    f.el.hidden = !visible;
    if (visible) {
      f.el.style.width = f.bw + 'px';
      f.el.style.height = f.bh + 'px';
      f.el.style.transform = 'translate(' + (f.cx - f.bw / 2) + 'px,' + (f.cy + f.shift - f.bh / 2) + 'px)';
      f.el.style.zIndex = f === focus ? 2 : 0;
    }
  }

  const particles = [];
  const plankton = Array.from({length:145}, () => ({
    x:Math.random(), y:Math.random(), r:Math.random() * 1.5 + .5, phase:Math.random() * TAU
  }));

  function glow(x, y, radius, color, alpha) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, color + '00');
    ctx.fillStyle = light;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
  }

  function bubble(x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.globalAlpha = alpha;
    const air = ctx.createRadialGradient(0, -.12, .34, 0, 0, 1);
    air.addColorStop(0, '#00639913');
    air.addColorStop(.72, '#04254752');
    air.addColorStop(.94, '#99f0ffbd');
    air.addColorStop(1, '#e0ffff76');
    ctx.fillStyle = air;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = .14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, .7, 4.48, 5.27);
    ctx.stroke();
    ctx.restore();
  }

  function scatter(x, y) {
    if (!waterSpot || reducedMotion.matches) return 0;
    const d = Math.hypot(x - waterSpot.x, y - waterSpot.y);
    const reach = 165 * unit;
    const push = clamp(1 - d / reach);
    return Math.sign(y - waterSpot.y) * reach * .4 * push * push;
  }

  // Small, loosely coupled schools pass in and out of the light. Each fish
  // trails the leader's path with its own beat and an offset in depth.
  function school(t, n, dir, level, color) {
    const cx = wrap(t * .055, 1.76) - .28;
    for (let i = 0; i < n; i++) {
      const distance = (i % 9) * .029 + .032 * sin(i * 6.62);
      const x = cx - distance;
      const y = level + .061 * cos(x * 8 + t * .44) + .044 * sin(i * 13.75);
      const size = unit * (19 + 7 * cos(i * 4.18));
      if (x < -.06 || x > 1.06) continue;
      ctx.save();
      const px = w * (dir > 0 ? x : 1 - x);
      ctx.translate(px, h * y + scatter(px, h * y));
      ctx.scale(-dir * size, size);
      ctx.rotate(.19 * sin(x * 8 + t * .44));
      ctx.globalAlpha = .36 + .21 * cos(i * 11.7);
      ctx.fillStyle = color;
      const tail = .53 + .07 * sin(time * 6 + i);
      ctx.beginPath();
      ctx.moveTo(-.55, 0);
      ctx.quadraticCurveTo(-.2, -.26, .31, -.018);
      ctx.lineTo(tail, -.172);
      ctx.lineTo(.46, 0);
      ctx.lineTo(tail, .17);
      ctx.lineTo(.31, .02);
      ctx.quadraticCurveTo(-.23, .29, -.55, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  // Reuse the small background medusae across the night bloom. Only the
  // full-size jelly needs its filaments recomputed on every frame.
  const bloom = [];
  function smallJelly(phase) {
    const n = Math.floor(wrap(phase, TAU) * 36 / TAU);
    if (!bloom[n]) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 128;
      const brush = tile.getContext('2d');
      brush.translate(64, 64);
      brush.scale(.4, .4);
      drawJelly(brush, TAU * n / 36, .17);
      bloom[n] = tile;
    }
    ctx.drawImage(bloom[n], -160, -160, 320, 320);
  }

  function currents() {
    school(time + 10, 27, 1, .22, '#003352');
    school(time * .8 + 16, 35, -1, .594, '#002147');
    for (const p of plankton) {
      const x = w * wrap(p.x + time * .002, 1) + sin(time * .29 + p.phase) * 15;
      const y = h * wrap(p.y - time * .006 * p.r, 1);
      const k = (.5 + .5 * cos(time * 1.56 + p.phase)) ** 2;
      const r = max(.57, p.r * unit);
      if (night > .15 && k > .42) glow(x, y, r * 5, '#21fbe5', k * night * .38);
      ctx.fillStyle = '#c5ffff';
      ctx.globalAlpha = .09 + k * (.24 + night * .55);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 13; i++) {
      const y = wrap(.92 - time * (.037 + .003 * (i % 4)) + i * i * .039, .94);
      const x = i % 2 ? .11 : .923;
      bubble(w * x + sin(time + 4 * i) * 27 * unit, h * y, (3 + i % 5) * unit, .46 * sin(y * PI));
    }
    // At night a small bloom rises from the valley.
    if (night > .02) {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(w * (.38 + .086 * i + .054 * sin(.34 * time + i)),
          h * (1.15 - wrap(time * .041 + i * .31, 1.44)));
        ctx.scale(.3 * unit, .3 * unit);
        ctx.globalAlpha = night * .46;
        smallJelly(time * 1.54 + i);
        ctx.restore();
      }
    }
  }

  function emit(x, y, spread) {
    particles.push({ x, y, birth:time, r:(3 + Math.random() * 7) * unit,
      vx:(Math.random() - .5) * spread * unit, vy:(65 + Math.random() * 75) * unit });
  }

  let lastTrail = -1;
  function responses() {
    if (reducedMotion.matches) return;
    if (waterSpot && time - lastTrail > .23) {
      emit(waterSpot.x, waterSpot.y, 56);
      lastTrail = time;
    }
    for (const f of life) {
      if (!f.el.classList.contains('active') || f.response < f.nextBubble) continue;
      const angle = Math.random() * TAU;
      const edge = f.id === 'clownfish' ? .49 : cos(angle) * .53;
      emit(f.x + edge * f.size * f.dir, f.y + f.size * .27 * sin(angle), 70);
      f.nextBubble = f.response + .13 + Math.random() * .18;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const age = time - p.birth;
      if (age > 2.8) {
        particles.splice(i, 1);
        continue;
      }
      const x = p.x + age * p.vx + 7 * sin(age * 5.5) * unit;
      const y = p.y - age * p.vy;
      const fade = min(1, age * 4, 2.8 - age);
      if (night > .25) glow(x, y, p.r * 2, '#56fff4', fade * night * .5);
      bubble(x, y, p.r, fade * .95);
    }
  }

  // Composite each animal before adding underwater haze, so the far
  // flipper or wing never shows through the torso.
  const body = document.createElement('canvas');
  body.width = body.height = 640;
  const brush = body.getContext('2d');
  brush.setTransform(2, 0, 0, 2, 320, 320);

  function animal(f) {
    if (f.cx < -f.size || f.cx > w + f.size) return;
    if (f.active > .01 || f === focus) {
      const light = f.id === 'butterfly' || f.id === 'clownfish' ? '#ffe19a' : '#70fffa';
      glow(f.x, f.y, f.size * .86, light, max(f === focus ? .19 : 0, f.active * (.61 + .08 * sin(f.response * 3))));
    }
    if (species[f.id]) {
      painter.draw(f);
      return;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.bank);
    const scale = f.size / (f.id === 'jelly' ? 140 : 300);
    ctx.scale(-f.dir * scale, scale);
    if (f.id === 'jelly') {
      drawJelly(ctx, f.phase, f.active);
    } else {
      brush.clearRect(-160, -160, 320, 320);
      if (f.id === 'manta') {
        ctx.globalAlpha = f.opacity;
        drawManta(brush, f.phase, f.active);
      } else {
        ctx.globalAlpha = .95 - night * (.26 - .23 * f.active);
        drawTurtle(brush, carapace, f.phase, f.active);
      }
      ctx.drawImage(body, -160, -160, 320, 320);
    }
    ctx.restore();
  }

  function render(dt) {
    if (!painter) return;
    time += dt;
    cycleTime = (cycleTime + dt) % 112;
    changeLight(dt);
    for (const f of life) move(f, dt);
    separate(dt);
    for (const f of life) pose(f);
    ctx.clearRect(0, 0, w, h);
    painter.begin(w, h, time, night, amber);
    currents();
    // Smaller anthias swim in groups along the reef.
    for (let group = 0; group < 3; group++) {
      const lead = wrap(.49 + group * .59 + time * .048, 1.6) - .2;
      for (let i = 0; i < 7; i++) {
        const x = lead - i * .031;
        const y = .7 - group * .18 + .07 * sin(x * 8 + time * .43) + .06 * sin(9.7 * i);
        const px = w * (group === 1 ? 1 - x : x);
        if (px < -40 * unit || px > w + 40 * unit) continue;
        painter.draw({ id:'anthias', x:px, y:h * y + scatter(px, h * y), size:unit * (44 + 16 * sin(2.3 * i)),
          dir:group === 1 ? -1 : 1, bank:.25 * cos(i + time * .4), yaw:.16, roll:.05, phase:time * 6 + i,
          active:0, opacity:(.66 - group * .17) * (1 - .73 * night) });
      }
    }
    for (const f of life) animal(f);
    responses();
  }

  function frame(now) {
    const elapsed = now - lastTime;
    if (elapsed >= 1000 / 32) {
      lastTime = now;
      render(min(.1, elapsed / 1000));
    }
    frameId = requestAnimationFrame(frame);
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    if (paused || document.hidden || !painter) return;
    if (reducedMotion.matches) {
      particles.length = 0;
      render(0);
    } else {
      lastTime = performance.now();
      frameId = requestAnimationFrame(frame);
    }
  }

  function resize() {
    const scale = min(1.5, devicePixelRatio);
    w = scene.clientWidth;
    h = scene.clientHeight;
    tall = h >= w;
    unit = tall ? min(w / 795, h / 1230) : min(w / 1350, h / 800);
    for (const canvas of [water, fishLayer]) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    render(0);
  }

  pause.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', paused);
    pause.setAttribute('aria-label', paused ? labels.resume : labels.pause);
    periods.forEach(b => b.disabled = paused);
    clearTimeout(dwell);
    if (paused) {
      if (enabled) audio.suspend();
    } else {
      leave();
      if (enabled) audio.resume();
    }
    refresh();
  });

  Promise.all([atlas.decode(), carapace.decode()]).then(() => {
    painter = fishPainter(fishLayer, atlas, ctx);
    window.addEventListener('resize', resize);
    reducedMotion.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    resize();
    refresh();
  });
})();
