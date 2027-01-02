import {
  ENDS, BALLS, COMPETITION_ENDS, COMPETITION_BALLS, STEP, distance, releaseSpeed,
  newEnd, release, step, measure, nextTeam, scoreEnd, scoringBalls
} from './match.js';
import { chooseAim } from './opponent.js';
import { isScanning, legSeconds, newShot, press, place, sweep, sweepSeconds, turnShortcut, usesPointer } from './controls.js';
import { createAudio } from './audio.js';
import { translate } from './copy.js';

const $ = id => document.getElementById(id);
const options = {
  opponent: 'cpu', level: 'intermediate', format: 'quick', mode: 'full'
};
const choices = Object.keys(options).map(key => [key, Array.from(document.querySelectorAll('[data-' + key + ']'))]);
const start = $('control-panel-start-button');
const menu = $('menu');
const action = $('launch');
const powers = Array.from($('powers').children);
const steps = Array.from(action.querySelectorAll('[data-step]'));
const speed = $('speed');
const meter = $('meter');
const settings = $('settings');
const summary = $('summary');
const canvas = $('court');
const config = {
  ...options, language: 'fr', dwell: 0, sweep: 5,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
};
try {
  const preference = localStorage.getItem('bocciaSpeed');
  if (preference !== null) speed.value = preference;
  const saved = localStorage.getItem('siteLanguage');
  if (['fr', 'en', 'ja'].includes(saved)) config.language = saved;
} catch { /* Private browsing can disable storage. */ }
const t = key => translate(config.language, key);

function updateMenu() {
  for (const [key, buttons] of choices) {
    for (const button of buttons) button.setAttribute('aria-pressed', button.dataset[key] === options[key]);
  }
  $('levels').hidden = options.opponent !== 'cpu';
  $('mode-description').textContent = t(options.mode + 'Help');
  $('mode-description').classList.toggle('assistive', !usesPointer(options.mode));
  $('speed-control').hidden = options.mode === 'assisted';
  updateSpeed();
}

