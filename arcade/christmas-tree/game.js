import { createGameAudio } from './audio.js';
import { createTreeScene, decorationCount, finaleDuration } from './scene.js';
import { winterScenes } from './scenery.js';
import { createSceneryAnimation } from './sky.js';

const copy = {
  en: {
    time: value => `${value} s`,
    lit: (step, individual) => `${individual ? 'Decoration' : 'Section'} ${step} lit up.`,
    freeInstructions: 'Decorate the tree at your own pace. Each press reveals one decoration.',
    challengeInstructions: 'Light up the tree as quickly as you can.',
    complete: 'Tree complete',
    finished: 'Time is up',
    summary: presses => `${presses} ${presses === 1 ? 'press' : 'presses'}`
  },
  fr: {
    time: value => `${value} s`,
    lit: (step, individual) => individual ? `Décoration ${step} allumée.` : `Section ${step} du sapin allumée.`,
    freeInstructions: 'Décore le sapin à ton rythme. Chaque pression fait apparaître une décoration.',
    challengeInstructions: 'Allume le sapin le plus rapidement possible.',
    complete: 'Sapin décoré',
    finished: 'Temps écoulé',
    summary: presses => `${presses} ${presses === 1 ? 'pression' : 'pressions'}`
  },
  ja: {
    time: value => `${value}秒`,
    lit: step => `${step} 番目の飾りが光ったよ。`,
    freeInstructions: '自分のペースでツリーを飾ろう。押すたびに飾りが一つずつ出てくるよ。',
    challengeInstructions: 'できるだけ早くツリーを光らせよう。',
    complete: 'ツリーのかざりつけ完了',
    finished: '時間切れ',
    summary: presses => `押した回数 ${presses}`
  }
};

const playModes = {
  free: { sections: decorationCount, fadeSeconds: 30, seconds: 0 },
  easy: { sections: 5, fadeSeconds: Infinity, seconds: 0 },
  medium: { sections: 10, fadeSeconds: 12, seconds: 0 },
  hard: { sections: 20, fadeSeconds: 12, seconds: 30 }
};
const sceneryInterval = 60_000;
const bestStorageKey = 'adaptatech-christmas-tree-best:20-press-challenge';
const menu = document.getElementById('control-panel');
const form = document.getElementById('game-menu');
const startButton = document.getElementById('control-panel-start-button');
const intro = document.getElementById('control-panel-instructions');
const challengeSettings = document.getElementById('challenge-settings');
const modeDescription = document.getElementById('mode-description');
const game = document.getElementById('game-screen');
const sceneButton = document.getElementById('scene-activate');
const decorationStatus = document.getElementById('decoration-status');
const challengeHud = document.getElementById('challenge-hud');
const remainingTime = document.getElementById('remaining-time');
const countdownDial = document.getElementById('countdown-dial');
const bestTime = document.getElementById('best-time');
const results = document.getElementById('round-results');
const resultsTitle = document.getElementById('results-title');
const resultsSummary = document.getElementById('results-summary');
const replayButton = document.getElementById('replay-button');

const menuScene = createTreeScene(document.getElementById('menu-scene'), { fullyLit: true });
const tree = createTreeScene(document.getElementById('play-scene'), { skyClearance: .16 });
const sceneryAnimation = createSceneryAnimation(document.getElementById('sky-animation'));
const audio = createGameAudio(document.getElementById('tree-music'));

let screen = 'menu';
let attempt;
let clockId;
let phaseTimeoutId;
let sceneryIntervalId;
let sessionBestTime = Infinity;
let gameWasFullscreen = false;
let sceneryQueue = shuffleScenery();
menuScene.setScenery(sceneryQueue[0]);

function shuffleScenery(previous) {
  const queue = [...winterScenes];
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  if (queue.length > 1 && queue[0] === previous) {
    const j = 1 + Math.floor(Math.random() * (queue.length - 1));
    [queue[0], queue[j]] = [queue[j], queue[0]];
  }
  return queue;
}

