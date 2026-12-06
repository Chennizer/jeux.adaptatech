import { createGameAudio } from './audio.js';
import { createTreeScene, decorationCount, finaleDuration } from './scene.js';
import { createSkyAnimation } from './sky.js';

const copy = {
  en: {
    time: value => `${value} s`,
    lit: (step, individual) => `${individual ? 'Decoration' : 'Section'} ${step} lit up.`,
    modes: {
      free: () => 'Decorate the tree at your own pace. Each press reveals one decoration.',
      easy: presses => `Light the tree in ${presses} presses. The decorations stay lit.`,
      medium: presses => `Light the tree in ${presses} presses. The decorations gradually fade.`,
      hard: (presses, seconds) => `Light the tree in ${presses} presses within ${seconds} seconds. The decorations gradually fade.`
    },
    complete: 'Tree complete',
    finished: 'Time is up',
    summary: (presses, target) => `Presses ${presses} / ${target}`,
    best: time => `Best time ${time}`,
    newBest: 'New record',
    tiedBest: 'Personal best matched'
  },
  fr: {
    time: value => `${value} s`,
    lit: (step, individual) => individual ? `Décoration ${step} allumée.` : `Section ${step} du sapin allumée.`,
    modes: {
      free: () => 'Décore le sapin à ton rythme. Chaque pression fait apparaître une décoration.',
      easy: presses => `Illumine le sapin en ${presses} pressions. Les décorations restent allumées.`,
      medium: presses => `Illumine le sapin en ${presses} pressions. Les décorations s’effacent doucement.`,
      hard: (presses, seconds) => `${presses} pressions en ${seconds} secondes pour illuminer le sapin. Les décorations s’effacent doucement.`
    },
    complete: 'Sapin décoré',
    finished: 'Temps écoulé',
    summary: (presses, target) => `${presses} / ${target} pressions`,
    best: time => `Meilleur temps ${time}`,
    newBest: 'Nouveau record',
    tiedBest: 'Record égalé'
  },
  ja: {
    time: value => `${value}秒`,
    lit: step => `${step} 番目の飾りが光ったよ。`,
    modes: {
      free: () => '自分のペースでツリーを飾ろう。押すたびに飾りが一つずつ出てくるよ。',
      easy: presses => `${presses} 回押すとツリー全体が光るよ。飾りは光ったままだよ。`,
      medium: presses => `${presses} 回押すとツリー全体が光るよ。飾りはゆっくり消えるよ。`,
      hard: (presses, seconds) => `${seconds} 秒以内に ${presses} 回押そう。飾りはゆっくり消えるよ。`
    },
    complete: 'ツリーのかざりつけ完了',
    finished: '時間切れ',
    summary: (presses, target) => `押した回数 ${presses} / ${target}`,
    best: time => `ベストタイム ${time}`,
    newBest: 'ベストタイム更新',
    tiedBest: 'ベストタイムと同じ'
  }
};

const playModes = {
  free: { sections: decorationCount, fadeSeconds: 30, seconds: 0 },
  easy: { sections: 5, fadeSeconds: 0, seconds: 0 },
  medium: { sections: 10, fadeSeconds: 12, seconds: 0 },
  hard: { sections: 20, fadeSeconds: 12, seconds: 30 }
};
const bestStorageKey = 'adaptatech-christmas-tree-best:20-press-challenge';
const resultsDuration = 5000;
const menu = document.getElementById('control-panel');
const form = document.getElementById('game-menu');
const startButton = document.getElementById('control-panel-start-button');
const modeSettings = document.getElementById('mode-settings');
const fadeSettings = document.getElementById('fade-settings');
const decorationTime = document.getElementById('decoration-time');
const modeDescription = document.getElementById('mode-description');
const game = document.getElementById('game-screen');
const sceneButton = document.getElementById('scene-activate');
const decorationStatus = document.getElementById('decoration-status');
const challengeHud = document.getElementById('challenge-hud');
const pressProgress = document.getElementById('press-progress');
const remainingTime = document.getElementById('remaining-time');
const timeMeter = document.getElementById('time-meter');
const bestTime = document.getElementById('best-time');
const results = document.getElementById('round-results');
const resultsTitle = document.getElementById('results-title');
const resultsSummary = document.getElementById('results-summary');
const resultsBest = document.getElementById('results-best');

createTreeScene(document.getElementById('menu-scene'), { fullyLit: true });
const tree = createTreeScene(document.getElementById('play-scene'), { skyClearance: .16 });
const sky = createSkyAnimation(document.getElementById('sky-animation'));
const audio = createGameAudio(document.getElementById('tree-music'));

let screen = 'menu';
let attempt;
let clockId;
let phaseTimeoutId;
let sessionBestTime = Infinity;
let gameWasFullscreen = false;

