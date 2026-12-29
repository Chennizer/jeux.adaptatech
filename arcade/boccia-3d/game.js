import {
  ENDS, BALLS, STEP, distance, releaseSpeed,
  newEnd, release, step, measure, nextTeam, computerAim
} from './match.js';
import { isScanning, legSeconds, newShot, press, place, sweep, sweepSeconds, turnShortcut } from './controls.js';
import { createAudio } from './audio.js';
import { translate } from './copy.js';

const $ = id => document.getElementById(id);
const modes = Array.from(document.querySelectorAll('[data-mode]'));
const opponents = Array.from(document.querySelectorAll('[data-opponent]'));
const start = $('control-panel-start-button');
const menu = $('menu');
const action = $('launch');
const steps = Array.from(action.querySelectorAll('[data-step]'));
const speed = $('speed');
const meter = $('meter');
const settings = $('settings');
const summary = $('summary');
const canvas = $('court');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const config = {
  language: 'fr', opponent: 'cpu', mode: 'full', dwell: 0, sweep: 5,
  reduced: reducedMotion.matches
};
try {
  const preference = localStorage.getItem('bocciaSpeed');
  if (preference !== null) speed.value = preference;
  const saved = localStorage.getItem('siteLanguage');
  if (['fr', 'en', 'ja'].includes(saved)) config.language = saved;
} catch { /* Private browsing can disable storage. */ }
const t = key => translate(config.language, key);
// Editing the menu between throws must leave a paused match intact.
let selectedMode = config.mode;
let selectedOpponent = config.opponent;

function updateMenu() {
  for (const button of modes) button.setAttribute('aria-pressed', button.dataset.mode === selectedMode);
  for (const button of opponents) button.setAttribute('aria-pressed', button.dataset.opponent === selectedOpponent);
  $('mode-description').textContent = t(selectedMode + 'Help');
  $('mode-description').classList.toggle('assistive', selectedMode !== 'assisted');
  $('speed-control').hidden = selectedMode === 'assisted';
  updateSpeed();
}

const state = {
  top: false, follow: 0, launch: 0, reach: null, ready: false, aim: null, end: newEnd(1)
};
let view;
let scores = { red: 0, blue: 0 };
let phase, elapsed, shot, accumulator, pendingTeam;
let previousTime, frame, needsPaint;
const audio = createAudio();
let sound = true, rampSeconds;
let dragging = false;
const isCpu = () => config.opponent === 'cpu' && state.end.turn === 'blue';
const player = team => t(config.opponent === 'cpu' ? (team === 'red' ? 'you' : 'cpu') : team);

document.addEventListener('pointerdown', audio.unlock);
document.addEventListener('keydown', audio.unlock);

// Preserve the current angle or power when changing speed during a pause.
function updateSpeed() {
  const value = speed.valueAsNumber;
  const duration = sweepSeconds(value);
  if (state.ready && isScanning(state.aim)) elapsed *= duration / config.sweep;
  config.sweep = duration;
  const seconds = legSeconds(selectedMode, duration);
  const formatter = new Intl.NumberFormat(config.language, { maximumFractionDigits: 1 });
  speed.setAttribute('aria-valuetext', formatter.format(seconds) + ' s');
  speed.style.setProperty('--speed', value + '%');
}
speed.oninput = updateSpeed;
speed.onchange = () => {
  try { localStorage.setItem('bocciaSpeed', speed.value); } catch { /* Storage may be disabled. */ }
};

