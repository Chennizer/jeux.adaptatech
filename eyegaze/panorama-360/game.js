'use strict';

const $ = id => document.getElementById(id);
const menu = $('control-panel');
const player = $('player');
const pointer = $('gazePointer');
const start = $('control-panel-start-button');
const places = [...$('destination').querySelectorAll('button')];
const controls = [...document.querySelectorAll('.controls input')];
const credits = new Map();
// MapillaryJS also publishes a small equirectangular photo that can be
// used to test the controls independently of the Graph API.
const canal = 'https://raw.githubusercontent.com/mapillary/mapillary-js/main/doc/static/img/theory/polygon-equirectangular-panorama.jpg';
let selected = places[0];
let ownsFullscreen = false;
let english = false;
let session;
let view;
let target;
let input;
let frame;
let timer;
const t = (fr, en) => english ? en : fr;
const arrows = {
  ArrowLeft: $('left'), ArrowRight: $('right'), ArrowUp: $('up'), ArrowDown: $('down')
};
const directions = {left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1]};

function enableArrows(enabled) {
  for (const button of Object.values(arrows)) button.disabled = !enabled;
}

function moveView(button, degrees) {
  const [horizontal, vertical] = directions[button.id];
  view.turn(horizontal * degrees, vertical * degrees);
}

const videoMode = () => $('video-mode').checked || $('file-mode').checked;
const videoLink = id => 'https://www.youtube.com/watch?v=' + id;

function settings() {
  for (const control of controls) {
    const unit = {size: ' %', opacity: ' %', dwell: ' ms', speed: '°/s'}[control.id];
    control.labels[0].querySelector('output').value = control.value + unit;
  }
  document.body.style.setProperty('--size', $('size').value);
  document.body.style.setProperty('--opacity', $('opacity').value + '%');
}

try {
  english = localStorage.getItem('siteLanguage') === 'en';
  const saved = JSON.parse(localStorage.getItem('panorama360') || '{}');
  for (const control of controls) {
    const value = saved[control.id] ?? (control.id === 'dwell' ? localStorage.getItem('eyegazeDwellTime') : null);
    if (value != null) control.value = value;
  }
} catch {}
settings();
for (const control of controls) {
  control.oninput = () => {
    settings();
    try {
      localStorage.setItem('panorama360', JSON.stringify(Object.fromEntries(controls.map(c => [c.id, c.value]))));
    } catch {}
  };
}

function photoKey() {
  const value = $('photo').value.trim();
  if (value === canal) return 'canal';
  return value ? photoId(value) : selected.dataset.id;
}

function showCredits(photo) {
  const id = photo?.id || photoKey();
  const author = photo?.creator?.username;
  $('author').hidden = !author;
  $('author').textContent = author ? '© ' + author : '';
  $('source').href = id === 'canal' ? 'https://github.com/mapillary/mapillary-js/blob/main/doc/docs/theory/polygon-triangulation.md'
    : id ? 'https://www.mapillary.com/app/?pKey=' + id : 'https://www.mapillary.com/';
}

function preview() {
  const video = videoMode();
  $('photos').hidden = $('custom').hidden = $('photo-credit').hidden = video;
  $('videos').hidden = !$('video-mode').checked;
  $('local').hidden = !$('file-mode').checked;
  $('video-credit').hidden = true;
  $('message').textContent = '';
  if ($('file-mode').checked) {
    $('art').src = '../../gaming/promenade/arashiyama.svg';
    $('title').textContent = t('Ma vidéo 360°', 'My 360° video');
    $('place').textContent = t('Sur cet appareil', 'On this device');
    return;
  }
  if (video) {
    const id = youtubeId($('video-link').value);
    $('art').src = id === lionsId ? 'savanna.svg' : '../../gaming/promenade/custom.svg';
    $('title').textContent = id === lionsId ? 'Lions 360°' : t('Ma vidéo 360°', 'My 360° video');
    $('place').textContent = id === lionsId ? 'National Geographic' : 'YouTube';
    if (id) {
      $('watch').href = videoLink(id);
      $('video-credit').hidden = false;
    }
    return;
  }
  const button = $('photo').value.trim() ? null : selected;
  for (const place of places) place.setAttribute('aria-pressed', place === button);
  const data = button?.dataset;
  const sample = photoKey() === 'canal';
  $('art').src = sample ? canal : button?.querySelector('img').src || '../../gaming/promenade/custom.svg';
  $('title').textContent = sample ? 'Canal' : button?.querySelector('span').textContent || t('Mon panorama', 'My panorama');
  $('place').textContent = (english && data?.placeEn) || data?.place || 'Mapillary';
  showCredits(credits.get(photoKey()));
}

