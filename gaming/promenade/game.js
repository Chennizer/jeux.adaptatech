'use strict';

const $ = id => document.getElementById(id);
let english = false;
try { english = localStorage.getItem('siteLanguage') === 'en'; } catch {}
const t = (fr, en) => english ? en : fr;
const panel = $('control-panel');
const menu = $('menu');
const start = $('control-panel-start-button');
const destinations = [...$('destination').querySelectorAll('button')];
const sounds = spacePromptSounds.filter(sound => sound.src);
// Saved route links keep their original starting photo and scene artwork.
const destinationFor = id => destinations.find(button =>
  button.dataset.id === id || button.dataset.previousId === id);
function link(id) {
  const view = destinationFor(id)?.dataset;
  const center = view?.x ? '&x=' + view.x + '&y=' + view.y + '&zoom=0' : '';
  return 'https://www.mapillary.com/app/?pKey=' + id + center;
}
const audio = new Audio();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let session = null;
let idleTimer, hideTimer;

function fillSelect(select, names, fallback) {
  const index = select.selectedIndex;
  select.replaceChildren(...names.map(name => new Option(name)));
  select.selectedIndex = index === -1 ? fallback : index;
}

function readRoute() {
  const first = photoId($('first').value);
  const last = photoId($('last').value);
  return {first, last, reverse: !last && $('reverse').checked};
}

function describeRoute() {
  const {first, last, reverse} = readRoute();
  const original = first === $('original').dataset.id;
  const destination = original ? destinations[0] : destinationFor(first);
  for (const button of destinations) button.setAttribute('aria-pressed', button === destination);

  const data = destination?.dataset;
  $('title').textContent = destination?.querySelector('span').textContent ?? t('Ma balade', 'My walk');
  $('place').textContent = (english && data?.placeEn) || data?.place || 'Mapillary';
  $('art').src = destination?.querySelector('img').src ?? 'custom.svg';
  $('source').hidden = !first;
  $('source').href = link(first);
  $('direction').hidden = Boolean($('last').value.trim());
  $('original').hidden = destination !== destinations[0] || original;
  $('route-summary').textContent = last || !destination ? t('Personnalisé', 'Custom')
    : reverse ? t('Sens inverse', 'Reverse') : original ? 'Original' : t('Sens normal', 'Forward');
  $('message').textContent = '';
}

function changeRoute() {
  describeRoute();
  const {first, last, reverse} = readRoute();
  if (!first || ($('last').value.trim() && !last)) return;
  const params = new URLSearchParams({start: first});
  if (last) params.set('end', last);
  if (reverse) params.set('reverse', '1');
  history.replaceState(null, '', '#' + params);
}

function restoreRoute() {
  const params = new URLSearchParams(location.hash.slice(1));
  $('first').value = photoId(params.get('start') || '') || destinations[0].dataset.id;
  $('last').value = photoId(params.get('end') || '');
  $('reverse').checked = params.get('reverse') === '1';
  describeRoute();
}

function describeReminder() {
  $('sample').src = spacePromptImages[$('cue').selectedIndex].src;
  $('reminder-summary').textContent = $('seconds').value + ' s · ' + $('sound').selectedOptions[0].textContent;
}

function translate() {
  document.documentElement.lang = t('fr', 'en');
  $('language-toggle').textContent = t('EN', 'FR');
  for (const el of document.querySelectorAll('[data-en]')) {
    el.dataset.fr ??= el.textContent;
    el.textContent = t(el.dataset.fr, el.dataset.en);
  }
  fillSelect($('cue'), spacePromptImages.map(item => t(item.alt.fr, item.alt.en)), 0);
  fillSelect($('sound'), [...sounds.map(item => t(item.label.fr, item.label.en)), t('Aucun', 'None')], 1);
  describeRoute();
  describeReminder();
}

function updateMotion() {
  $('transition').disabled = reducedMotion.matches;
  $('motionNote').hidden = !reducedMotion.matches;
  if (reducedMotion.matches) menu.elements.motion.value = 'none';
}
restoreRoute();
translate();
updateMotion();
reducedMotion.addEventListener('change', updateMotion);
window.addEventListener('hashchange', () => {
  if (session) exitWalk();
  restoreRoute();
});
$('language-toggle').onclick = () => {
  english = !english;
  translate();
  start.focus({preventScroll: true});
};
for (const button of [...destinations, $('original')]) {
  button.onclick = () => {
    $('first').value = button.dataset.id;
    $('last').value = '';
    $('reverse').checked = false;
    changeRoute();
    if (button.hidden) $('first').focus();
    else start.focus({preventScroll: true});
  };
}
$('route-settings').oninput = changeRoute;
$('reminder-settings').oninput = describeReminder;
for (const details of menu.querySelectorAll('details')) {
  details.ontoggle = () => {
    if (details.open) details.scrollIntoView({block: 'nearest'});
  };
}

function validSettings() {
  for (const input of [$('first'), $('last'), $('seconds')]) {
    input.setCustomValidity('');
    if (input !== $('seconds') && (input.required || input.value.trim()) && !photoId(input.value)) {
      input.setCustomValidity(t('Saisis un lien Mapillary ou un numéro de photo.', 'Enter a Mapillary link or photo ID.'));
    }
    if (!input.validity.valid) {
      input.closest('details').open = true;
      input.reportValidity();
      return false;
    }
  }
  return true;
}

