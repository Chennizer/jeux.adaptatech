'use strict';

const $ = id => document.getElementById(id);
const menu = $('control-panel');
const player = $('player');
const speaker = $('sound');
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
let language = 'fr';
const languageToggle = $('language-toggle');
let session;
let view;
let target;
let input;
let frame;
let timer;
const t = (fr, en, ja = en) => language === 'ja' ? ja : language === 'en' ? en : fr;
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

const video = document.body.classList.contains('films');
const params = new URLSearchParams(location.hash.slice(1));
// Preserve old YouTube bookmarks. The videos page only selects listed IDs.
if (!video && params.has('youtube')) {
  location.replace('../videos-360/#youtube=' + encodeURIComponent(params.get('youtube')));
}

function settings() {
  for (const control of controls) {
    const unit = {size: ' %', opacity: ' %', dwell: ' ms', speed: '°/s'}[control.id];
    control.labels[0].querySelector('output').value = control.value + unit;
  }
  if (video) return;
  document.body.style.setProperty('--size', $('size').value);
  document.body.style.setProperty('--opacity', $('opacity').value + '%');
}

try {
  const preferred = (video && localStorage.getItem('videos360Language')) || localStorage.getItem('siteLanguage');
  if (preferred === 'en' || (video && preferred === 'ja')) language = preferred;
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
      const saved = JSON.parse(localStorage.getItem('panorama360') || '{}');
      for (const field of controls) saved[field.id] = field.value;
      localStorage.setItem('panorama360', JSON.stringify(saved));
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
  $('message').textContent = '';
  const button = video || !$('photo').value.trim() ? selected : null;
  for (const place of places) place.setAttribute('aria-pressed', place === button);
  const data = button?.dataset;
  const sample = !video && photoKey() === 'canal';
  $('art').src = sample ? canal : button?.querySelector('img').src || '../../gaming/promenade/custom.svg';
  $('title').textContent = sample ? 'Canal' : button?.querySelector('span').textContent || t('Mon panorama', 'My panorama');
  $('place').textContent = (language === 'en' && data?.placeEn) || data?.place || 'Mapillary';
  if (video) $('watch').href = 'https://www.youtube.com/watch?v=' + selected.dataset.id;
  else showCredits(credits.get(photoKey()));
}

function translate() {
  document.documentElement.lang = language;
  if (video) {
    languageToggle.value = language;
    languageToggle.setAttribute('aria-label', t('Langue', 'Language', '言語'));
  } else languageToggle.textContent = t('EN', 'FR');
  for (const el of document.querySelectorAll('[data-en]')) {
    el.dataset.fr ??= el.textContent;
    el.textContent = t(el.dataset.fr, el.dataset.en, el.dataset.ja);
  }
  if (video) document.title = $('options-main-title').textContent + ' · Adaptatech';
  $('left').ariaLabel = t('Tourner à gauche', 'Turn left', '左を向く');
  $('up').ariaLabel = t('Regarder en haut', 'Look up', '上を見る');
  $('down').ariaLabel = t('Regarder en bas', 'Look down', '下を見る');
  $('right').ariaLabel = t('Tourner à droite', 'Turn right', '右を向く');
  preview();
}

if (video) {
  languageToggle.onchange = () => {
    language = languageToggle.value;
    try { localStorage.setItem('videos360Language', language); } catch {}
    translate();
  };
} else {
  languageToggle.onclick = () => {
    language = language === 'fr' ? 'en' : 'fr';
    translate();
  };
}
for (const place of places) {
  place.onclick = () => {
    selected = place;
    if (!video) {
      $('photo').value = '';
      $('custom').open = false;
    }
    preview();
  };
}