function translate() {
  document.documentElement.lang = t('fr', 'en');
  $('language-toggle').textContent = t('EN', 'FR');
  for (const el of document.querySelectorAll('[data-en]')) {
    el.dataset.fr ??= el.textContent;
    el.textContent = t(el.dataset.fr, el.dataset.en);
  }
  $('left').ariaLabel = t('Tourner à gauche', 'Turn left');
  $('up').ariaLabel = t('Regarder en haut', 'Look up');
  $('down').ariaLabel = t('Regarder en bas', 'Look down');
  $('right').ariaLabel = t('Tourner à droite', 'Turn right');
  preview();
}

$('language-toggle').onclick = () => {
  english = !english;
  translate();
};
for (const place of places) {
  place.onclick = () => {
    selected = place;
    $('photo').value = '';
    $('custom').open = false;
    preview();
  };
}
$('photo').oninput = preview;
function example(value) {
  $('photo').value = value;
  preview();
  start.focus();
}
// Spherical example from MapillaryJS, doc/docs/main/component.md.
$('original').onclick = () => example('300943088210479');
$('canal').onclick = () => example(canal);
$('transition').onchange = preview;
$('video-file').onchange = preview;
$('video-link').oninput = preview;
$('lions').onclick = () => {
  $('video-link').value = videoLink(lionsId);
  preview();
  start.focus();
};
const params = new URLSearchParams(location.hash.slice(1));
if (params.has('local')) {
  $('file-mode').checked = true;
  if (params.get('local') === 'equirect') $('projection').value = 'equirect';
} else if (params.has('youtube')) {
  $('video-mode').checked = true;
  $('video-link').value = params.get('youtube');
}
const initial = params.get('start');
if (initial) {
  const preset = places.find(place => place.dataset.id === initial);
  if (preset) selected = preset;
  else {
    $('photo').value = initial === 'canal' ? canal : initial;
    $('custom').open = true;
  }
}
translate();

function stop() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  target?.classList.remove('pending', 'turning');
  target = input = null;
}

function aim(button, source) {
  if (!view || button.disabled || (target === button && source === input)) return;
  stop();
  target = button;
  input = source;
  const back = button === $('exit');
  const play = button === $('play');
  const dwell = Math.max(back ? 1500 : play ? 900 : 0, Number($('dwell').value));
  const delay = source === 'gaze' ? dwell : 0;
  function begin() {
    if (back) return leave();
    button.classList.remove('pending');
    if (play) return view.play();
    view.startTurn?.();
    button.classList.add('turning');
    const speed = Number($('speed').value);
    let last = performance.now();
    function turn(now) {
      const dt = Math.max(0, Math.min(100, now - last));
      moveView(button, speed * dt / 1000);
      last = now;
      frame = requestAnimationFrame(turn);
    }
    frame = requestAnimationFrame(turn);
  }
  if (!delay) return begin();
  button.style.setProperty('--delay', delay + 'ms');
  button.classList.add('pending');
  timer = setTimeout(begin, delay);
}

// The tracker supplies pointer coordinates. Keep the dot out of hit testing
// and restore the normal cursor whenever the player loses the pointer.
function hidePointer() {
  pointer.hidden = true;
  player.classList.remove('hide-native-cursor');
}