function language() {
  const lang = document.documentElement.lang;
  return Object.hasOwn(copy, lang) ? lang : 'en';
}

function updateModeSettings() {
  const mode = form.elements.playMode.value;
  const { sections, fadeSeconds, seconds } = playModes[mode];
  modeDescription.textContent = copy[language()].modes[mode](sections, seconds);
  fadeSettings.hidden = fadeSeconds === 0;
  fadeSettings.disabled = fadeSeconds === 0;
  if (fadeSeconds) {
    const customValue = decorationTime.value !== decorationTime.defaultValue ? decorationTime.value : null;
    decorationTime.defaultValue = String(fadeSeconds);
    decorationTime.value = customValue ?? decorationTime.defaultValue;
  }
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
  timeMeter.value = remaining;
  if (remaining === 0) finishRun(false);
}

function updatePressProgress() {
  pressProgress.textContent = `${attempt.presses} / ${attempt.sections}`;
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
  const mode = form.elements.playMode.value;
  const { sections, fadeSeconds, seconds } = playModes[mode];
  clearInterval(clockId);
  clearTimeout(phaseTimeoutId);
  attempt = {
    sections,
    seconds,
    individual: mode === 'free',
    decorationDuration: fadeSeconds ? decorationTime.valueAsNumber * 1000 : Infinity,
    startedAt: null,
    deadline: null,
    presses: 0
  };
  tree.reset();
  screen = 'play';
  menu.hidden = true;
  results.hidden = true;
  game.hidden = false;
  sceneButton.hidden = false;
  challengeHud.hidden = seconds === 0;
  decorationStatus.textContent = '';
  if (seconds) {
    timeMeter.max = attempt.seconds;
    const record = readBestTime();
    bestTime.textContent = Number.isFinite(record) ? formatTime(record) : '—';
    updatePressProgress();
    updateClock();
  }
  sceneButton.focus({ preventScroll: true });
  audio.play();
  if (enteringGame) {
    sky.start();
    enterFullscreen();
  }
}

function showMenu() {
  clearInterval(clockId);
  clearTimeout(phaseTimeoutId);
  screen = 'menu';
  audio.stop();
  sky.stop();
  tree.reset();
  leaveFullscreen();
  game.hidden = true;
  menu.hidden = false;
  startButton.focus();
}

function showResults(clearTime, best, newBest = false) {
  screen = 'results';
  const complete = clearTime !== null;
  const message = copy[language()];
  resultsTitle.textContent = complete ? message.complete : message.finished;
  resultsSummary.textContent = complete ? formatTime(clearTime) : message.summary(attempt.presses, attempt.sections);
  resultsSummary.classList.toggle('elapsed', complete);
  resultsBest.hidden = !Number.isFinite(best);
  if (!resultsBest.hidden) {
    if (newBest) resultsBest.textContent = message.newBest;
    else if (clearTime === best) resultsBest.textContent = message.tiedBest;
    else resultsBest.textContent = message.best(formatTime(best));
  }

  results.hidden = false;
  resultsTitle.focus({ preventScroll: true });
  phaseTimeoutId = setTimeout(startGame, resultsDuration);
}

function finishRun(complete, now) {
  clearInterval(clockId);
  sceneButton.hidden = true;
  challengeHud.hidden = true;

  const formerBest = readBestTime();
  if (!complete) {
    showResults(null, formerBest);
    return;
  }
  const clearTime = Math.round((now - attempt.startedAt) / 100);
  const newBest = clearTime < formerBest;
  if (newBest) writeBestTime(clearTime);
  const best = Math.min(clearTime, formerBest);

  screen = 'finale';
  tree.celebrate(now);
  phaseTimeoutId = setTimeout(() => showResults(clearTime, best, newBest), finaleDuration);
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
  if (!attempt.seconds) return;

  if (attempt.startedAt === null) {
    attempt.startedAt = now;
    attempt.deadline = now + attempt.seconds * 1000;
    clockId = setInterval(updateClock, 80);
  }

  updatePressProgress();
  if (attempt.presses === attempt.sections) {
    finishRun(true, now);
    return;
  }
  updateClock(now);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  startGame();
});
document.addEventListener('DOMContentLoaded', updateModeSettings);
modeSettings.addEventListener('change', updateModeSettings);
document.getElementById('language-toggle').addEventListener('click', () => {
  toggleLanguage();
  updateModeSettings();
});
sceneButton.addEventListener('click', activateScene);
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
  if (event.repeat) {
    event.preventDefault();
    return;
  }
  if (target !== sceneButton && target instanceof Element && target.closest('button, a[href]')) return;
  event.preventDefault();

  if (screen === 'menu') form.requestSubmit();
  else if (screen === 'play') activateScene();
});
