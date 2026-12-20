(() => {
  'use strict';

  const scene = document.querySelector('main');
  const friends = [...document.querySelectorAll('.friend')];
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
      title: 'Coral Cove', hint: 'Look at a friend to say hello',
      back: 'Back to eye control games', sound: 'Sound', pause: 'Pause animation',
      resume: 'Resume animation', fullscreen: 'Full screen',
      clownfish: 'Clownfish', turtle: 'Sea turtle', jelly: 'Jellyfish',
      octopus: 'Octopus', shell: 'Pearl oyster', puffer: 'Pufferfish'
    },
    fr: {
      title: 'La baie corail', hint: 'Regarde un ami pour lui dire bonjour',
      back: 'Retour aux jeux pour contrôle oculaire', sound: 'Son', pause: 'Mettre en pause',
      resume: 'Reprendre l’animation', fullscreen: 'Plein écran',
      clownfish: 'Poisson-clown', turtle: 'Tortue de mer', jelly: 'Méduse',
      octopus: 'Pieuvre', shell: 'Huître perlière', puffer: 'Poisson-globe'
    },
    ja: {
      title: 'サンゴの入り江', hint: '海の友だちを見つめてあいさつしよう',
      back: '視線入力ゲームに戻る', sound: 'サウンド', pause: '一時停止',
      resume: '再開', fullscreen: '全画面表示',
      clownfish: 'クマノミ', turtle: 'ウミガメ', jelly: 'クラゲ',
      octopus: 'タコ', shell: '真珠貝', puffer: 'フグ'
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
    octopus: [392, 523, 440], shell: [440, 659, 880], puffer: [330, 294]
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

  // The first glow is immediate. A brief look filters out passing the pointer
  // over a neighbour, while a little leeway on exit absorbs gaze jitter.
  const lookTime = 120;
  const driftTime = 260;
  const minResponse = 1750;
  let focus = null;
  let waterSpot = null;
  let dwellTimer;
  const reactions = new Map();

  function greet(el) {
    if (paused || reactions.has(el)) return;
    el.classList.add('active');
    const start = performance.now();
    reactions.set(el, { start, next: start + (el.id === 'clownfish' ? 220 : 0), count: 0 });
    play(notes[el.id]);
    scene.classList.add('explored');
  }

  function look(el, instant = false) {
    if (paused) return;
    if (el) waterSpot = null;
    if (el !== focus) {
      clearTimeout(dwellTimer);
      if (focus) {
        const previous = focus;
        previous.classList.remove('looking');
        const reaction = reactions.get(previous);
        if (reaction) {
          const remaining = minResponse - (performance.now() - reaction.start);
          reaction.release = setTimeout(() => {
            previous.classList.remove('active');
            reactions.delete(previous);
          }, Math.max(driftTime, remaining));
        }
      }
      focus = el;
      if (el) {
        clearTimeout(reactions.get(el)?.release);
        el.classList.add('looking');
        if (!instant) dwellTimer = setTimeout(() => greet(el), lookTime);
      }
    }
    if (el && instant) {
      clearTimeout(dwellTimer);
      greet(el);
    }
  }

  for (const el of friends) {
    el.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch') look(el);
    });
    el.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && focus === el) look(null);
    });
    el.addEventListener('pointerdown', () => look(el, true));
    el.addEventListener('focus', () => {
      if (el.matches(':focus-visible')) look(el, true);
    });
    el.addEventListener('blur', () => { if (focus === el) look(null); });
    el.addEventListener('click', () => {
      // Also support a switch or assistive technology sending a standalone click.
      if (!reactions.has(el)) {
        look(el, true);
        if (!el.matches(':hover, :focus-visible')) look(null);
      }
    });
  }
  function track(e) {
    if (paused) return;
    // Touch can stay captured by the first button while sliding to another.
    const touch = e.pointerType === 'touch';
    const target = touch ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
    const friend = target?.closest('.friend') || null;
    if (friend !== focus) look(friend, touch);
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
    const hovered = scene.querySelector('.friend:hover');
    if (hovered) look(hovered);
  });

  // Paint only the moving water details. The reef and vector characters remain sharp at any zoom.
  const canvas = scene.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2;
  let w, h, unit;
  let clock = 0;
  let particles = [];
  const random = Math.random;
  const plankton = Array.from({ length: 85 }, () => ({
    x: random(), y: random(), r: .5 + random() * 1.7, phase: random() * tau
  }));

  function bubble(x, y, r, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.globalAlpha = opacity;
    const glass = ctx.createRadialGradient(0, -.12, .22, 0, 0, 1);
    glass.addColorStop(0, '#8af7ff0a');
    glass.addColorStop(.82, '#8af7ff45');
    glass.addColorStop(1, '#b9ffffe6');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, tau);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = .18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, .72, 3.72, 4.53);
    ctx.stroke();
    ctx.restore();
  }

  function shoal(x, y, direction) {
    ctx.save();
    ctx.translate(x * w, y * h);
    ctx.scale(unit * direction, unit);
    ctx.fillStyle = '#003c812f';
    for (const [i, j, size] of [[0, 0, 1], [-43, 17, .8], [-54, -14, .68], [-94, 8, .53], [-115, -16, .5]]) {
      ctx.save();
      ctx.translate(i, j + Math.sin(clock * 1.2 + i) * 4);
      ctx.scale(size, size);
      const tail = -24 - Math.cos(clock * 4 + j) * 3;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(2, -14, 18, 0);
      ctx.quadraticCurveTo(2, 14, -13, 0);
      ctx.lineTo(tail, 8);
      ctx.quadraticCurveTo(-21, 0, tail, -8);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function water() {
    ctx.clearRect(0, 0, w, h);
    shoal((clock * .017 + .59) % 1.5 - .2, .52 + Math.sin(clock * .25) * .03, 1);
    shoal(1.2 - (clock * .024 + .5) % 1.5, .22 + Math.sin(clock * .21) * .04, -1);
    ctx.fillStyle = '#d2ffff';
    for (const dot of plankton) {
      ctx.globalAlpha = .28 + .22 * Math.sin(clock + dot.phase);
      ctx.beginPath();
      ctx.arc(dot.x * w + Math.sin(clock * .6 + dot.phase) * 15,
        h * (1 - (dot.y + clock * .012 * dot.r) % 1), dot.r * unit, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Vary the speed and phase of each thin bubble column.
    [.066, .316, .62, .92].forEach((x, column) => {
      for (let i = 0; i < 6; i++) {
        const phase = (clock * (.043 + i * .002) + column * .29 + i * i * .069) % 1;
        bubble(w * x + Math.sin(phase * 10 + i) * 19 * unit, h * (.89 - phase * .9),
          (i % 3 + 1) * 3.3 * unit, Math.sin(phase * Math.PI) * .54);
      }
    });
  }

  function emit(x, y, kind, radius) {
    particles.push({
      x, y, kind, radius, dx: (random() - .5) * 54 * unit,
      dy: (48 + random() * 53) * unit, birth: clock, life: 1.55 + random() * 1.2
    });
  }

  // Look at the open water or a coral to send up a trail of bubbles.
  let trailTime = -1;
  function trail() {
    if (!waterSpot || clock < trailTime) return;
    const { x, y } = waterSpot;
    const reef = y > h * .64 && (x < w * .2 || x > w * .8);
    emit(x, y, 'bubble', (7 + random() * 10) * unit);
    if (reef) emit(x + 12 * unit, y, 'sparkle', 8 * unit);
    trailTime = clock + (reef ? .29 : .45);
  }

  function respond(el, state, now) {
    if (now < state.next) return;
    const { left, top, width, height } = el.firstElementChild.getBoundingClientRect();
    const sign = state.count % 2 ? -1 : 1;
    let x = left + width * (.5 + sign * (.37 + random() * .23));
    let y = top + height * (.22 + random() * .4);
    let kind = 'bubble';
    switch (el.id) {
      case 'clownfish': {
        const mouth = el.querySelector('.cf-kiss').getBoundingClientRect();
        x = mouth.right + width * .025;
        y = mouth.top + mouth.height / 2;
        break;
      }
      case 'turtle':
        x = left + width * .94;
        break;
      case 'jelly':
        kind = 'sparkle';
        break;
      case 'shell':
        kind = 'sparkle';
        y = top + height * (.3 + random() * .5);
        break;
      case 'octopus':
        kind = 'heart';
        break;
    }
    const radius = (7 + random() * 10) * unit;
    emit(x, y, kind, radius);
    state.count++;
    if (el.id === 'clownfish') {
      // Keep each group of four bubbles in sync with the two-second kiss.
      state.next = state.start + 220 + Math.floor(state.count / 4) * 2000 + (state.count % 4) * 210;
    } else {
      state.next = now + (state.count % 8 ? 180 : 1300);
    }
  }

  function paintParticles() {
    particles = particles.filter(p => clock - p.birth < p.life);
    for (const p of particles) {
      const age = clock - p.birth;
      const t = age / p.life;
      const x = p.x + age * p.dx + Math.sin(age * 5) * 7 * unit;
      const y = p.y - age * p.dy;
      const r = p.radius * Math.min(1, age * 4);
      const alpha = Math.min(1, (1 - t) * 2);
      if (p.kind === 'bubble') {
        bubble(x, y, r, alpha);
        continue;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r, r);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      if (p.kind === 'heart') {
        ctx.fillStyle = '#ffabcd';
        ctx.moveTo(0, .82);
        ctx.bezierCurveTo(-2, -.48, -.55, -1.24, 0, -.46);
        ctx.bezierCurveTo(.55, -1.24, 2, -.48, 0, .82);
      } else {
        ctx.fillStyle = '#fffbd5';
        ctx.rotate(age * .7);
        ctx.moveTo(0, -1);
        for (let i = 0; i < 4; i++) {
          ctx.quadraticCurveTo(.1, -.1, 1, 0);
          ctx.rotate(Math.PI / 2);
        }
      }
      ctx.fill();
      ctx.restore();
    }
  }

  let frameId;
  let lastFrame;
  function frame(now) {
    const elapsed = now - lastFrame;
    if (elapsed >= 1000 / 32) {
      clock += Math.min(.1, elapsed / 1000);
      lastFrame = now;
      water();
      trail();
      reactions.forEach((state, el) => respond(el, state, now));
      paintParticles();
    }
    frameId = requestAnimationFrame(frame);
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    if (paused || document.hidden) return;
    if (reducedMotion.matches) {
      particles = [];
      water();
    } else {
      lastFrame = performance.now();
      frameId = requestAnimationFrame(frame);
    }
  }

  function resize() {
    const scale = Math.min(1.5, devicePixelRatio);
    w = scene.clientWidth;
    h = scene.clientHeight;
    unit = Math.max(.65, Math.min(w / 1250, h / 750));
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    water();
  }
  window.addEventListener('resize', resize);
  reducedMotion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', paused);
    pause.setAttribute('aria-label', paused ? labels.resume : labels.pause);
    document.body.classList.toggle('paused', paused);
    if (paused) {
      waterSpot = null;
      clearTimeout(dwellTimer);
      reactions.forEach(state => clearTimeout(state.release));
      scene.getAnimations({ subtree: true }).forEach(a => a.pause());
      if (enabled) audio.suspend();
    } else {
      scene.getAnimations({ subtree: true }).forEach(a => a.play());
      friends.forEach(el => el.classList.remove('active', 'looking'));
      reactions.clear();
      focus = null;
      if (enabled) audio.resume();
    }
    refresh();
  });
  resize();
  refresh();
})();