if (video) {
  selected = places.find(button => button.dataset.id === params.get('youtube')) || places[0];
  const groups = [...$('collections').querySelectorAll('button')];
  const groupOf = button => button.dataset.group || 'nature';
  const choices = new Map();
  function showGroup(group) {
    choices.set(groupOf(selected), selected);
    for (const tab of groups) tab.setAttribute('aria-pressed', tab.dataset.group === group);
    for (const card of places) card.hidden = groupOf(card) !== group;
    selected = choices.get(group) || places.find(card => !card.hidden);
    preview();
  }
  for (const tab of groups) tab.onclick = () => showGroup(tab.dataset.group);
  showGroup(groupOf(selected));

  // Extra metadata is optional. A slow response must never change selection.
  for (const card of places) {
    const poster = card.querySelector('img');
    if (!poster.src.startsWith('https://i.ytimg.com/')) continue;
    const fallback = () => {
      poster.onerror = null;
      poster.src = '../../gaming/promenade/custom.svg';
      if (selected === card) $('art').src = poster.src;
    };
    poster.onerror = fallback;
    if (poster.complete && !poster.naturalWidth) fallback();
    if (card.dataset.place !== 'YouTube') continue;
    const url = 'https://www.youtube.com/watch?v=' + card.dataset.id;
    fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url))
      .then(response => response.ok ? response.json() : null)
      .then(info => {
        if (!info) return;
        if (info.author_name) card.dataset.place = info.author_name;
        const label = card.querySelector('[data-auto-title]');
        if (info.title && label) {
          label.textContent = label.dataset.ja = label.dataset.en = label.dataset.fr = info.title;
          card.title = info.title;
        }
        if (selected === card) {
          $('place').textContent = card.dataset.place;
          $('title').textContent = card.querySelector('span').textContent;
        }
      }).catch(() => {});
  }
} else {
  $('photo').oninput = preview;
  function example(value) {
    $('photo').value = value;
    preview();
    start.focus();
  }
  // Spherical example from MapillaryJS, doc/docs/main/component.md.
  $('original').onclick = () => example('300943088210479');
  $('canal').onclick = () => example(canal);
  const initial = params.get('start');
  if (initial) {
    const preset = places.find(place => place.dataset.id === initial);
    if (preset) selected = preset;
    else {
      $('photo').value = initial === 'canal' ? canal : initial;
      $('custom').open = true;
    }
  }
}
translate();

const cursorTimeout = 3000;
let lastCursor;

// A stalled tracker can keep sending pointer events at identical coordinates.
function recordCursor(event) {
  const {clientX: x, clientY: y} = event;
  if (lastCursor && lastCursor.x === x && lastCursor.y === y) return false;
  lastCursor = {x, y, pressed: Boolean(event.buttons), time: performance.now()};
  return true;
}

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
  const audio = button === speaker;
  const dwell = Math.max(back ? 1500 : (play || audio) ? 900 : 0, Number($('dwell').value));
  const delay = source === 'gaze' ? dwell : 0;
  function begin() {
    if (back) return leave();
    button.classList.remove('pending');
    if (play) return view.play();
    if (audio) return view.toggleSound();
    view.startTurn?.();
    button.classList.add('turning');
    const speed = Number($('speed').value);
    let last = performance.now();
    function turn(now) {
      // Include dwell time. Keep the last position after stopping so
      // repeated samples cannot restart rotation until the cursor moves.
      if (source !== 'keyboard' && lastCursor && performance.now() - lastCursor.time >= cursorTimeout) {
        return stop();
      }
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
    if (event.pointerType === 'touch' || input === 'keyboard' || button.disabled) return;
    if (!Object.hasOwn(directions, button.id)) {
      if (!event.buttons) aim(button, 'gaze');
      return;
    }
    if (event.buttons && !lastCursor?.pressed) return;
    if (recordCursor(event)) aim(button, event.buttons ? 'press' : 'gaze');
  };
  button.onpointerleave = button.onpointercancel = () => {
    lastCursor = null;
    if (target === button && input !== 'keyboard') stop();
  };
  if (button === speaker || button === $('exit') || button === $('play')) continue;
  button.onpointerdown = event => {
    if (event.button !== 0) return;
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    lastCursor = null;
    if (event.pointerType !== 'touch') recordCursor(event);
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
  if (lastCursor?.pressed) lastCursor = null;
  if (input === 'press') stop();
});
function resetInput() {
  lastCursor = null;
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
  languageToggle.disabled = active;
}