function changeScenery(fadeStartedAt = null) {
  const scenery = sceneryQueue.shift();
  if (!sceneryQueue.length) sceneryQueue = shuffleScenery(scenery);
  tree.setScenery(scenery, fadeStartedAt);
  sceneryAnimation.start(scenery.ambient, fadeStartedAt);
}

function language() {
  const lang = document.documentElement.lang;
  return Object.hasOwn(copy, lang) ? lang : 'en';
}

function selectedMode() {
  return form.elements.playMode.value === 'challenge' ? form.elements.difficulty.value : 'free';
}

function updateModeSettings() {
  const free = selectedMode() === 'free';
  const message = copy[language()];
  intro.hidden = !free;
  challengeSettings.hidden = free;
  challengeSettings.disabled = free;
  modeDescription.textContent = free ? message.freeInstructions : message.challengeInstructions;
}

function formatTime(tenths) {
  const lang = language();
  const number = new Intl.NumberFormat(lang, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(tenths / 10);
  return copy[lang].time(number);
}

function readBestTime() {
  try {
    const saved = JSON.parse(localStorage.getItem(bestStorageKey));
    if (saved?.points === playModes.hard.sections && Number.isInteger(saved.clearTime) &&
        saved.clearTime >= 0 && saved.clearTime <= playModes.hard.seconds * 10) {
      return Math.min(saved.clearTime, sessionBestTime);
    }
  } catch {
    // The round still works if browser storage is blocked.
  }
  return sessionBestTime;
}

function writeBestTime(clearTime) {
  sessionBestTime = clearTime;
  try {
    localStorage.setItem(bestStorageKey, JSON.stringify({ points: playModes.hard.sections, clearTime }));
  } catch {
    // Keep the record for the current page visit.
  }
}

function updateClock(at = performance.now()) {
  if (screen !== 'play') return;
  const remaining = attempt.deadline === null
    ? attempt.seconds
    : Math.max(0, (attempt.deadline - at) / 1000);
  const label = copy[language()].time(Math.ceil(remaining));
  if (remainingTime.textContent !== label) remainingTime.textContent = label;
  countdownDial.style.setProperty('--tree-time-remaining', `${remaining / attempt.seconds}turn`);
  if (remaining === 0) finishRun(false);
}

async function enterFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    if (game.requestFullscreen) await game.requestFullscreen({ navigationUI: 'hide' });
    else game.webkitRequestFullscreen?.();
  } catch {
    // The scene already fills the viewport when fullscreen is unavailable.
  }
}

async function leaveFullscreen() {
  try {
    if (document.fullscreenElement === game) await document.exitFullscreen();
    else if (document.webkitFullscreenElement === game) document.webkitExitFullscreen?.();
  } catch {
    // The browser may already be leaving fullscreen.
  }
}

function handleFullscreenChange() {
  const fullscreen = document.fullscreenElement || document.webkitFullscreenElement;
  if (fullscreen === game) {
    gameWasFullscreen = true;
    if (screen === 'menu') leaveFullscreen();
  } else if (gameWasFullscreen) {
    gameWasFullscreen = false;
    if (screen === 'menu') startButton.focus();
    else showMenu();
  }
}

function startGame() {
  const enteringGame = screen === 'menu';
  const mode = selectedMode();
  const { sections, fadeSeconds, seconds } = playModes[mode];
  clearInterval(clockId);
  clearTimeout(phaseTimeoutId);
  clearInterval(sceneryIntervalId);
  attempt = {
    sections,
    seconds,
    individual: mode === 'free',
    decorationDuration: fadeSeconds * 1000,
    startedAt: null,
    deadline: null,
    presses: 0
  };
  tree.reset();
  screen = 'play';
  menu.hidden = true;
  results.close();
  game.hidden = false;
  sceneButton.hidden = false;
  challengeHud.hidden = seconds === 0;
  decorationStatus.textContent = '';
  if (seconds) {
    const record = readBestTime();
    bestTime.textContent = Number.isFinite(record) ? formatTime(record) : '—';
    updateClock();
  }
  sceneButton.focus({ preventScroll: true });
  audio.play();
  changeScenery();
  if (attempt.individual) {
    sceneryIntervalId = setInterval(() => changeScenery(performance.now()), sceneryInterval);
  }
  if (enteringGame) enterFullscreen();
}