function trackPointer(event) {
  if (event.pointerType === 'touch') return hidePointer();
  pointer.style.left = event.clientX + 'px';
  pointer.style.top = event.clientY + 'px';
  if (pointer.hidden) {
    pointer.hidden = false;
    player.classList.add('hide-native-cursor');
  }
}

player.addEventListener('pointerenter', trackPointer);
player.addEventListener('pointermove', trackPointer);
player.addEventListener('pointerleave', hidePointer);
player.addEventListener('pointercancel', hidePointer);

// Wait for actual movement. Entering fullscreen can place a stationary
// pointer over a tile even though the person has not looked there yet.
for (const button of player.querySelectorAll('button')) {
  button.onpointermove = event => {
    if (event.pointerType !== 'touch' && !event.buttons && input !== 'keyboard') aim(button, 'gaze');
  };
  button.onpointerleave = button.onpointercancel = () => {
    if (target === button && input !== 'keyboard') stop();
  };
  if (button === $('exit') || button === $('play')) continue;
  button.onpointerdown = event => {
    if (event.button !== 0) return;
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    aim(button, 'press');
  };
  button.onclick = event => {
    if (!event.detail && view) {
      view.startTurn?.();
      moveView(button, 10);
    }
  };
}
window.addEventListener('pointerup', () => {
  if (input === 'press') stop();
});
function resetInput() {
  stop();
  hidePointer();
}
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', resetInput);
window.addEventListener('resize', () => {
  resetInput();
  view?.resize?.();
});
window.addEventListener('keydown', event => {
  if (session && event.key === 'Escape') return leave();
  if (!view || !Object.hasOwn(arrows, event.key)) return;
  event.preventDefault();
  if (!event.repeat) aim(arrows[event.key], 'keyboard');
});
window.addEventListener('keyup', event => {
  if (input === 'keyboard' && arrows[event.key] === target) stop();
});

function loading(active) {
  start.hidden = active;
  $('loading').hidden = !active;
  $('options-inline-container').inert = active;
  $('language-toggle').disabled = active;
}

