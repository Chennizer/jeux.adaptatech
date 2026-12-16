'use strict';

const $ = id => document.getElementById(id);
let english = false;
try { english = localStorage.getItem('siteLanguage') === 'en'; } catch {}
const t = (fr, en) => english ? en : fr;
const options = $('options');
const starts = [...$('destination').options].map(option => option.value);
const sounds = spacePromptSounds.filter(sound => sound.src);
// The fragment stores only the itinerary, never the client token or image URLs.
const fragment = new URLSearchParams(location.hash.slice(1));
const route = {
  first: photoId(fragment.get('start') || '') || starts[0],
  last: photoId(fragment.get('end') || ''),
  reverse: fragment.get('reverse') === '1'
};
const link = id => 'https://www.mapillary.com/app/?pKey=' + id;
const audio = new Audio();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let transition = 'step';
let session = null;
let idleTimer, hideTimer;
let reminder = {seconds: 10, cue: 0, sound: 1};

function menu(select, names, fallback) {
  const index = select.selectedIndex;
  select.replaceChildren(...names.map(name => new Option(name)));
  select.selectedIndex = index === -1 ? fallback : index;
}
function describeRoute() {
  const titles = [
    [t('Tour Eiffel', 'Eiffel Tower'), 'Paris · France'],
    [t('Tour Eiffel', 'Eiffel Tower'), 'Paris · France'],
    ['Times Square', t('New York · États-Unis', 'New York · USA')],
    [t('Colisée', 'Colosseum'), t('Rome · Italie', 'Rome · Italy')]
  ];
  const [name, place] = titles[starts.indexOf(route.first)] ?? [t('Ma balade', 'My walk'), 'Mapillary'];
  $('title').textContent = name;
  $('place').textContent = place;
  $('source').href = link(route.first);
}
function translate() {
  document.documentElement.lang = t('fr', 'en');
  $('language').textContent = t('EN', 'FR');
  for (const el of document.querySelectorAll('[data-en]')) {
    el.dataset.fr ??= el.textContent;
    el.textContent = t(el.dataset.fr, el.dataset.en);
  }
  menu($('cue'), spacePromptImages.map(item => t(item.alt.fr, item.alt.en)), 0);
  menu($('sound'), [...sounds.map(item => t(item.label.fr, item.label.en)), t('Aucun', 'None')], 1);
  $('message').textContent = '';
  describeRoute();
}
translate();
$('language').onclick = () => { english = !english; translate(); $('start').focus({preventScroll: true}); };
$('cue').onchange = () => { $('sample').src = spacePromptImages[$('cue').selectedIndex].src; };
$('settings').onclick = () => {
  $('first').value = route.first;
  $('last').value = route.last;
  $('reverse').checked = route.reverse;
  $('transition').value = reducedMotion.matches ? 'none' : transition;
  $('transition').disabled = reducedMotion.matches;
  $('motionNote').hidden = !reducedMotion.matches;
  $('cue').selectedIndex = reminder.cue;
  $('sound').selectedIndex = reminder.sound;
  $('seconds').value = reminder.seconds;
  $('first').oninput();
  $('last').oninput();
  $('cue').onchange();
  options.showModal();
};
$('close').onclick = () => options.close();
$('first').oninput = () => {
  $('first').setCustomValidity('');
  const id = photoId($('first').value);
  $('destination').value = starts.includes(id) ? id : '';
};
$('last').oninput = () => {
  $('last').setCustomValidity('');
  $('direction').hidden = Boolean($('last').value.trim());
};
$('destination').onchange = () => {
  $('first').value = $('destination').value;
  $('last').value = '';
  $('reverse').checked = false;
  $('first').oninput();
  $('last').oninput();
  if (!$('first').value) $('first').focus();
};
options.querySelector('form').onsubmit = event => {
  for (const input of [$('first'), $('last')]) {
    if ((input.required || input.value.trim()) && !photoId(input.value)) {
      event.preventDefault();
      input.setCustomValidity(t('Saisis un lien Mapillary ou un numéro de photo.', 'Enter a Mapillary link or photo ID.'));
      input.reportValidity();
      return;
    }
  }
  route.first = photoId($('first').value);
  route.last = photoId($('last').value);
  route.reverse = !route.last && $('reverse').checked;
  if (!$('transition').disabled) transition = $('transition').value;
  reminder = {
    cue: $('cue').selectedIndex,
    sound: $('sound').selectedIndex,
    seconds: Number($('seconds').value)
  };
  const params = new URLSearchParams({start: route.first});
  if (route.last) params.set('end', route.last);
  if (route.reverse) params.set('reverse', '1');
  history.replaceState(null, '', '#' + params);
  $('message').textContent = '';
  describeRoute();
};
options.addEventListener('close', () => $('start').focus({preventScroll: true}));