function showMenu() {
  clearInterval(clockId);
  clearTimeout(phaseTimeoutId);
  clearInterval(sceneryIntervalId);
  screen = 'menu';
  results.close();
  audio.stop();
  sceneryAnimation.stop();
  tree.reset();
  menuScene.setScenery(sceneryQueue[0]);
  leaveFullscreen();
  game.hidden = true;
  menu.hidden = false;
  startButton.focus();
}

function showResults(clearTime) {
  screen = 'results';
  const complete = clearTime !== null;
  const message = copy[language()];
  resultsTitle.textContent = complete ? message.complete : message.finished;
  resultsSummary.textContent = complete ? formatTime(clearTime) : message.summary(attempt.presses);
  resultsSummary.classList.toggle('elapsed', complete);
  results.showModal();
}

function finishRun(complete, now) {
  clearInterval(clockId);
  sceneButton.hidden = true;
  challengeHud.hidden = true;

  if (!complete) {
    showResults(null);
    return;
  }
  const clearTime = Math.round((now - attempt.startedAt) / 100);
  if (attempt.seconds && clearTime < readBestTime()) writeBestTime(clearTime);

  screen = 'finale';
  tree.celebrate(now);
  phaseTimeoutId = setTimeout(() => showResults(clearTime), finaleDuration);
}

function activateScene() {
  if (screen !== 'play') return;
  const now = performance.now();
  if (attempt.deadline !== null && now >= attempt.deadline) {
    finishRun(false);
    return;
  }
  audio.ding();

  const section = attempt.presses % attempt.sections;
  tree.lightSection(section, attempt.sections, now, attempt.decorationDuration);
  attempt.presses++;
  decorationStatus.textContent = copy[language()].lit(section + 1, attempt.individual);
  if (attempt.individual) return;

  if (attempt.startedAt === null) {
    attempt.startedAt = now;
    if (attempt.seconds) {
      attempt.deadline = now + attempt.seconds * 1000;
      clockId = setInterval(updateClock, 80);
    }
  }

  if (attempt.presses === attempt.sections) {
    finishRun(true, now);
    return;
  }
  if (attempt.seconds) updateClock(now);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (screen === 'menu') startGame();
});
document.addEventListener('DOMContentLoaded', updateModeSettings);
form.addEventListener('change', updateModeSettings);
document.getElementById('language-toggle').addEventListener('click', () => {
  toggleLanguage();
  updateModeSettings();
});
sceneButton.addEventListener('click', activateScene);
replayButton.addEventListener('click', () => {
  if (screen === 'results') startGame();
});
results.addEventListener('cancel', event => {
  event.preventDefault();
  showMenu();
});
document.addEventListener('fullscreenchange', handleFullscreenChange);
document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && screen !== 'menu') {
    event.preventDefault();
    showMenu();
    return;
  }
  const switchKey = event.code === 'Space' || event.key === ' ' || event.key === 'Enter';
  if (!switchKey || event.altKey || event.ctrlKey || event.metaKey) return;

  const target = event.target;
  if (target instanceof Element && target.closest('input, select, textarea, [contenteditable]')) return;
  if (event.repeat || screen === 'finale') {
    event.preventDefault();
    return;
  }
  if (target !== sceneButton && target instanceof Element && target.closest('button, a[href]')) return;
  event.preventDefault();

  if (screen === 'menu') form.requestSubmit();
  else if (screen === 'play') activateScene();
  else if (screen === 'results') replayButton.click();
});