function label(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

function translateUI() {
  document.documentElement.lang = config.language;
  document.querySelectorAll('[data-text]').forEach(el => el.textContent = t(el.dataset.text));
  document.querySelectorAll('[data-label]').forEach(el => label(el, t(el.dataset.label)));
  $('language-toggle').textContent = { fr: 'EN', en: '日本語', ja: 'FR' }[config.language];
  updateMenu();
  label($('view'), t(state.top ? 'ramp' : 'top'));
}

function scoreboard() {
  const end = state.end;
  $('round').textContent = end.number + '/' + ENDS;
  $('round').setAttribute('aria-label', t('end') + ' ' + $('round').textContent);
  $('blue-icon').setAttribute('href', config.opponent === 'cpu' ? '#bot' : '#person');
  for (const team of ['red', 'blue']) {
    const score = $(team + '-score');
    score.textContent = scores[team];
    score.parentElement.classList.toggle('active', end.turn === team);
    score.parentElement.setAttribute('aria-label', player(team) + ' ' + scores[team]);
    const balls = $(team + '-left');
    balls.replaceChildren();
    balls.setAttribute('role', 'img');
    balls.setAttribute('aria-label', t('remaining') + ' ' + end.left[team]);
    for (let i = 0; i < BALLS; i++) {
      const dot = document.createElement('i');
      dot.classList.toggle('used', i >= end.left[team]);
      balls.append(dot);
    }
  }
}

function updateMeter(aim) {
  const value = aim.stage === 'aim' ? 50 * (1 + aim.angle / aim.arc) : aim.power;
  meter.style.setProperty('--value', value + '%');
}

function showAction(stage, team) {
  const shortcut = turnShortcut(config.opponent, team);
  action.setAttribute('aria-keyshortcuts', shortcut);
  action.setAttribute('aria-label', t(stage));
  const active = steps.findIndex(el => el.dataset.step === stage);
  steps.forEach((el, index) => {
    el.classList.toggle('current', index === active);
    el.classList.toggle('done', index < active);
  });
}

function updateStatus() {
  const { end, aim, ready } = state;
  const stage = aim.stage === 'aim' && config.mode === 'single' ? 'throw' : aim.stage;
  const feedback = $('feedback');
  const settled = phase === 'settled' || phase === 'return';
  meter.hidden = !ready || config.mode !== 'full' || !isScanning(aim);
  if (!meter.hidden) {
    meter.dataset.stage = stage;
    updateMeter(aim);
  }
  action.hidden = !ready;
  action.disabled = !ready || stage === 'place';
  feedback.hidden = !settled;
  let message = t(phase === 'cpu' ? 'thinking' : 'rolling');
  if (ready) {
    showAction(stage, end.turn);
    message = player(end.turn) + '. ' + t(stage);
    if (stage !== 'place') message += '. ' + t(turnShortcut(config.opponent, end.turn) === 'Enter' ? 'enter' : 'space');
    const { nearest } = measure(end);
    const distances = ['red', 'blue'].filter(team => Number.isFinite(nearest[team]))
      .map(team => player(team) + ' ' + Math.round(nearest[team] * 100) + ' cm');
    if (distances.length) message += '. ' + t('distance') + ' ' + distances.join(', ');
  } else if (settled) {
    const onCourt = end.balls.includes(shot);
    message = onCourt ? Math.round(distance(shot, end.jack) * 100) + ' cm' : t('out');
    feedback.classList.toggle('out', !onCourt);
    feedback.querySelector('span').textContent = onCourt ? message : '';
  }
  $('announcement').textContent = message;
  canvas.classList.toggle('selecting', ready && config.mode === 'assisted');
}

function enter(next) {
  phase = next;
  state.ready = next === 'ready';
  elapsed = 0;
  dragging = false;
  resetDwell();
  updateStatus();
  scoreboard();
  render();
}

function startTurn() {
  state.launch = 0;
  state.reach = null;
  state.follow = 0;
  state.aim = isCpu() ? computerAim(state.end) : newShot(config.mode, state.end.jack);
  enter(isCpu() ? 'cpu' : 'ready');
}

function startEnd(number) {
  if (number === 1) scores = { red: 0, blue: 0 };
  state.end = newEnd(number);
  startTurn();
}

function launch() {
  if (state.top || reducedMotion.matches) return descend();
  state.reach = 0;
  enter('reach');
}

function descend() {
  // A quadratic descent exits at twice the mean speed. Limit the wait on very short throws.
  rampSeconds = Math.min(1.05, 2 * view.rampLength / releaseSpeed(state.aim));
  audio.release(rampSeconds);
  enter('ramp');
}

function finishEnd() {
  const result = measure(state.end);
  scores.red += result.red;
  scores.blue += result.blue;
  const final = state.end.number === ENDS;
  const tally = final ? scores : result;
  const cpu = config.opponent === 'cpu';
  let winner = 'draw';
  if (tally.red > tally.blue) winner = cpu ? 'win' : 'redWins';
  if (tally.red < tally.blue) winner = cpu ? 'lose' : 'blueWins';
  $('winner').textContent = t(winner);
  $('end-score').textContent = player('red') + ' ' + tally.red + ' – ' + tally.blue + ' ' + player('blue');
  $('next').textContent = t(final ? 'start' : 'next');
  enter('summary');
  summary.showModal();
  audio.finish();
}

$('next').onclick = () => {
  summary.close();
  $('game').focus();
  startEnd(state.end.number % ENDS + 1);
};
summary.oncancel = event => event.preventDefault();
$('back').onclick = () => {
  summary.close();
  phase = null;
  showMenu();
};

function switchPress() {
  if (!menu.hidden || !state.ready || settings.open || summary.open || action.disabled) return;
  const locked = state.aim.stage;
  press(state.aim);
  if (state.aim.stage === 'launch') return launch();
  elapsed = 0;
  previousTime = undefined;
  resetDwell();
  audio.lock(locked);
  updateStatus();
  render();
}

function animate(dt) {
  elapsed += dt;
  switch (phase) {
    case 'ready':
      if (isScanning(state.aim)) {
        sweep(state.aim, elapsed, config.sweep);
        if (!meter.hidden) updateMeter(state.aim);
        needsPaint = true;
      }
      break;
    case 'cpu':
      if (elapsed >= 1.35) launch();
      break;
    case 'reach':
      state.reach = Math.min(1, elapsed / 0.34);
      if (state.reach === 1) descend();
      break;
    case 'ramp':
      state.launch = Math.min(1, (elapsed / rampSeconds) ** 2);
      if (state.launch === 1) {
        shot = release(state.end, state.aim);
        audio.land(Math.hypot(shot.vx, shot.vz));
        accumulator = 0;
        enter('rolling');
      }
      break;
    case 'rolling': {
      accumulator += dt;
      if (!config.reduced) state.follow = Math.min(1, elapsed / 0.85);
      while (accumulator >= STEP) {
        const { impact, moving } = step(state.end);
        accumulator -= STEP;
        if (impact > 0.25) audio.impact(impact);
        if (!moving) {
          audio.settle();
          pendingTeam = nextTeam(state.end);
          enter('settled');
          break;
        }
      }
      if (phase === 'rolling') {
        let fastest = 0;
        for (const b of state.end.balls) fastest = Math.max(fastest, Math.hypot(b.vx, b.vz));
        audio.roll(fastest);
      }
      break;
    }
    case 'settled':
      if (elapsed > 1.35) {
        if (!pendingTeam) finishEnd();
        else enter('return');
      }
      break;
    case 'return':
      state.follow = Math.max(0, state.follow - dt / 0.48);
      if (!state.follow) {
        state.end.turn = pendingTeam;
        startTurn();
      }
      break;
  }
}

// Keep time through pauses between shots without redrawing an unchanged court.
function render() {
  needsPaint = true;
  if (!frame && view && !document.hidden) frame = requestAnimationFrame(tick);
}

function tick(now) {
  const dt = previousTime ? Math.min(0.2, (now - previousTime) / 1000) : 0;
  previousTime = now;
  if (menu.hidden && !summary.open) {
    if (['reach', 'ramp', 'rolling', 'return'].includes(phase)) needsPaint = true;
    animate(dt);
  }
  if (needsPaint) {
    if (menu.hidden) view.draw(state);
    else view.drawMenu();
  }
  needsPaint = false;
  frame = null;
  if (menu.hidden && !summary.open && !document.hidden && (!state.ready || isScanning(state.aim))) {
    frame = requestAnimationFrame(tick);
  } else previousTime = undefined;
}

function setMenu(open) {
  if (open) audio.pause();
  resetDwell();
  previousTime = undefined;
  dragging = false;
  menu.hidden = !open;
  $('hud').hidden = open;
  $('status').classList.toggle('full', config.mode === 'full');
  $('game').classList.toggle('menu-open', open);
  $('game').focus();
  view.resize();
  render();
}

function showMenu() {
  selectedMode = config.mode;
  selectedOpponent = config.opponent;
  updateMenu();
  $('resume').hidden = !phase;
  setMenu(true);
}

function resume() {
  if (!phase) return;
  setMenu(false);
  scoreboard();
  updateStatus();
}

for (const button of modes) {
  button.onclick = () => {
    selectedMode = button.dataset.mode;
    updateMenu();
  };
}
for (const button of opponents) {
  button.onclick = () => {
    selectedOpponent = button.dataset.opponent;
    updateMenu();
  };
}
start.onclick = () => {
  config.mode = selectedMode;
  config.opponent = selectedOpponent;
  setMenu(false);
  startEnd(1);
};
$('home').onclick = showMenu;
$('resume').onclick = resume;
action.onclick = switchPress;

function aim(point, lock = true) {
  if (!menu.hidden || !state.ready || config.mode !== 'assisted') return;
  const stage = state.aim.stage;
  if (!place(state.aim, point, lock)) return;
  if (state.aim.stage !== stage) {
    audio.lock('aim');
    updateStatus();
  }
  render();
}
canvas.onpointerdown = event => {
  if (!menu.hidden || event.button !== 0 || !state.ready || config.mode !== 'assisted') return;
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  aim(view.aimPoint(event.clientX, event.clientY, state.top));
};
canvas.onlostpointercapture = () => dragging = false;
canvas.onpointermove = event => {
  if (!menu.hidden || !state.ready || config.mode !== 'assisted') return;
  if (!dragging && (event.pointerType === 'touch' || state.aim.stage === 'throw')) return;
  aim(view.aimPoint(event.clientX, event.clientY, state.top), dragging);
};

document.addEventListener('keydown', event => {
  if (!view || settings.open) return;
  const key = event.key === ' ' || event.code === 'Space' ? 'Space' : event.key;
  const activation = key === 'Space' || key === 'Enter';
  if (activation && event.repeat) return event.preventDefault();
  if (summary.open) return;
  if (event.key === 'Escape') {
    if (menu.hidden) showMenu();
    else resume();
    return;
  }
  if (event.target === speed && !activation) return;
  if (!menu.hidden && event.key.startsWith('Arrow')) {
    event.preventDefault();
    const group = opponents.includes(event.target) ? opponents : modes;
    const current = group.indexOf(document.activeElement);
    const delta = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1;
    const button = group[current < 0 ? 0 : (current + delta + group.length) % group.length];
    button.focus();
    button.click();
    return;
  }
  if (!activation) return;
  // Tab can focus a choice before it is selected. Let the first press select it.
  const focused = event.target.closest('button');
  if (focused && focused !== action &&
      !focused.matches('[data-mode][aria-pressed="true"], [data-opponent][aria-pressed="true"]')) return;
  event.preventDefault();
  if (!menu.hidden) {
    if (phase && selectedMode === config.mode && selectedOpponent === config.opponent) resume();
    else start.click();
  } else if (turnShortcut(config.opponent, state.end.turn).split(' ').includes(key)) {
    switchPress();
  }
});

$('view').onclick = () => {
  state.top = !state.top;
  $('hud').classList.toggle('overhead', state.top);
  label($('view'), t(state.top ? 'ramp' : 'top'));
  render();
};
$('sound').onclick = () => {
  sound = !sound;
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').querySelector('use').setAttribute('href', sound ? '#audio' : '#mute');
  audio.setEnabled(sound);
};
$('sound').setAttribute('aria-pressed', 'true');
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { $('fullscreen').hidden = true; }
};