function hideReminder() {
  clearTimeout(idleTimer);
  clearTimeout(hideTimer);
  $('reminder').hidden = true;
  audio.pause();
}
function armReminder() {
  hideReminder();
  idleTimer = setTimeout(() => {
    $('reminder').querySelector('img').src = spacePromptImages[reminder.cue].src;
    $('reminder').hidden = false;
    const sound = sounds[reminder.sound];
    if (sound) {
      audio.src = sound.src;
      audio.play().catch(() => {});
    }
    hideTimer = setTimeout(armReminder, 5000);
  }, reminder.seconds * 1000);
}

function errorText(error) {
  const errors = {
    token: t('Le jeton Mapillary est invalide.', 'Mapillary rejected the client token.'),
    limit: t('Limite Mapillary atteinte. Réessaie plus tard.', 'Mapillary request limit reached. Try later.'),
    outside: t('Vérifie que les deux photos font partie de la même série.', 'Choose two photos from the same sequence.'),
    single: t('Fin de série. Essaie le sens inverse ou un autre départ.', 'No more photos. Try reversing the order or changing the start.'),
    missing: t('Photo indisponible. Réessaie avec Espace.', 'Photo unavailable. Press Space to retry.'),
    unavailable: t('Mapillary ne trouve pas cette série. Vérifie le lien ou réessaie.', 'Mapillary could not load this series. Check the link or try again.')
  };
  return errors[error.message] || t('Connexion à Mapillary impossible. Réessaie avec Espace.', 'Cannot reach Mapillary. Press Space to retry.');
}

function exitWalk() {
  session?.controller.abort();
  session = null;
  hideReminder();
  $('message').textContent = '';
  $('scene').replaceChildren();
  $('player').hidden = true;
  $('cover').hidden = false;
  $('language').disabled = $('settings').disabled = $('start').disabled = false;
  $('start').focus({preventScroll: true});
}

// Preload exactly one image. A failed preload is retried on the next press.
function preload(walk) {
  const id = walk.ids[walk.index + 1];
  return loadPhoto(id, walk.controller.signal).catch(() => null);
}

function showPhoto(image, restart) {
  const scene = $('scene');
  const previous = scene.lastElementChild;
  const mode = reducedMotion.matches ? 'none' : transition;
  const frame = document.createElement('div');
  frame.className = mode === 'step' ? 'frame step' : 'frame';
  const crop = document.createElement('div');
  crop.className = 'crop';
  if (!image.classList.contains('forward')) {
    crop.style.setProperty('--ratio', image.naturalWidth / image.naturalHeight);
  }
  crop.append(image);
  frame.append(crop);

  // Settle an interrupted step before starting another. Never stack three photos.
  for (const animation of scene.getAnimations({subtree: true})) animation.finish();
  if (!previous || mode === 'none') {
    scene.replaceChildren(frame);
    return;
  }
  scene.replaceChildren(previous, frame);
  const step = mode === 'step' && !restart;
  const timing = {duration: step ? 620 : 300, easing: 'ease-in-out'};
  if (step) {
    // Both views move forward through the dissolve, then stop at the resting crop.
    previous.querySelector('img').animate([{transform: 'scale(1.065)', offset: 1}], timing);
    image.animate([{transform: 'scale(1)', offset: 0}], timing);
  }
  const fade = step
    ? [{opacity: 0}, {opacity: 0, offset: 0.18}, {opacity: 1, offset: 0.82}, {opacity: 1}]
    : [{opacity: 0}, {opacity: 1}];
  frame.animate(fade, timing).finished.then(() => previous.remove());
}