function leave() {
  if (!session) return;
  session.abort();
  session = null;
  resetInput();
  view?.dispose();
  view = null;
  player.classList.remove('video', 'playing');
  $('play').hidden = true;
  enableArrows(true);
  player.hidden = true;
  menu.hidden = false;
  loading(false);
  $('message').textContent = '';
  if (ownsFullscreen && document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
  ownsFullscreen = false;
  start.focus({preventScroll: true});
}
$('cancel').onclick = $('exit').onclick = leave;
$('play').onclick = () => {
  stop();
  view?.play();
};

function failure(error) {
  switch (error.message) {
    case 'file': return t('Le navigateur ne peut pas lire ce fichier. Essaie un MP4 en H.264 ou un WebM.', 'This browser cannot play the file. Try an H.264 MP4 or WebM.');
    case 'webgl': return t('Le rendu 360° nécessite WebGL 2. Active l’accélération graphique ou essaie une résolution plus faible.', '360° playback needs WebGL 2. Enable graphics acceleration or try a lower resolution.');
    case 'not360': return t('La rotation est indisponible. Vérifie que la vidéo est à 360° ou essaie Chrome sur ordinateur.', 'Rotation unavailable. Check that this is a 360° video or try desktop Chrome.');
    case 'embed': return t('Le propriétaire limite la lecture sur les autres sites. Choisis une autre vidéo.', 'The owner restricts playback on other sites. Choose another video.');
    case 'youtube': return t('Impossible de lire cette vidéo YouTube. Vérifie le lien ou essaie une autre vidéo.', 'Unable to play this YouTube video. Check the link or try another video.');
    case 'flat': return t('Cette photo n’est pas à 360°. Essaie le panorama d’essai.', 'This photo is not a 360° image. Try the sample panorama.');
    case 'nearby': return t('Aucune photo à 360° trouvée à proximité. Choisis une autre scène.', 'No nearby 360° photo found. Choose another scene.');
    case 'limit': return t('Mapillary reçoit trop de demandes. Réessaie plus tard.', 'Mapillary is busy. Try again later.');
    case 'token': return t('Accès à Mapillary refusé.', 'Mapillary access denied.');
    default: return t('Impossible de charger la photo Mapillary. Vérifie ta connexion ou essaie une autre scène.', 'Cannot load the Mapillary photo. Check your connection or try another scene.');
  }
}

$('menu').onsubmit = async event => {
  event.preventDefault();
  if (session) return;
  const video = videoMode();
  const local = $('file-mode').checked;
  const file = $('video-file').files[0];
  if (local && !file) {
    $('message').textContent = t('Choisis une vidéo 360° sur cet appareil.', 'Choose a 360° video on this device.');
    $('video-file').focus();
    return;
  }
  const id = local ? null : video ? youtubeId($('video-link').value) : photoKey();
  if (!local && !id) {
    if (video) {
      $('message').textContent = t('Colle un lien YouTube valide ou choisis la vidéo d’essai.', 'Paste a valid YouTube link or choose the sample video.');
      $('video-link').focus();
      return;
    }
    $('message').textContent = t('Entre un lien ou un numéro de photo Mapillary valide.', 'Enter a valid Mapillary link or photo ID.');
    $('custom').open = true;
    $('photo').focus();
    return;
  }
  session = new AbortController();
  const {signal} = session;
  const custom = $('photo').value.trim();
  const place = custom ? null : selected.dataset;
  loading(true);
  $('message').textContent = video ? t('Chargement de la vidéo…', 'Loading video…')
    : t('Recherche d’une photo à 360°…', 'Looking for a 360° photo…');
  $('cancel').focus();
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().then(() => {
      if (session) ownsFullscreen = true;
      else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }).catch(() => {});
  }
  function fail(error) {
    if (signal.aborted) return;
    leave();
    $('message').textContent = failure(error);
  }
  try {
    if (video) {
      if (!local) await loadYouTube();
      signal.throwIfAborted();
      player.classList.add('video');
      menu.hidden = true;
      player.hidden = false;
      enableArrows(false);
      const events = {
        fail,
        ready() { enableArrows(true); },
        state(playing) {
          player.classList.toggle('playing', playing);
          if (playing && target === $('play')) stop();
          $('play').hidden = playing;
        }
      };
      const yaw = Number(params.get('yaw'));
      view = local
        ? localVideoView($('view'), file, $('projection').value, Number.isFinite(yaw) ? yaw : 0, events)
        : videoView($('view'), id, events);
      return;
    }
    const photo = id === 'canal' ? {id, thumb_2048_url: canal} : await selectPanorama(id, place, signal);
    signal.throwIfAborted();
    const hd = photo.thumb_original_url;
    const url = photo.thumb_2048_url || hd || photo.thumb_1024_url;
    if (!url) throw new Error('missing');
    const image = await panoramaImage(url, signal);
    signal.throwIfAborted();
    const pos = custom && custom !== id ? Object.fromEntries(new URL(custom).searchParams) : place;
    const coord = key => String(photo.id) === id && pos?.[key] && Number(pos[key]) >= 0 && Number(pos[key]) <= 1
      ? Number(pos[key]) : .5;
    view = panoramaView($('view'), coord('x'), coord('y'));
    view.show(image);
    credits.set(id, photo);
    showCredits(photo);
    menu.hidden = true;
    player.hidden = false;
    if (hd && hd !== url && !navigator.connection?.saveData && (!photo.width || photo.width > image.naturalWidth)) {
      panoramaImage(hd, signal).then(original => {
        if (!signal.aborted && original.naturalWidth > image.naturalWidth) view.show(original);
      }).catch(() => {}); // Keep the initial panorama if the original is unavailable.
    }
  } catch (error) {
    fail(error);
  }
};
