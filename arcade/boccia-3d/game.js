import {
  ENDS, BALLS, MAX_ANGLE, MIN_POWER, STEP, aimAt, clamp, distance,
  newEnd, release, step, measure, nextTeam, computerAim
} from './match.js';
import { translate } from './copy.js';

const $ = id => document.getElementById(id);
const controls = $('controls').querySelectorAll('button, input');
const settings = $('settings');
const summary = $('summary');
const canvas = $('court');
const config = {
  language: 'fr', opponent: 'cpu', input: 'touch', dwell: 1.2, sweep: 5,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
};
try {
  const saved = localStorage.getItem('siteLanguage');
  if (['fr', 'en', 'ja'].includes(saved)) config.language = saved;
} catch { /* Private browsing can disable storage. */ }
const t = key => translate(config.language, key);
const state = {
  top: false, follow: 0, launch: 0, ready: true, aim: { angle: 0, power: 52 }, end: newEnd(1)
};
let view;
let scores = { red: 0, blue: 0 };
let phase, elapsed, shot, scan, sweepTime, accumulator, pendingTeam;
let previousTime, frame, needsPaint;
let sound = true, audio;
let dragging = false;
const isCpu = () => config.opponent === 'cpu' && state.end.turn === 'blue';
const player = team => t(config.opponent === 'cpu' ? (team === 'red' ? 'you' : 'cpu') : team);

function unlockAudio() {
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
}
function tone(frequency, duration, volume = 0.08, drop = 0.85) {
  if (!sound || audio?.state !== 'running') return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  osc.frequency.setValueAtTime(frequency, now);
  osc.frequency.exponentialRampToValueAtTime(frequency * drop, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration);
}
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('keydown', unlockAudio);