function hideReminder() {
  clearTimeout(idleTimer);
  clearTimeout(hideTimer);
  $('reminder').hidden = true;
  audio.pause();
}
function armReminder() {
  hideReminder();
  idleTimer = setTimeout(() => {
    $('reminder').querySelector('img').src = spacePromptImages[$('cue').selectedIndex].src;
    $('reminder').hidden = false;
    const sound = sounds[$('sound').selectedIndex];
    if (sound) {
      audio.src = sound.src;
      audio.play().catch(() => {});
    }
    hideTimer = setTimeout(armReminder, 5000);
  }, Number($('seconds').value) * 1000);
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

function preparing(active) {
  $('options-inline-container').inert = active;
  $('language-toggle').disabled = active;
  start.hidden = active;
  $('loading').hidden = !active;
  if (active) {
    $('preparation').removeAttribute('value');
    $('message').textContent = t('Préparation de la promenade…', 'Preparing the walk…');
    $('button-container').scrollIntoView({block: 'nearest'});
  } else {
    $('message').textContent = '';
  }
}

function exitWalk() {
  session?.controller.abort();
  if (session?.fullscreen && document.fullscreenElement === document.documentElement) {
    document.exitFullscreen().catch(() => {});
  }
  session = null;
  hideReminder();
  preparing(false);
  $('scene').replaceChildren();
  $('player').hidden = true;
  panel.hidden = false;
  start.focus({preventScroll: true});
}

function transitionMode() {
  return reducedMotion.matches ? 'none' : menu.elements.motion.value;
}

function createBuffer(walk) {
  const view = destinationFor(walk.ids[0])?.dataset;
  return new PhotoBuffer(walk.ids, walk.controller.signal, transitionMode() === 'step', view);
}

async function openWalk(walk) {
  const signal = walk.controller.signal;
  const {first, last, reverse} = readRoute();
  walk.ids = await loadItinerary(first, last, reverse, signal);
  signal.throwIfAborted();
  walk.buffer = createBuffer(walk);
  await walk.buffer.prime((ready, total) => {
    $('preparation').max = total;
    $('preparation').value = ready;
  });
}

function display(walk, photo, index) {
  const last = index === walk.ids.length - 1;
  const now = performance.now();
  showPhoto(photo, index === 0 ? null : walk.photo, transitionMode(), now - (walk.shownAt ?? 0));
  walk.shownAt = now;
  walk.index = index;
  walk.photo = photo;
  if ($('player').hidden) {
    panel.hidden = true;
    preparing(false);
    $('player').hidden = false;
  }
  $('finish').hidden = index === 0 || last;
  $('notice').textContent = last ? t('Fin de la promenade', 'End of the walk') : '';
  $('position').textContent = (index + 1) + ' / ' + walk.ids.length;
  $('credit').href = link(photo.id);
  $('credit').textContent = photo.author ? photo.author + ' · Mapillary' : 'Mapillary';
  $('next').textContent = last ? t('Recommencer ↻', 'Restart ↻') : t('Espace  →', 'Space  →');
  $('walk-progress').max = walk.ids.length;
  $('walk-progress').value = index + 1;
  if (!last) armReminder();
}

async function advance() {
  if (session?.busy) return;
  if (!session) {
    if (!validSettings()) return;
    session = {index: -1, controller: new AbortController()};
    // Request during the start gesture. Embedded browsers can still fill the viewport.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      const walk = session;
      document.documentElement.requestFullscreen().then(() => {
        if (session === walk) walk.fullscreen = true;
        else if (!session && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      }).catch(() => {});
    }
    preparing(true);
  }
  const walk = session;
  const signal = walk.controller.signal;
  walk.busy = true;
  hideReminder();
  $('finish').disabled = $('next').disabled = true;
  $('notice').textContent = '';
  // If the player catches the buffer, leave the current photo unobstructed.
  const loading = setTimeout(() => {
    if (!signal.aborted) $('next').textContent = t('Chargement…', 'Loading…');
  }, 800);
  try {
    if (!walk.ids) await openWalk(walk);
    signal.throwIfAborted();
    const index = (walk.index + 1) % walk.ids.length;
    if (index === 0 && walk.index >= 0) {
      walk.buffer = createBuffer(walk);
    }
    const photo = await walk.buffer.take(index);
    if (!signal.aborted) display(walk, photo, index);
  } catch (error) {
    if (signal.aborted) return;
    if (walk.index < 0) {
      exitWalk();
      $('message').textContent = errorText(error);
      $('message').scrollIntoView({block: 'nearest'});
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

menu.onsubmit = event => { event.preventDefault(); advance(); };
$('next').onclick = $('scene').onclick = advance;
$('exit').onclick = $('cancel').onclick = exitWalk;
$('finish').onclick = () => {
  const id = session.photo.id;
  exitWalk();
  $('last').value = id;
  changeRoute();
  $('route-settings').open = true;
  $('last').focus();
};
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && session) return exitWalk();
  if (event.code !== 'Space' && event.key !== ' ') return;
  if (event.repeat && session) {
    event.preventDefault();
    return;
  }
  if (event.target !== start && event.target !== $('next') &&
      event.target.closest('button, input, select, summary, a')) return;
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
