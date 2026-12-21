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
      title: 'Coral Cove', hint: 'Look around. Hold your gaze for more.',
      next:'Next', return:'Return', surprise:'Surprise', puffer:'Pufferfish', octopus:'Day octopus',
      clam:'Pearl shell', anemone:'Sea anemone', starfish:'Sea star', coral:'Staghorn coral', bubble:'Bubble',
      whale:'Humpback whale', dolphin:'Bottlenose dolphin', spiral:'A spiral of light',
      family:'Turtle family', bloom:'Bioluminescent reef',
      back: 'Back to eye control games', sound: 'Sound', pause: 'Pause animation',
      resume: 'Resume animation', fullscreen: 'Full screen',
      clownfish: 'Clownfish', turtle: 'Sea turtle', jelly: 'Jellyfish',
      manta: 'Reef manta ray', emperor: 'Emperor angelfish', butterfly: 'Longnose butterflyfish',
      tang: 'Blue tang', idol: 'Moorish idol', day: 'Daylight', dusk: 'Sunset', moon: 'Moonlight',
      cycle: 'Time of day'
    },
    fr: {
      title: 'La baie corail', hint: 'Regarde autour de toi. Fixe ton regard pour en voir plus.',
      next:'Suite', return:'Retour', surprise:'Surprise', puffer:'Poisson-ballon', octopus:'Poulpe de jour',
      clam:'Coquillage perlier', anemone:'Anémone de mer', starfish:'Étoile de mer', coral:'Corail corne de cerf', bubble:'Bulle',
      whale:'Baleine à bosse', dolphin:'Grand dauphin', spiral:'Spirale de lumière',
      family:'Famille de tortues', bloom:'Récif bioluminescent',
      back: 'Retour aux jeux pour contrôle oculaire', sound: 'Son', pause: 'Mettre en pause',
      resume: 'Reprendre l’animation', fullscreen: 'Plein écran',
      clownfish: 'Poisson-clown', turtle: 'Tortue de mer', jelly: 'Méduse',
      manta: 'Raie manta de récif', emperor: 'Ange empereur', butterfly: 'Poisson-papillon à long bec',
      tang: 'Chirurgien bleu', idol: 'Zancle cornu', day: 'Plein jour', dusk: 'Crépuscule', moon: 'Clair de lune',
      cycle: 'Moment de la journée'
    },
    ja: {
      title: 'サンゴの入り江', hint: '気になるものをじっと見てみよう',
      next:'次へ', return:'戻る', surprise:'お楽しみ', puffer:'ハリセンボン', octopus:'ワモンダコ',
      clam:'真珠貝', anemone:'イソギンチャク', starfish:'ヒトデ', coral:'ミドリイシ', bubble:'泡',
      whale:'ザトウクジラ', dolphin:'ハンドウイルカ', spiral:'光のうず',
      family:'ウミガメの親子', bloom:'光るサンゴ礁',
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

  for (const span of document.querySelectorAll('.browse span')) span.textContent = labels[span.parentNode.id];

  // Optional, softly plucked pentatonic notes. No permission or audio is needed to play.
  const notes = {
    clownfish: [523, 659], turtle: [294, 392], jelly: [659, 784, 880],
    manta: [196, 294, 392], emperor: [440, 659, 880], butterfly: [330, 294],
    tang: [392, 523, 440], idol: [330, 440, 494], puffer: [330, 392, 523], octopus: [440, 330, 392],
    clam: [392, 523, 659], starfish: [523, 784], anemone: [440, 523], bubble: [880, 659], coral: [494, 659, 784]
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
  const travellers = document.querySelector('#travellers');
  const ledge = document.querySelector('#ledge');
  const sun = document.querySelector('.sunlight');
  const phosphor = document.querySelector('.phosphor');
  const reef = document.querySelector('.night');
  const sunset = document.querySelector('.sunset');
  const caption = document.querySelector('#caption');
  let painter, shore, ocean, w, h, unit, tall;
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
    const stage = moment?.f.id === 'bloom' ? 2 : cycleTime < 36 ? 0 : cycleTime < 56 ? 1 : cycleTime < 94 ? 2 : 1;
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
    const bloom = moment?.f.id === 'bloom';
    phosphor.style.opacity = bloom ? (visibility * night * (.7 + .21 * sin(time*1.63) + .09 * moment.f.active)).toFixed(2) : '0';
  }

  // Rows are also the six stationary groups in reduced motion. When swimming,
  // stagger departures so a new visitor always has space to arrive.
  const groups = [
    ['clownfish', 'turtle', 'clam'],
    ['puffer', 'jelly', 'octopus'],
    ['tang', 'manta', 'anemone'],
    ['butterfly', 'emperor', 'starfish'],
    ['idol', 'turtle', 'coral'],
    ['clownfish', 'manta', 'bubble']
  ];
  const encounters = ['whale', 'spiral', 'dolphin', 'family', 'bloom'];
  const life = [];
  const animalsById = {};
  for (const [id, latin, width, period, color] of [
    ['clownfish', 'Amphiprion ocellaris', 244, 1.72, '#ffcd7d'],
    ['puffer', 'Diodon holocanthus', 249, 2.3, '#ffe192'],
    ['butterfly', 'Forcipiger flavissimus', 234, 1.84, '#fff6af'],
    ['idol', 'Zanclus cornutus', 205, 2.6, '#ffebae'],
    ['tang', 'Paracanthurus hepatus', 265, 2.1, '#8bf5ff'],
    ['turtle', 'Chelonia mydas', 356, 5.7, '#8affdd'],
    ['manta', 'Mobula alfredi', 326, 5.1, '#88eeff'],
    ['emperor', 'Pomacanthus imperator', 258, 2.5, '#ffdc85'],
    ['jelly', 'Mastigias papua', 158, 4.1, '#f5baff'],
    ['clam', 'Bivalvia', 241, 5.6, '#ffccf0'],
    ['octopus', 'Octopus cyanea', 286, 5.4, '#ffaf89'],
    ['anemone', 'Entacmaea quadricolor', 273, 4.5, '#ffc3d1'],
    ['starfish', 'Asteroidea', 231, 6.2, '#ffe99f'],
    ['coral', 'Acropora', 242, 5.7, '#ffb29b'],
    ['bubble', '', 181, 4.4, '#bbf5ff'],
    ...encounters.map(id => [id, '', 0, 6, '#a9eeff'])
  ]) {
    const el = document.createElement('button');
    el.hidden = true;
    el.id = id;
    el.className = 'animal';
    const stationary = groups.some(group => group[2] === id);
    if (stationary) el.classList.add('stationary');
    if (encounters.includes(id)) el.classList.add('encounter');
    el.setAttribute('aria-label', labels[id]);
    animals.append(el);
    const f = { id, el, stationary, latin, width, period, color, active:0, response:0, visits:0,
      phase:id === 'turtle' ? 1.8 : width % 6 };
    animalsById[id] = f;
    life.push(f);
  }
  const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
  const next = document.querySelector('#next');
  const surprise = document.querySelector('#surprise');
  let journey = 4;
  let performer = null;
  let dwell, release, captionTimer;
  let eventIndex = 0, moment = null, untilVisit = 30;
  let transition = null, visibility = 1;
  let floor;

  function identify(f) {
    clearTimeout(captionTimer);
    if (f) {
      caption.firstElementChild.textContent = labels[f.id];
      caption.lastElementChild.textContent = f.latin;
    }
    caption.parentElement.classList.toggle('found', Boolean(f));
  }

  function settle() {
    clearTimeout(release);
    if (!performer) return;
    performer.el.classList.remove('active');
    performer = null;
    if (!moment) captionTimer = setTimeout(() => identify(null), 750);
    if (reducedMotion.matches) render(0);
  }

  function engage(f) {
    if (paused || transition || focus !== f || performer === f || f.el.hidden) return;
    settle();
    identify(f);
    f.el.classList.add('active');
    f.response = 0;
    f.magic = false;
    f.variant = f.visits++ % 2;
    if (f.id === 'clownfish') f.breaths = [];
    performer = f;
    play(notes[f.id] || [392, 523, 659]);
    if (reducedMotion.matches) render(0);
  }

  function look(f, instant = false) {
    if (paused || transition) return;
    if (focus !== f) {
      clearTimeout(dwell);
      if (focus && focus === performer) {
        // A brief glance still plays the whole greeting. A change of target
        // immediately hands it off, including after a moment of gaze drift.
        const end = performer.magic ? 5.75 : 2.7;
        const remaining = reducedMotion.matches ? 0 : (end - performer.response) * 1000;
        release = setTimeout(settle, max(380, remaining));
      }
      focus = f;
      if (f && f === performer) clearTimeout(release);
      else if (f && !instant) dwell = setTimeout(() => engage(f), 100);
    }
    if (f && instant) {
      clearTimeout(dwell);
      engage(f);
    }
  }

  // A single dwell and a click both work. Dwelling never starts a repeat loop.
  function gazeControl(button, action) {
    let timer, fired = false;
    button.title = labels[button.id];
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch' || paused) return;
      timer = setTimeout(() => {
        if (!paused) { fired = true; action(); }
      }, 1100);
    });
    function cancel() { clearTimeout(timer); fired = false; }
    button.addEventListener('pointerleave', cancel);
    button.addEventListener('pointercancel', cancel);
    button.addEventListener('click', e => {
      clearTimeout(timer);
      if (!paused && (!fired || e.detail === 0)) action();
      fired = false;
    });
  }
  periods.forEach((button, i) => gazeControl(button, () => {
    cycleTime = [0, 36, 56][i];
    if (moment?.f.id === 'bloom' && !reducedMotion.matches && i !== 2) changeScene('return');
    if (reducedMotion.matches) {
      // The time controls still offer quick access to different stationary trios.
      leave();
      settle();
      moment = null;
      updateControls();
      identify(null);
      journey = [0, 3, 1][i] * 24 + 4;
      render(0);
    }
  }));
  gazeControl(surprise, () => changeScene('encounter'));
  gazeControl(next, () => changeScene(moment ? 'return' : 'next'));

  function changeScene(kind) {
    if (transition || paused) return;
    leave();
    settle();
    identify(null);
    transition = { kind, age:0 };
    if (reducedMotion.matches) {
      advanceScene(1.5);
      render(0);
    }
  }

  function updateControls() {
    surprise.setAttribute('aria-pressed', Boolean(moment));
    next.title = moment ? labels.return : labels.next;
    next.setAttribute('aria-label', next.title);
    next.querySelector('span').textContent = next.title;
  }

  function advanceScene(dt) {
    if (!transition) return;
    const before = transition.age;
    const age = transition.age += dt;
    visibility = smooth(abs(age - .65) / .65);
    if (before < .65 && age >= .65) {
      for (const f of life) f.active = 0;
      if (transition.kind === 'encounter') {
        const id = encounters[eventIndex++ % encounters.length];
        moment = { f:animalsById[id], age:0, duration:id === 'whale' ? 15 : 12 };
        identify(moment.f);
      } else {
        moment = null;
        if (transition.kind === 'next') journey = ((Math.floor(journey / 24) + 1) % groups.length) * 24 + 4;
        untilVisit = 43;
      }
      updateControls();
    }
    if (age >= 1.3) transition = null;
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

  // Keep the gaze target anchored even while its inhabitant moves closer.
  function place(f, x, y, width, height) {
    f.el.hidden = f.opacity < .38 || Boolean(transition);
    if (f.el.hidden) return;
    const bw = max(84, width), bh = max(88, height);
    f.el.style.width = bw + 'px';
    f.el.style.height = bh + 'px';
    f.el.style.transform = 'translate(' + (x - bw / 2) + 'px,' + (y - bh / 2) + 'px)';
    f.el.style.zIndex = f === performer ? 2 : 0;
  }

  function react(f, dt) {
    const still = reducedMotion.matches;
    const selected = f === performer;
    const releaseRate = f.id === 'puffer' && !performer ? 2.4 : 6;
    f.active += (Number(selected) - f.active) * (still ? 1 : 1 - Math.exp(-dt * (selected ? 7 : releaseRate)));
    if (selected) {
      f.response += dt;
      if (focus === f && !f.magic && f.response >= 3) {
        f.magic = true;
        play(f.variant ? [659, 784] : [523, 784]);
      }
    }
    // A brief nod, a full greeting, then a second reveal for sustained gaze.
    // Once the reveal is over the animal stays close without looping the show.
    const t = f.t = still ? 3.95 : f.response;
    f.approach = f.active * (.22 + .78 * smooth((t - .48) / .94));
    f.show = f.approach * (1 - smooth((t - 4.85) / 1.6));
    f.bonus = (f.magic || still) ? f.active * smooth((t - 3) / .78) * (1 - smooth((t - 5) / 1.6)) : 0;
    f.rest = f.active * smooth((t - 5) / 1.45);
    const speed = performer && !selected ? .34 : 1 + .76 * f.show - .58 * f.rest;
    f.phase += dt * speed * TAU / f.period;
  }

  function visit(lane, dt) {
    const still = reducedMotion.matches;
    const progress = (journey + (still ? 0 : [6, 3, 0][lane])) / 24;
    const f = animalsById[groups[Math.floor(progress) % groups.length][lane]];
    const t = still ? [.44, .29, .5][lane] : progress % 1;
    const near = still ? 1 : smooth(min(t, 1 - t) * 13);
    react(f, dt);
    f.opacity = visibility * (near + (1 - near) * f.active);
    if (lane === 2) {
      f.size = f.width * unit * (tall ? 1.27 : 1);
      f.cx = f.x = w * .5;
      f.cy = f.y = floor - f.size * (f.id === 'bubble' ? .67 : .30);
      place(f, f.cx, f.cy, f.size * 1.26, f.size * .93);
      return f;
    }
    const u = t + .024 * sin(t * 4 * PI);
    const wave = sin(t * TAU * 1.42 + lane * 2);
    let x, y;
    if (lane === 0) {
      x = .195 + .163 * u;
      y = (tall ? .246 : .365) + .044 * wave;
    } else {
      x = tall ? .738 - .113 * u : .78 - .156 * u;
      y = (tall ? .435 : .318) + .028 * wave;
      if (f.id === 'jelly') y += (tall ? -.04 : .058) + .028 * cos(t * TAU);
    }
    f.dir = lane === 0 ? 1 : -1;
    f.cx = w * (x - f.dir * .05 * (1 - near) * (t < .5 ? 1 : 0));
    f.cy = h * y;
    const size = f.width * unit * (1 + .045 * wave);
    const aspect = species[f.id] ? species[f.id][3] / species[f.id][2] :
      f.id === 'jelly' ? 1.64 : f.id === 'turtle' ? .56 : .74;
    place(f, f.cx, f.cy, size * 1.22, size * aspect * 1.34);
    pose(f, size, near, u);
    return f;
  }

  function pose(f, size, near, u) {
    const a = f.approach - .4 * f.rest;
    const still = reducedMotion.matches;
    const t = max(0, f.t - .42);
    const stroke = still ? 0 : f.active * sin(PI * smooth(t / 3.28));
    const swing = still ? 0 : f.active * sin(TAU * smooth(t / 3.28)) * (f.variant ? -.86 : 1);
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
      case 'puffer':
        rise = .14 * stroke;
        pitch = .23 * swing;
        zoom = .22;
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
    // Repeated visits alternate a dip and an upward bank. The second beat
    // turns the animal toward the viewer and lights up its markings.
    const cue = still ? 0 : f.active * sin(PI * clamp(f.t / .7));
    pitch += .145 * cue + .12 * f.bonus * (f.variant ? -1 : 1);
    yaw += .32 * f.bonus;
    const inward = tall ? .25 : .08;
    f.x = f.cx + size * (f.dir * reach + inward * a * (1 - 2 * f.cx / w));
    f.y = f.cy + size * (bob - rise - .035 * a);
    f.bank = f.dir * ((.075 * cos(u * 8) + .045 * cos(f.phase)) * (1 - a) - pitch);
    f.yaw = turn + yaw + (1 - near) * .46;
    f.roll = .084 * sin(f.phase + 1) + roll;
    f.size = size * (1 - .36 * (1 - near) * (1 - a) + zoom * a + .11 * stroke + .06 * f.bonus);
    // Keep the enlarged pose, including the tips of the fins, in the water.
    const edge = f.size * .51;
    f.x = max(edge, min(w - edge, f.x));
    if (f.id === 'manta') f.y = max(edge, f.y);
    if (f.id === 'jelly') f.y = max(f.size * .86 + .083*h, f.y);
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
    const t = reducedMotion.matches ? 1.4 : max(0, f.t - .46);
    const strength = f.active * sin(PI * clamp(t / 3.65));
    const color = f.color;
    glow(f.x, f.y, f.size * .89, color, .41 * f.active + .3 * strength + .32 * f.bonus - .16 * f.rest);
    if (f.bonus > .005 && f.id !== 'clownfish') {
      // A second, quieter constellation follows the signature gesture.
      const p = smooth((f.t - 3) / 2.75);
      for (let i = 0; i < 4; i++) {
        const angle = PI * ((f.variant ? -p : p) + i * .5);
        const r = f.size * (.39 + .21 * p);
        glint(f.x + r * cos(angle), f.y + r * sin(angle) * .83,
          f.size * f.bonus * (.035 + .019 * cos(angle + i)), color, f.bonus);
      }
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.bank);
    ctx.scale(f.dir * f.size / 100, f.size / 100);
    if (f.id === 'clownfish') {
      // Capture each exhale at the mouth. Once a bubble is free it floats
      // upwards even as the fish dips back down on the next stroke.
      ctx.restore();
      if (f.bonus > 0) {
        const p = smooth((f.t - 3) / 3.6);
        const r = f.size * (.22 + .045 * f.variant) * f.bonus;
        const x = f.x + f.size * (.45 + .36 * p);
        const y = f.y + f.size * (.045 - .56 * p);
        shore.pearlBubble(x, y, r, f.bonus);
      }
      const cycle = f.visits;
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
  // Leave enough transparent space around the luminous bell and raised fins.
  body.width = body.height = 928;
  const brush = body.getContext('2d');
  brush.setTransform(2, 0, 0, 2, 464, 464);

  function animal(f, attention) {
    if (!f.opacity) return;
    const distance = attention * (1 - f.active);
    f.opacity *= 1 - .47 * distance;
    f.size *= 1 - .13 * distance;
    if (f.stationary) {
      shore.draw(f, floor, night);
      return;
    }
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
    brush.clearRect(-232, -232, 464, 464);
    if (f.id === 'puffer') {
      shore.puffer(brush, f);
    } else if (f.id === 'jelly') {
      drawJelly(brush, f.phase, f.show + .18 * f.rest);
      if (f.bonus > 0) ctx.filter = 'hue-rotate(' + f.bonus * (f.variant ? 108 : -106) + 'deg)';
    } else {
      ctx.globalAlpha *= 1 - night * .21 * (1 - f.active);
      if (f.id === 'manta') drawManta(brush, f.phase, f.show + .24 * f.rest);
      else drawTurtle(brush, carapace, f.phase, f.active, f.t, f.bonus, f.variant);
    }
    ctx.drawImage(body, -232, -232, 464, 464);
    ctx.restore();
  }

  function render(dt) {
    if (!painter) return;
    time += dt;
    advanceScene(dt);
    if (!transition) {
      if (moment) {
        moment.age += dt;
        if (moment.age >= moment.duration) changeScene('return');
      } else if (!focus && !performer) {
        journey += dt;
        untilVisit -= dt;
        if (untilVisit <= 0) changeScene('encounter');
      }
    }
    cycleTime = (cycleTime + dt) % 112;
    changeLight(dt);
    const visitors = moment ? [moment.f] : [0, 1, 2].map(lane => visit(lane, dt));
    for (const f of life) {
      if (!visitors.includes(f)) {
        f.el.hidden = true;
        f.active = 0;
      }
    }
    ctx.clearRect(0, 0, w, h);
    painter.begin(w, h, time, night, amber);
    if (moment) {
      const { f, age, duration } = moment;
      react(f, dt);
      f.opacity = visibility;
      currents(.35);
      const rect = ocean(f, reducedMotion.matches ? .5 : age / duration, w, h, unit, night, reducedMotion.matches);
      place(f, ...rect);
      return;
    }
    const attention = clamp(visitors.reduce((sum, f) => sum + f.active, 0));
    currents(attention);
    if (visitors[2].id !== 'bubble') {
      shore.ledge(w, h, floor, unit, night, visibility * (1 - attention * .24 + visitors[2].active * .24));
    }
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
    floor = min(.84 * h, h - (w <= 535 ? 121 : .13 * h));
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
    [...periods, next, surprise].forEach(b => b.disabled = paused);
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

  Promise.all([atlas, carapace, travellers, ledge].map(img => img.decode())).then(() => {
    painter = fishPainter(fishLayer, atlas, ctx, travellers);
    shore = reefArtist(ctx, ledge, atlas);
    ocean = makeEncounters(ctx, painter, carapace, shore, glow, glint);
    window.addEventListener('resize', resize);
    reducedMotion.addEventListener('change', () => {
      if (transition) advanceScene(1.5);
      leave();
      settle();
      refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    resize();
    refresh();
  });
})();