const state = {
  top: false, follow: 0, launch: 0, ready: false, aim: null, end: newEnd(1), review: null
};
let view;
const recentJacks = [];
let scores = { red: 0, blue: 0 };
let phase, elapsed, shot, accumulator, pendingTeam, tieStarter, nextEnd;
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
  const seconds = legSeconds(options.mode, duration);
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
  const ends = end.competitive ? COMPETITION_ENDS : ENDS;
  const count = end.competitive ? COMPETITION_BALLS : BALLS;
  const round = $('round');
  round.textContent = end.tiebreak ? '+' + (end.number - ends) : end.number + '/' + ends;
  round.classList.toggle('jack', end.throwingJack);
  round.setAttribute('aria-label', t(end.tiebreak ? 'tiebreak' : 'end') + ' ' + round.textContent +
    (end.throwingJack ? '. ' + t('jack') : ''));
  $('blue-icon').setAttribute('href', config.opponent === 'cpu' ? '#bot' : '#person');
  for (const team of ['red', 'blue']) {
    const score = $(team + '-score');
    const added = phase === 'review' && !end.tiebreak ? state.review[team] : 0;
    score.textContent = scores[team] + added;
    score.parentElement.classList.toggle('active', !state.review && end.turn === team);
    score.parentElement.setAttribute('aria-label', player(team) + ' ' + score.textContent);
    const balls = $(team + '-left');
    balls.replaceChildren();
    balls.setAttribute('role', 'img');
    balls.setAttribute('aria-label', t('remaining') + ' ' + end.left[team]);
    for (let i = 0; i < count; i++) {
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

function showPower() {
  const { choice } = state.aim;
  powers.forEach((button, i) => button.setAttribute('aria-pressed', choice === i));
  $('announcement').textContent = player(state.end.turn) + '. ' + t('power') + '. ' + powers[choice].getAttribute('aria-label');
}

function updateStatus() {
  const { end, aim, ready } = state;
  const stage = aim.stage === 'aim' && config.mode === 'single' ? 'throw' : aim.stage;
  const feedback = $('feedback');
  const settled = phase === 'settled' || phase === 'return';
  const picking = ready && aim.mode === 'tactical' && stage === 'power';
  $('powers').hidden = !picking;
  $('retry').hidden = !(ready && aim.mode === 'tactical' && stage === 'throw');
  if (!$('retry').hidden) {
    $('retry').dataset.choice = aim.choice;
    label($('retry'), powers[aim.choice].getAttribute('aria-label') + '. ' + t('retry'));
  }
  $('counting').hidden = phase !== 'review';
  $('status').classList.toggle('review', !!state.review);
  $('view').disabled = !!state.review;
  meter.hidden = !ready || config.mode !== 'full' || !isScanning(aim);
  if (!meter.hidden) {
    meter.dataset.stage = stage;
    updateMeter(aim);
  }
  action.hidden = !ready || picking;
  action.disabled = !ready || stage === 'place';
  feedback.hidden = !settled;
  let message = t(phase === 'cpu' ? 'thinking' : 'rolling');
  if (ready) {
    showAction(stage, end.turn);
    message = player(end.turn) + '. ' + (end.throwingJack ? t('jack') + '. ' : '') + t(stage);
    if (stage !== 'place') message += '. ' + t(turnShortcut(config.opponent, end.turn) === 'Enter' ? 'enter' : 'space');
    const { nearest } = measure(end);
    const distances = ['red', 'blue'].filter(team => Number.isFinite(nearest[team]))
      .map(team => player(team) + ' ' + Math.round(nearest[team] * 100) + ' cm');
    if (distances.length) message += '. ' + t('distance') + ' ' + distances.join(', ');
  } else if (settled) {
    const onCourt = end.balls.includes(shot);
    const white = shot.team === 'white';
    message = !onCourt ? t('out') : white ? t('valid') : Math.round(distance(shot, end.jack) * 100) + ' cm';
    feedback.classList.toggle('out', !onCourt);
    feedback.querySelector('span').textContent = onCourt ? (white ? '✓' : message) : '';
  }
  if (phase === 'review') showCount();
  else if (picking) showPower();
  else $('announcement').textContent = message;
  canvas.classList.toggle('selecting', ready && usesPointer(config.mode));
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
  state.follow = 0;
  state.aim = isCpu() ? chooseAim(state.end, config.level) : newShot(config.mode, state.end.jack);
  enter(isCpu() ? 'cpu' : 'ready');
}

function startEnd(number) {
  if (number === 1) scores = { red: 0, blue: 0 };
  if (number === COMPETITION_ENDS + 1) tieStarter = Math.random() < 0.5 ? 'red' : 'blue';
  state.review = null;
  state.end = newEnd(number, config.format === 'competitive', tieStarter, recentJacks);
  if (!state.end.competitive) {
    // Keep opening positions across replays, even if a hit moves the jack.
    const { x, z } = state.end.jack;
    recentJacks.unshift({ x, z });
    recentJacks.length = Math.min(recentJacks.length, ENDS);
  }
  startTurn();
  view.resize();
}

function launch() {
  // A quadratic descent exits at twice the mean speed. Limit the wait on very short throws.
  rampSeconds = Math.min(1.05, 2 * view.rampLength / releaseSpeed(state.aim));
  audio.release(rampSeconds);
  enter('ramp');
}

function showCount() {
  const { red, blue } = state.review;
  $('count-red').textContent = red;
  $('count-blue').textContent = blue;
  $('announcement').textContent = t('counting') + '. ' + player('red') + ' ' + red + '. ' + player('blue') + ' ' + blue;
}

function beginCount() {
  state.review = { balls: scoringBalls(state.end), count: 0, progress: config.reduced ? 1 : 0, red: 0, blue: 0 };
  enter('review');
}

function advanceCount() {
  const review = state.review;
  const zoom = config.reduced ? 0 : 0.65;
  if (review.progress < 1) {
    review.progress = zoom ? Math.min(1, elapsed / zoom) : 1;
    needsPaint = true;
  }
  const countAt = zoom + 0.3 + review.count * 0.68;
  if (review.count < review.balls.length && elapsed >= countAt) {
    const ball = review.balls[review.count++];
    review[ball.team]++;
    needsPaint = true;
    audio.lock('aim');
    showCount();
    scoreboard();
  } else if (elapsed >= countAt + 1.5) {
    finishEnd();
  }
}

function finishEnd() {
  if (phase !== 'review') return;
  const { scores: total, result, final, winner } = scoreEnd(state.end, scores);
  scores = total;
  nextEnd = final ? 1 : state.end.number + 1;
  const tiebreak = nextEnd > COMPETITION_ENDS;
  const leader = final ? winner : result.red === result.blue ? null : result.red > result.blue ? 'red' : 'blue';
  const cpu = config.opponent === 'cpu';
  const titles = cpu ? { red: 'win', blue: 'lose' } : { red: 'redWins', blue: 'blueWins' };
  $('winner').textContent = t(tiebreak || !leader ? 'draw' : titles[leader]);
  const shown = final || tiebreak ? scores : result;
  $('end-score').textContent = player('red') + ' ' + shown.red + ' – ' + shown.blue + ' ' + player('blue');
  $('tiebreak-score').hidden = !state.end.tiebreak;
  $('tiebreak-score').textContent = t('tiebreak') + ' · ' + result.red + ' – ' + result.blue;
  $('next').textContent = t(final ? 'start' : tiebreak ? 'tiebreak' : 'next');
  enter('summary');
  summary.showModal();
  audio.finish();
}

$('next').onclick = () => {
  summary.close();
  $('game').focus();
  startEnd(nextEnd);
};
$('skip-count').onclick = finishEnd;
summary.oncancel = event => event.preventDefault();
$('back').onclick = () => {
  summary.close();
  phase = null;
  showMenu();
};

function switchPress(choice) {
  if (!menu.hidden || settings.open || summary.open) return;
  if (phase === 'review') return finishEnd();
  if (!state.ready || action.disabled) return;
  const locked = state.aim.stage;
  press(state.aim, choice);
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
        const previous = state.aim.choice;
        sweep(state.aim, elapsed, config.sweep);
        if (state.aim.mode === 'tactical') {
          if (state.aim.choice === previous) break;
          showPower();
        }
        if (!meter.hidden) updateMeter(state.aim);
        needsPaint = true;
      }
      break;
    case 'cpu':
      if (elapsed >= 1.35) launch();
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
        if (!pendingTeam) beginCount();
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
    case 'review':
      advanceCount();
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
    if (['ramp', 'rolling', 'return'].includes(phase)) needsPaint = true;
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
  // Keep draft menu choices separate from the paused match.
  for (const [key] of choices) options[key] = config[key];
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

for (const [key, buttons] of choices) {
  for (const button of buttons) {
    button.onclick = () => {
      options[key] = button.dataset[key];
      updateMenu();
    };
  }
}
start.onclick = () => {
  Object.assign(config, options);
  setMenu(false);
  startEnd(1);
};
$('home').onclick = showMenu;
$('resume').onclick = resume;
action.onclick = () => switchPress();
powers.forEach((button, i) => button.onclick = () => switchPress(i));
$('retry').onclick = () => {
  state.aim.stage = 'power';
  sweep(state.aim, 0, config.sweep);
  enter('ready');
};

function aim(point, lock = true) {
  if (!menu.hidden || !state.ready || !usesPointer(config.mode)) return;
  const stage = state.aim.stage;
  if (!place(state.aim, point, lock)) return;
  if (lock) {
    elapsed = 0;
    previousTime = undefined;
    if (state.aim.stage !== stage) audio.lock('aim');
    updateStatus();
  }
  render();
}
canvas.onpointerdown = event => {
  if (!menu.hidden || event.button !== 0 || !state.ready || !usesPointer(config.mode)) return;
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  aim(view.aimPoint(event.clientX, event.clientY, state.top));
};
canvas.onlostpointercapture = () => dragging = false;
canvas.onpointermove = event => {
  if (!menu.hidden || !state.ready || !usesPointer(config.mode)) return;
  if (!dragging && (event.pointerType === 'touch' || state.aim.stage !== 'place')) return;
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
    const group = choices.find(([, buttons]) => buttons.includes(event.target))?.[1] ??
      Array.from($('modes').children);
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
  // Keyboard activation of a focused power or retry button is still a player input.
  const activeKey = turnShortcut(config.opponent, state.end.turn).split(' ').includes(key);
  if (menu.hidden && !activeKey && focused?.matches('#powers button, #retry')) return event.preventDefault();
  if (focused && focused !== action && !focused.matches('.mode-options [aria-pressed="true"]')) return;
  event.preventDefault();
  if (!menu.hidden) {
    if (phase && choices.every(([key]) => options[key] === config[key])) resume();
    else start.click();
  } else if (phase === 'review' || activeKey) {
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
  if (element === canvas && (!menu.hidden || !state.ready || !usesPointer(config.mode))) return;
  if (element !== canvas && !element.matches('.mode-options button, #powers button, #retry, #skip-count, #control-panel-start-button, #launch, #next, #view, #resume')) return;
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