async function advance() {
  if (options.open || session?.busy) return;
  if (session && session.index === session.ids.length - 1) {
    session.index = -1;
  }
  if (!session) {
    session = {index: -1, controller: new AbortController()};
    $('language').disabled = $('settings').disabled = $('start').disabled = true;
    $('message').textContent = t('Chargement de la promenade…', 'Loading the walk…');
  }
  const walk = session;
  const signal = walk.controller.signal;
  walk.busy = true;
  hideReminder();
  $('finish').disabled = $('next').disabled = true;
  $('notice').textContent = '';
  const loading = setTimeout(() => {
    if (!signal.aborted) $('notice').textContent = t('Chargement…', 'Loading…');
  }, 300);
  try {
    walk.ids ??= await loadItinerary(route.first, route.last, route.reverse, signal);
    const next = walk.index + 1;
    const photo = await walk.pending ?? await loadPhoto(walk.ids[next], signal);
    if (signal.aborted) return;
    walk.index = next;
    const last = next === walk.ids.length - 1;
    showPhoto(photo.image, next === 0);
    $('cover').hidden = true;
    $('player').hidden = false;
    $('finish').hidden = next === 0 || last;
    $('notice').textContent = last ? t('Fin de la promenade', 'End of the walk') : '';
    $('position').textContent = (next + 1) + ' / ' + walk.ids.length;
    $('credit').href = link(photo.id);
    $('credit').textContent = photo.author ? photo.author + ' · Mapillary' : 'Mapillary';
    $('next').textContent = last ? t('Recommencer ↻', 'Restart ↻') : t('Espace  →', 'Space  →');
    const progress = document.querySelector('progress');
    progress.max = walk.ids.length;
    progress.value = next + 1;
    walk.pending = last ? null : preload(walk);
    if (!last) armReminder();
  } catch (error) {
    if (signal.aborted) return;
    if (walk.index < 0) {
      exitWalk();
      $('message').textContent = errorText(error);
    } else {
      $('notice').textContent = errorText(error);
      $('next').textContent = t('Réessayer →', 'Retry →');
    }
  } finally {
    clearTimeout(loading);
    walk.busy = false;
    if (!signal.aborted) $('finish').disabled = $('next').disabled = false;
  }
}

$('start').onclick = $('next').onclick = $('scene').onclick = advance;
$('exit').onclick = exitWalk;
$('finish').onclick = () => {
  const id = session.ids[session.index];
  exitWalk();
  $('settings').click();
  $('last').value = id;
  $('last').oninput();
  $('last').focus();
};
window.addEventListener('keydown', event => {
  if (options.open) return;
  if (event.key === 'Escape' && session) return exitWalk();
  if (event.code !== 'Space' && event.key !== ' ') return;
  if (event.target.matches('#exit, #finish, #settings, #language, a')) return;
  event.preventDefault();
  if (!event.repeat) advance();
});

// Poll the current state once per frame and react only on a rising edge.
let padDown = false;
function pollGamepad() {
  const pad = Array.from(navigator.getGamepads()).find(Boolean);
  const pressed = Boolean(pad?.buttons[0]?.pressed);
  if (pressed && !padDown && !document.hidden) advance();
  padDown = pressed;
  if (pad) requestAnimationFrame(pollGamepad);
  else listening = false;
}
let listening = false;
function connectGamepad() {
  if (listening) return;
  listening = true;
  requestAnimationFrame(pollGamepad);
}
if (navigator.getGamepads) {
  window.addEventListener('gamepadconnected', connectGamepad);
  try { if (Array.from(navigator.getGamepads()).some(Boolean)) connectGamepad(); } catch { /* Permissions policy */ }
}
