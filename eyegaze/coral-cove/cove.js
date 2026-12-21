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
    sun.style.opacity = (.48 + .16 * sin(time * .3) - .22 * night).toFixed(2);
    return stage;
  }

  periods.forEach((btn, i) => {
    let timer;
    function select() {
      clearTimeout(timer);
      if (paused) return;
      if (reducedMotion.matches) { leave(); settle(); }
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

  // Each path carries a single visitor. Stagger their trips so only one animal
  // changes at a time. In reduced motion each light button reveals a still trio.
  const paths = [
    { order: ['clownfish', 'butterfly', 'idol'], offset: 13, dir: 1 },
    { order: ['turtle', 'manta'], offset: 2, dir: -1 },
    { order: ['tang', 'emperor', 'jelly'], offset: 24, dir: -1 }
  ];
  const animalsById = {};
  for (const [id, latin, width, period, color] of [
    ['clownfish', 'Amphiprion ocellaris', 244, 1.72, '#ffcd7d'],
    ['butterfly', 'Forcipiger flavissimus', 234, 1.84, '#fff6af'],
    ['idol', 'Zanclus cornutus', 205, 2.6, '#ffebae'],
    ['turtle', 'Chelonia mydas', 356, 5.7, '#8affdd'],
    ['manta', 'Mobula alfredi', 326, 5.1, '#88eeff'],
    ['tang', 'Paracanthurus hepatus', 265, 2.1, '#8bf5ff'],
    ['emperor', 'Pomacanthus imperator', 258, 2.5, '#ffdc85'],
    ['jelly', 'Mastigias papua', 169, 4.1, '#f5baff']
  ]) {
    const el = document.createElement('button');
    el.hidden = true;
    el.id = id;
    el.className = 'animal';
    el.setAttribute('aria-label', labels[id]);
    animals.append(el);
    animalsById[id] = { id, el, latin, width, period, color, active:0, response:0,
      phase:id === 'turtle' ? 1.8 : width % 6 };
  }
  const life = Object.values(animalsById);
  const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
  let journey = 0;
  let performer = null;
  let dwell, release, captionTimer;

  function settle() {
    clearTimeout(release);
    if (!performer) return;
    performer.el.classList.remove('active');
    performer = null;
    captionTimer = setTimeout(() => caption.parentElement.classList.remove('found'), 900);
    if (reducedMotion.matches) render(0);
  }

  function engage(f) {
    if (paused || focus !== f || performer === f || f.el.hidden) return;
    // Transfer the spotlight as a unit, including the chime and all the effects.
    settle();
    clearTimeout(captionTimer);
    caption.firstElementChild.textContent = labels[f.id];
    caption.lastElementChild.textContent = f.latin;
    caption.parentElement.classList.add('found');
    f.el.classList.add('active');
    f.response = 0;
    if (f.id === 'clownfish') f.breaths = [];
    performer = f;
    play(notes[f.id]);
    if (reducedMotion.matches) render(0);
  }

  function look(f, instant = false) {
    if (paused) return;
    if (focus !== f) {
      clearTimeout(dwell);
      if (focus && focus === performer) {
        // Let a short glance or tap finish its greeting and tolerate gaze drift.
        const remaining = reducedMotion.matches ? 350 : 2650 - 1000 * focus.response;
        release = setTimeout(settle, max(360, remaining));
      }
      focus = f;
      if (f && f === performer) clearTimeout(release);
      else if (f && !instant) dwell = setTimeout(() => engage(f), 120);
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
  }
  function leave() {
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

  function swim(path, lane, dt, light) {
    const still = reducedMotion.matches;
    const progress = (journey + path.offset) / 33;
    const visit = still ? light : Math.floor(progress);
    const f = animalsById[path.order[visit % path.order.length]];
    const t = still ? path.offset / 33 : progress % 1;
    const near = still ? 1 : smooth(min(t, 1 - t) * 14);
    // Glide out of deeper water, then bank away at the end of the visit.
    const u = t + .032 * sin(t * 4 * PI);
    const wave = sin(t * TAU * 1.65 + lane * 2);
    let x, y;
    if (lane === 0) {
      x = .17 + .195 * u;
      y = (tall ? .278 : .407) + .053 * wave;
    } else if (lane === 1) {
      x = tall ? .72 - .135 * u : .775 - .186 * u;
      y = (tall ? .443 : .315) + .027 * wave;
    } else {
      x = .672 - .284 * u;
      y = (tall ? .744 : .71) + .035 * wave;
      if (f.id === 'jelly') {
        x = .615 - .15 * u;
        y = (tall ? .725 : .71) + .042 * cos(t * TAU);
      }
    }
    f.dir = path.dir;
    f.cx = w * (x - f.dir * .05 * (1 - near) * (t < .5 ? 1 : 0));
    f.cy = h * y;
    const selected = f === performer;
    f.active += (Number(selected) - f.active) * (still ? 1 : 1 - Math.exp(-dt * (selected ? 5.4 : 7)));
    if (selected) f.response += dt;
    const speed = performer && !selected ? .35 : 1 + .86 * f.active;
    f.phase += dt * speed * TAU / f.period;
    const size = f.width * unit * (1 + .045 * wave);
    f.opacity = near + (1 - near) * f.active;
    const aspect = species[f.id] ? species[f.id][3] / species[f.id][2] :
      f.id === 'jelly' ? 1.64 : f.id === 'manta' ? .74 : .56;
    const bw = max(84, size * 1.22);
    const bh = max(88, size * aspect * 1.34);
    f.el.hidden = near < .38;
    if (!f.el.hidden) {
      f.el.style.width = bw + 'px';
      f.el.style.height = bh + 'px';
      f.el.style.transform = 'translate(' + (f.cx - bw / 2) + 'px,' + (f.cy - bh / 2) + 'px)';
      f.el.style.zIndex = selected ? 2 : 0;
    }
    pose(f, size, near, u);
    return f;
  }

  // Each greeting has an approach, a signature stroke and an unhurried
  // recovery. Repeat on a six-second breath if the gaze is sustained.
  function pose(f, size, near, u) {
    const a = f.active;
    const still = reducedMotion.matches;
    const t = f.response % 6;
    const stroke = still ? 0 : a * sin(PI * smooth(t / 3.4));
    const swing = still ? 0 : a * sin(TAU * smooth(t / 3.4));
    const bob = sin(f.phase) * (species[f.id] ? .015 : .036);
    const turn = sin(f.phase * .5) * .12;
    let reach = 0, rise = 0, pitch = 0, yaw = 0, roll = 0, zoom = .38;
    switch (f.id) {
      case 'clownfish':
        // Two short hops, then a trail of big pearly bubbles.
        reach = .14 * swing;
        rise = .17 * swing ** 2 + .035 * stroke;
        pitch = .37 * swing;
        yaw = .31 * stroke;
        roll = .27 * swing;
        break;
      case 'turtle':
        reach = .105 * stroke;
        rise = .075 * swing;
        pitch = .18 * swing - .05 * stroke;
        zoom = .29;
        break;
      case 'tang':
        // Show the blue flash along the flank as it sweeps through a bank.
        reach = .22 * swing;
        rise = .17 * stroke;
        pitch = .46 * swing;
        yaw = .39 * stroke;
        roll = .48 * swing;
        break;
      case 'jelly':
        rise = .13 * stroke;
        reach = .14 * swing;
        pitch = -.26 * swing;
        zoom = .24;
        break;
      case 'manta':
        reach = .11 * stroke + .063 * swing;
        pitch = .34 * swing;
        zoom = .23;
        break;
      case 'butterfly':
        reach = .13 * sin(t * 4) * stroke;
        rise = .26 * stroke;
        yaw = .42 * swing;
        pitch = .4 * sin(t * 5) * stroke;
        break;
      case 'emperor':
        rise = .14 * stroke;
        pitch = .26 * stroke;
        yaw = -.54 * swing;
        roll = -.41 * stroke;
        break;
      case 'idol':
        rise = .24 * stroke;
        pitch = .52 * swing;
        roll = .36 * stroke;
        reach = .21 * swing;
        break;
    }
    const inward = tall ? .25 : .08;
    f.x = f.cx + size * (f.dir * reach + inward * a * (1 - 2 * f.cx / w));
    f.y = f.cy + size * (bob - rise - .035 * a);
    f.bank = f.dir * ((.075 * cos(u * 8) + .045 * cos(f.phase)) * (1 - a) - pitch);
    f.yaw = turn + yaw + (1 - near) * .46;
    f.roll = .084 * sin(f.phase + 1) + roll;
    f.size = size * (1 - .36 * (1 - near) * (1 - a) + zoom * a + .12 * stroke);
    // Keep the enlarged pose, including the tips of the fins, in the water.
    const edge = f.size * .51;
    f.x = max(edge, min(w - edge, f.x));
    if (f.id === 'manta') f.y = max(edge, f.y);
  }

  const plankton = Array.from({length:36}, () => ({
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

  // Only a little suspended light in the open water. Save bubbles, wakes and
  // glints for the animal that is greeting the player.
  function currents(attention) {
    for (const p of plankton) {
      const x = w * wrap(p.x + time * .0014, 1) + sin(time * .19 + p.phase) * 12;
      const y = h * wrap(p.y - time * .0036 * p.r, 1);
      const k = .5 + .5 * cos(time * .84 + p.phase);
      const r = max(.62, p.r * unit);
      if (night > .15 && k > .43) glow(x, y, r * 6, '#61eade', k * night * .28);
      ctx.fillStyle = '#d4ffff';
      ctx.globalAlpha = (.085 + k * (.28 + night * .34)) * (1 - attention * .75);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#071635';
    ctx.globalAlpha = attention * .29;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  function glint(x, y, r, tint, alpha) {
    if (r <= 0 || alpha <= 0) return;
    glow(x, y, r * 2.4, tint, alpha * .63);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r * .7, r);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fffde4';
    ctx.beginPath();
    ctx.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(.055, -.08, 1, 0);
      ctx.rotate(PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // Two curved brush edges meet in a sharp point at each end of a wake.
  function wake(x, y, length, bend, width, angle, tint, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const wash = ctx.createLinearGradient(-length, 0, length, 0);
    wash.addColorStop(0, tint + '00');
    wash.addColorStop(.64, tint);
    wash.addColorStop(.92, '#fffee8');
    ctx.fillStyle = wash;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, bend * 2, length, 0);
    ctx.quadraticCurveTo(length * .12, (bend + width) * 2, -length, 0);
    ctx.fill();
    ctx.restore();
  }

  function greeting(f) {
    if (f.active < .01) return;
    const t = reducedMotion.matches ? 1.4 : f.response % 6;
    const strength = f.active * sin(PI * clamp(t / 3.65));
    const color = f.color;
    glow(f.x, f.y, f.size * .89, color, .43 * f.active + .31 * strength);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.bank);
    ctx.scale(f.dir * f.size / 100, f.size / 100);
    if (f.id === 'clownfish') {
      // Capture each exhale at the mouth. Once a bubble is free it floats
      // upwards even as the fish dips back down on the next stroke.
      ctx.restore();
      const cycle = Math.floor(f.response / 6);
      for (let i = 0; i < 3; i++) {
        const p = clamp((t - .26 - i * .43) / 2.35);
        if (!p || p === 1) continue;
        if (f.breaths[i]?.cycle !== cycle) {
          f.breaths[i] = {
            cycle,
            x: (f.x + f.dir * f.size * .47 * cos(f.bank)) / w,
            y: (f.y + f.size * (f.dir * .47 * sin(f.bank) + .045)) / h
          };
        }
        const fade = f.active * sin(PI * p) ** .57;
        const x = f.breaths[i].x * w + (58 * p + 15 * sin(5 * p + i)) * unit;
        const y = f.breaths[i].y * h - p * 179 * unit;
        const r = [29, 15, 21][i] * unit * smooth(4 * p);
        bubble(x, y, r, fade);
        glint(x + .6 * r, y - .72 * r, 11 * unit * fade, color, fade);
      }
      return;
    } else if (f.id === 'jelly') {
      for (let i = 0; i < 2; i++) {
        const p = clamp((t - i * .85) / 2.75);
        const radius = 39 + p * 52;
        const y = -29 + p * 76;
        ctx.lineWidth = 2.2 - p * 1.7;
        ctx.strokeStyle = '#fce2ff';
        ctx.globalAlpha = f.active * sin(PI * p) * .75;
        ctx.beginPath();
        ctx.ellipse(0, y, radius, radius * .21, 0, 0, TAU);
        ctx.stroke();
        glint(radius, y, 7, color, ctx.globalAlpha);
      }
    } else if (f.id === 'turtle') {
      // A line of sunlight crosses the shell while the front flippers sweep.
      for (let i = 0; i < 4; i++) {
        const p = clamp((t - .28 - i * .38) / 1.55);
        const gleam = sin(p * PI);
        glint(31 - i * 21, [-24,-32,-29,-17][i] - 8 * p, 6 * gleam, '#fff2a0', f.active * gleam);
      }
    } else if (f.id === 'emperor') {
      // Gold rays fan out along the stripes.
      for (let i = -2; i <= 2; i++) {
        const angle = i * .48 * strength;
        const r = 51 + strength * (14 - abs(i) * 3);
        const x = -r * cos(angle), y = r * sin(angle);
        wake(x, y, strength * 13, 0, 1.7, -angle, color, strength);
        glint(x, y, strength * 3.6, color, strength);
      }
    } else if (f.id === 'butterfly') {
      for (let i = 0; i < 3; i++) {
        const a = t * 1.7 + i * TAU / 3;
        glint(cos(a) * 58, sin(a) * 47, 7.5 * strength, color, strength);
      }
    } else if (f.id === 'idol' || f.id === 'tang') {
      const idol = f.id === 'idol';
      // Silken waves trail the long pennant or the tail of the banking tang.
      for (let i = 0; i < 2; i++) {
        const p = clamp((t - .42 * i) / 3.3);
        const ink = sin(PI * p) * f.active;
        const x = -23 - 36 * p;
        const y = idol ? -24 + 22 * p : (i ? 1 : -1) * (16 + 10 * p);
        const bend = (idol || !i ? -1 : 1) * (13 + 9 * p);
        const tilt = idol ? .35 - p * .5 : .23 * sin(3.5 * p);
        wake(x, y, 42, bend, 2.5, tilt, color, ink * .88);
        wake(x + 5, y + 5, 36, bend, .75, tilt, '#ffffff', ink * .72);
        glint(x - 14, y + bend, ink * 4.7, color, ink);
      }
    }
    ctx.restore();
  }

  // Composite each animal before adding underwater haze, so the far
  // flipper or wing never shows through the torso.
  const body = document.createElement('canvas');
  body.width = body.height = 640;
  const brush = body.getContext('2d');
  brush.setTransform(2, 0, 0, 2, 320, 320);

  function animal(f, attention) {
    if (!f.opacity) return;
    const distance = attention * (1 - f.active);
    f.opacity *= 1 - .47 * distance;
    f.size *= 1 - .13 * distance;
    greeting(f);
    if (species[f.id]) {
      painter.draw(f);
      return;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.bank);
    const scale = f.size / (f.id === 'jelly' ? 140 : 300);
    ctx.scale(-f.dir * scale, scale);
    ctx.globalAlpha = f.opacity;
    if (f.id === 'jelly') {
      drawJelly(ctx, f.phase, f.active);
    } else {
      brush.clearRect(-160, -160, 320, 320);
      ctx.globalAlpha *= 1 - night * .21 * (1 - f.active);
      if (f.id === 'manta') drawManta(brush, f.phase, f.active);
      else drawTurtle(brush, carapace, f.phase, f.active, f.response);
      ctx.drawImage(body, -160, -160, 320, 320);
    }
    ctx.restore();
  }

  function render(dt) {
    if (!painter) return;
    time += dt;
    if (!focus && !performer) journey += dt;
    cycleTime = (cycleTime + dt) % 112;
    const light = changeLight(dt);
    const visitors = paths.map((path, i) => swim(path, i, dt, light));
    for (const f of life) {
      if (!visitors.includes(f)) {
        f.el.hidden = true;
        f.active = 0;
      }
    }
    const attention = clamp(visitors.reduce((sum, f) => sum + f.active, 0));
    ctx.clearRect(0, 0, w, h);
    painter.begin(w, h, time, night, amber);
    currents(attention);
    for (const f of visitors) animal(f, attention);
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
    tall = h > w * 1.14;
    unit = tall ? min(w / 942, h / 1360) : min(w / 1350, h / 800);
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
      clearTimeout(release);
      if (enabled) audio.suspend();
    } else {
      leave();
      settle();
      if (enabled) audio.resume();
    }
    refresh();
  });

  Promise.all([atlas.decode(), carapace.decode()]).then(() => {
    painter = fishPainter(fishLayer, atlas, ctx);
    window.addEventListener('resize', resize);
    reducedMotion.addEventListener('change', () => {
      leave();
      settle();
      refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    resize();
    refresh();
  });
})();