function label(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

function translateUI() {
  document.documentElement.lang = config.language;
  document.querySelectorAll('[data-text]').forEach(el => el.textContent = t(el.dataset.text));
  document.querySelectorAll('[data-label]').forEach(el => label(el, t(el.dataset.label)));
  $('access').querySelector('use').setAttribute('href', '#' + config.input);
  $('access').querySelector('span').textContent = t(config.input);
  $('view').querySelector('span').textContent = t(state.top ? 'ramp' : 'top');
  label($('view'), t(state.top ? 'ramp' : 'top'));
}

function scoreboard() {
  const end = state.end;
  $('round').textContent = end.number + ' / ' + ENDS;
  $('blue-icon').setAttribute('href', config.opponent === 'cpu' ? '#bot' : '#person');
  for (const team of ['red', 'blue']) {
    $(team + '-name').textContent = player(team);
    $(team + '-score').textContent = scores[team];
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

function refreshAim() {
  const { angle, power } = state.aim;
  $('angle').value = angle;
  $('power').value = power;
  $('direction').textContent = Number(angle.toFixed(1)) + '°';
  $('strength').textContent = Math.round(power) + '%';
  $('power').style.setProperty('--fill', (power - MIN_POWER) / (100 - MIN_POWER) * 100 + '%');
}

function updateStatus() {
  const { end } = state;
  let message = t('rolling');
  if (phase === 'ready') {
    message = t(config.opponent === 'cpu' ? 'turn' : end.turn + 'Turn');
    if (scan) message = t(scan === 'angle' ? 'chooseAim' : 'choosePower');
    else if (end.left.red + end.left.blue === 2 * BALLS) message += ' · ' + t('hint');
  } else if (phase === 'cpu') message = t('thinking');
  else if (phase === 'settled' || phase === 'return') {
    message = end.balls.includes(shot)
      ? player(end.turn) + ' · ' + Math.round(distance(shot, end.jack) * 100) + ' cm'
      : t('out');
  }
  if (phase === 'ready' && !scan) {
    const { nearest } = measure(end);
    const distances = ['red', 'blue'].filter(team => Number.isFinite(nearest[team]))
      .map(team => player(team) + ' ' + Math.round(nearest[team] * 100) + ' cm');
    $('announcement').textContent = distances.length ? t('distance') + ' ' + distances.join(', ') : '';
  }
  $('status').classList.toggle('blue', end.turn === 'blue');
  $('status').querySelector('span').textContent = message;
  const action = scan === 'angle' ? 'lock' : !scan && config.input === 'switch' ? 'scan' : 'throw';
  $('launch').querySelector('span').textContent = t(action);
  for (const el of controls) el.disabled = !state.ready || (scan && el !== $('launch'));
  for (const part of ['angle', 'power']) $(part + '-control').classList.toggle('scanning', scan === part);
}

function enter(next) {
  phase = next;
  state.ready = next === 'ready';
  elapsed = 0;
  dragging = false;
  resetDwell();
  updateStatus();
  scoreboard();
  refreshAim();
  render();
}

function startTurn() {
  state.launch = 0;
  state.follow = 0;
  scan = null;
  state.aim = isCpu() ? computerAim(state.end) : { angle: 0, power: 52 };
  enter(isCpu() ? 'cpu' : 'ready');
}

function startEnd(number) {
  if (number === 1) scores = { red: 0, blue: 0 };
  state.end = newEnd(number);
  startTurn();
}

function launch() {
  scan = null;
  tone(190, 0.21, 0.08, 0.38);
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
  $('result').textContent = final
    ? t('end') + ' ' + ENDS + ' · ' + result.red + ' – ' + result.blue
    : t('scores') + ' · ' + scores.red + ' – ' + scores.blue;
  $('next').textContent = t(final ? 'start' : 'next');
  enter('summary');
  summary.showModal();
  tone(440, 0.45);
  tone(659, 0.45, 0.04);
}

$('next').onclick = () => {
  summary.close();
  $('game').focus();
  startEnd(state.end.number % ENDS + 1);
};
summary.oncancel = event => event.preventDefault();

function switchPress() {
  if (!state.ready) return;
  if (scan === 'power') return launch();
  scan = scan ? 'power' : 'angle';
  sweepTime = 0;
  resetDwell();
  tone(scan === 'power' ? 520 : 360, 0.13);
  updateStatus();
  render();
}

function animate(dt) {
  elapsed += dt;
  switch (phase) {
    case 'ready': {
      if (!scan) return;
      sweepTime += dt / config.sweep;
      const triangle = 1 - Math.abs(1 - (sweepTime + (scan === 'angle' ? 0.5 : 0)) % 2);
      state.aim[scan] = scan === 'angle'
        ? MAX_ANGLE * (2 * triangle - 1)
        : MIN_POWER + (100 - MIN_POWER) * triangle;
      refreshAim();
      break;
    }
    case 'cpu':
      if (elapsed >= 1.35) launch();
      break;
    case 'ramp':
      state.launch = Math.min(1, (elapsed / 0.38) ** 2);
      if (state.launch === 1) {
        shot = release(state.end, state.aim);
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
        if (impact > 0.4) tone(245, 0.14, Math.min(0.17, impact * 0.04), 0.36);
        if (!moving) {
          pendingTeam = nextTeam(state.end);
          enter('settled');
          break;
        }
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
  if (!settings.open && !summary.open) {
    if (scan || ['ramp', 'rolling', 'return'].includes(phase)) needsPaint = true;
    animate(dt);
  }
  if (needsPaint) view.draw(state);
  needsPaint = false;
  frame = null;
  if (!settings.open && !summary.open && !document.hidden && (!state.ready || scan)) {
    frame = requestAnimationFrame(tick);
  } else previousTime = undefined;
}

function adjust(id, amount) {
  if (!state.ready || scan) return;
  const range = $(id);
  state.aim[id] = clamp(state.aim[id] + amount, +range.min, +range.max);
  refreshAim();
  render();
}
for (const id of ['angle', 'power']) {
  $(id).oninput = () => {
    state.aim[id] = +$(id).value;
    refreshAim();
    render();
  };
  $(id + '-control').querySelectorAll('button').forEach(button => {
    button.onclick = () => adjust(id, +button.dataset.step);
  });
}
$('launch').onclick = () => {
  if (!view || !state.ready) return;
  if (scan || config.input === 'switch') switchPress();
  else launch();
};
function aim(point) {
  if (!point || !state.ready || scan) return;
  state.aim = aimAt(point.x, point.z);
  refreshAim();
  render();
}
canvas.onpointerdown = event => {
  if (event.button !== 0 || !state.ready || scan || !view) return;
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  aim(view.aimPoint(event.clientX, event.clientY));
};
canvas.onlostpointercapture = () => dragging = false;
canvas.onpointermove = event => {
  if (dragging) aim(view.aimPoint(event.clientX, event.clientY));
};

document.addEventListener('keydown', event => {
  if (!view || settings.open) return;
  const activation = event.key === ' ' || event.key === 'Enter' || event.code === 'Space';
  if (summary.open) {
    if (activation && event.repeat) event.preventDefault();
    return;
  }
  if (event.key === 'Escape' && scan) {
    scan = null;
    updateStatus();
    return;
  }
  if (activation) {
    if (event.repeat) return event.preventDefault();
    // Honour keyboard navigation to toolbar buttons. Switches can always
    // activate the game after a mouse or touch interaction.
    if (event.target.matches('button:focus-visible')) return;
    event.preventDefault();
    switchPress();
  } else if (event.key.startsWith('Arrow') && event.target.type !== 'range') {
    event.preventDefault();
    if (event.key === 'ArrowLeft') adjust('angle', -0.5);
    if (event.key === 'ArrowRight') adjust('angle', 0.5);
    if (event.key === 'ArrowDown') adjust('power', -1);
    if (event.key === 'ArrowUp') adjust('power', 1);
  }
});

$('view').onclick = () => {
  state.top = !state.top;
  translateUI();
  render();
};
$('sound').onclick = () => {
  sound = !sound;
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').querySelector('use').setAttribute('href', sound ? '#audio' : '#mute');
  if (sound) { unlockAudio(); tone(440, 0.2); }
};
$('sound').setAttribute('aria-pressed', 'true');
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { $('fullscreen').hidden = true; }
};

function showTiming() {
  const input = $('input').value;
  $('timing').hidden = input === 'touch';
  $('instructions').textContent = t(input === 'touch' ? 'manualHelp' : input + 'Help');
  if (input === 'touch') return;
  const type = input === 'switch' ? 'sweep' : 'dwell';
  $('timing').querySelector('span').textContent = t(type);
  const choices = type === 'sweep' ? [3, 5, 8, 12, 18] : [0.5, 0.8, 1.2, 1.5, 2, 3, 5];
  $('speed').replaceChildren(...choices.map(s => new Option(s + ' s', s)));
  $('speed').value = config[type];
}

function showSettings() {
  resetDwell();
  for (const id of ['opponent', 'input', 'language']) $(id).value = config[id];
  $('reduce').checked = config.reduced;
  $('apply').textContent = t('apply');
  showTiming();
  settings.showModal();
}

function applySettings(restart) {
  const newMode = $('opponent').value !== config.opponent;
  scan = null;
  for (const id of ['opponent', 'input', 'language']) config[id] = $(id).value;
  if (config.input !== 'touch') config[config.input === 'switch' ? 'sweep' : 'dwell'] = +$('speed').value;
  config.reduced = $('reduce').checked;
  translateUI();
  settings.close();
  if (newMode || restart) startEnd(1);
  else { scoreboard(); updateStatus(); }
}
$('access').onclick = $('options').onclick = showSettings;
$('close-settings').onclick = () => settings.close();
$('input').onchange = showTiming;
$('opponent').onchange = () => {
  $('apply').textContent = t($('opponent').value === config.opponent ? 'apply' : 'start');
};
$('setup').onsubmit = event => { event.preventDefault(); applySettings(false); };
$('restart').onclick = () => applySettings(true);
settings.onclose = () => {
  $('game').focus();
  previousTime = undefined;
  render();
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
  if (!view || config.input !== 'gaze' || event.pointerType === 'touch' || dragging || settings.open) return;
  const element = event.target.closest('button,canvas');
  if (lastSelection && element === lastSelection) return;
  lastSelection = null;
  const { clientX: x, clientY: y } = event;
  if (dwelling && element === dwelling.element &&
      (element !== canvas || Math.hypot(x - dwelling.x, y - dwelling.y) < 30)) return;
  resetDwell();
  if (!element || element.disabled || element === $('fullscreen') || element === $('options') ||
      element === $('access') || (element === canvas && (!state.ready || scan))) return;
  const point = element === canvas && view.aimPoint(x, y);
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
  startTurn();
} catch (error) {
  console.error(error);
  $('game').hidden = true;
  $('error').textContent = t('noWebGL');
  $('error').hidden = false;
}