// Prepare an empty iframe while the user chooses a video. Keep the
// actual load and play commands in the Start gesture, before fullscreen.
let preparedVideo;
async function prepareVideo() {
  start.disabled = true;
  const pending = t('Préparation du lecteur…', 'Preparing player…', 'プレーヤーを準備中…');
  $('message').textContent = pending;
  function failed(error) {
    if (session) leave();
    else {
      preparedVideo?.dispose();
      preparedVideo = null;
      start.disabled = false;
    }
    $('message').textContent = failure(error);
  }
  try {
    await loadYouTube();
    preparedVideo = videoView($('view'), {
      prepared() {
        start.disabled = false;
        if ($('message').textContent === pending) $('message').textContent = '';
      },
      fail: failed,
      ready() { enableArrows(true); },
      sound(enabled) {
        speaker.hidden = false;
        speaker.setAttribute('aria-pressed', String(enabled));
        speaker.title = enabled ? t('Couper le son', 'Mute', 'ミュートする') : t('Activer le son', 'Unmute', 'ミュートを解除する');
      },
      state(playing) {
        player.classList.toggle('playing', playing);
        if (playing && target === $('play')) stop();
        $('play').hidden = playing;
      }
    });
  } catch (error) {
    failed(error);
  }
}
if (video) prepareVideo();

function leave() {
  if (!session) return;
  session.abort();
  session = null;
  resetInput();
  view?.dispose();
  view = null;
  player.classList.remove('video', 'playing');
  if (video) speaker.hidden = $('play').hidden = true;
  enableArrows(true);
  player.hidden = true;
  menu.hidden = false;
  loading(false);
  $('message').textContent = '';
  if (ownsFullscreen && document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
  ownsFullscreen = false;
  start.focus({preventScroll: true});
  if (video) prepareVideo();
}
$('cancel').onclick = $('exit').onclick = leave;
if (speaker) speaker.onclick = () => {
  stop();
  view?.toggleSound();
};
if (video) $('play').onclick = () => {
  stop();
  view?.play();
};

function failure(error) {
  switch (error.message) {
    case 'not360': return t('La rotation est indisponible. Essaie une autre vidéo ou Chrome sur ordinateur.', 'Rotation unavailable. Try another video or desktop Chrome.', '視点を動かせません。別の動画かパソコン版の Chrome をお試しください。');
    case 'embed': return t('Le propriétaire limite la lecture sur les autres sites. Choisis une autre vidéo.', 'The owner restricts playback on other sites. Choose another video.', 'この動画は他のサイトで再生できません。別の動画を選んでください。');
    case 'youtube': return t('Impossible de lire cette vidéo YouTube. Essaie une autre vidéo.', 'Unable to play this YouTube video. Try another video.', 'この YouTube 動画を再生できません。別の動画を選んでください。');
    case 'flat': return t('Cette photo n’est pas à 360°. Essaie le panorama d’essai.', 'This photo is not a 360° image. Try the sample panorama.');
    case 'nearby': return t('Aucune photo à 360° trouvée à proximité. Choisis une autre scène.', 'No nearby 360° photo found. Choose another scene.');
    case 'limit': return t('Mapillary reçoit trop de demandes. Réessaie plus tard.', 'Mapillary is busy. Try again later.');
    case 'token': return t('Accès à Mapillary refusé.', 'Mapillary access denied.');
    default: return t('Impossible de charger la photo Mapillary. Vérifie ta connexion ou essaie une autre scène.', 'Cannot load the Mapillary photo. Check your connection or try another scene.');
  }
}

$('menu').onsubmit = async event => {
  event.preventDefault();
  if (session || start.disabled) return;
  if (video && !preparedVideo) {
    return prepareVideo();
  }
  const id = video ? selected.dataset.id : photoKey();
  if (!id) {
    $('message').textContent = t('Entre un lien ou un numéro de photo Mapillary valide.', 'Enter a valid Mapillary link or photo ID.');
    $('custom').open = true;
    $('photo').focus();
    return;
  }
  session = new AbortController();
  const {signal} = session;
  loading(true);
  $('message').textContent = video ? t('Chargement de la vidéo…', 'Loading video…', '動画を読み込み中…')
    : t('Recherche d’une photo à 360°…', 'Looking for a 360° photo…');
  $('cancel').focus();
  if (video) {
    player.classList.add('video');
    menu.hidden = true;
    player.hidden = false;
    enableArrows(false);
    view = preparedVideo;
    preparedVideo = null;
    try {
      view.start(id);
    } catch (error) {
      fail(new Error('youtube'));
      return;
    }
  }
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
    if (video) return;
    const custom = $('photo').value.trim();
    const place = custom ? null : selected.dataset;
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