$('language-toggle').onclick = () => {
  const languages = ['fr', 'en', 'ja'];
  config.language = languages[(languages.indexOf(config.language) + 1) % languages.length];
  translateUI();
};
$('options').onclick = () => {
  resetDwell();
  for (const id of ['language', 'dwell']) $(id).value = config[id];
  $('reduce').checked = config.reduced;
  settings.showModal();
};
$('close-settings').onclick = () => settings.close();
$('setup').onsubmit = event => {
  event.preventDefault();
  config.language = $('language').value;
  config.dwell = +$('dwell').value;
  config.reduced = $('reduce').checked;
  translateUI();
  settings.close();
};

// A tracker emulating a mouse can select either a stable court point or
// one of the large buttons. Re-arm only after leaving the selected target.
const cursor = document.createElement('div');
cursor.id = 'gaze-progress';
cursor.hidden = true;
$('game').append(cursor);
let dwelling, lastSelection;
function resetDwell() {
  if (!dwelling) return;
  cancelAnimationFrame(dwelling.frame);
  dwelling.element.classList.remove('dwell');
  cursor.hidden = true;
  dwelling = null;
}
document.addEventListener('pointermove', event => {
  if (!view || !config.dwell || event.pointerType === 'touch' || dragging || settings.open) return;
  const element = event.target.closest('button,canvas');
  if (lastSelection && element === lastSelection) return;
  lastSelection = null;
  const { clientX: x, clientY: y } = event;
  if (dwelling && element === dwelling.element &&
      (element !== canvas || Math.hypot(x - dwelling.x, y - dwelling.y) < 30)) return;
  resetDwell();
  if (!element || element.disabled) return;
  if (element === canvas && (!menu.hidden || !state.ready || config.mode !== 'assisted')) return;
  if (element !== canvas && !element.matches('[data-mode], [data-opponent], #control-panel-start-button, #launch, #next, #view, #resume')) return;
  const point = element === canvas && view.aimPoint(x, y, state.top);
  if (element === canvas && !point) return;
  const indicator = point ? cursor : element;
  if (point) {
    cursor.style.left = x + 'px';
    cursor.style.top = y + 'px';
    cursor.hidden = false;
  } else element.classList.add('dwell');
  dwelling = { element, x, y };
  const start = performance.now();
  function advance(now) {
    const progress = (now - start) / (config.dwell * 1000);
    indicator.style.setProperty('--progress', Math.max(0, progress * 100) + '%');
    if (progress < 1) dwelling.frame = requestAnimationFrame(advance);
    else {
      cursor.hidden = true;
      element.classList.remove('dwell');
      if (point) aim(point);
      else {
        lastSelection = element;
        element.click();
      }
    }
  }
  dwelling.frame = requestAnimationFrame(advance);
});
document.addEventListener('pointerdown', resetDwell);
document.addEventListener('click', event => {
  // Return a hardware switch to the game after pointer use of a toolbar button.
  if (event.detail && !settings.open && !summary.open && event.target.closest('button')) $('game').focus();
});
document.addEventListener('pointercancel', resetDwell);
document.documentElement.addEventListener('pointerleave', resetDwell);
window.addEventListener('blur', resetDwell);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.pause();
  resetDwell();
  previousTime = undefined;
  render();
});

translateUI();
try {
  const { createView } = await import('./scene.js');
  view = createView(canvas, $('marker'));
  window.addEventListener('resize', () => {
    resetDwell();
    view.resize();
    render();
  });
  start.disabled = false;
  showMenu();
} catch (error) {
  console.error(error);
  $('game').hidden = true;
  $('error').textContent = t('noWebGL');
  $('error').hidden = false;
}
