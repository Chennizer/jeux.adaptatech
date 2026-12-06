import { createGameAudio } from './audio.js';
import { createTreeScene } from './scene.js';
import { createSkyAnimation } from './sky.js';

const copy = {
  en: {
    time: value => `${value} s`,
    lit: section => `Section ${section} lit up.`,
    difficulty: {
      easy: presses => `Light the tree in ${presses} presses. The decorations stay lit.`,
      medium: presses => `Light the tree in ${presses} presses. The decorations gradually fade.`,
      hard: (presses, seconds) => `Light the tree in ${presses} presses within ${seconds} seconds. The decorations gradually fade.`
    },
    complete: 'Tree complete',
    finished: 'Round complete',
    summary: (presses, target) => `Presses ${presses} / ${target}`,
    best: score => `Best score ${score}`,
    newBest: score => `New best score ${score}`
  },
  fr: {
    time: value => `${value} s`,
    lit: section => `Section ${section} du sapin allumée.`,
    difficulty: {
      easy: presses => `Illumine le sapin en ${presses} pressions. Les décorations restent allumées.`,
      medium: presses => `Illumine le sapin en ${presses} pressions. Les décorations s’effacent doucement.`,
      hard: (presses, seconds) => `${presses} pressions en ${seconds} secondes pour illuminer le sapin. Les décorations s’effacent doucement.`
    },
    complete: 'Sapin décoré',
    finished: 'Partie terminée',
    summary: (presses, target) => `${presses} / ${target} pressions`,
    best: score => `Record ${score}`,
    newBest: score => `Nouveau record ${score}`
  },
  ja: {
    time: value => `${value}秒`,
    lit: section => `${section} 番目の飾りが光ったよ。`,
    difficulty: {
      easy: presses => `${presses} 回押すとツリー全体が光るよ。飾りは光ったままだよ。`,
      medium: presses => `${presses} 回押すとツリー全体が光るよ。飾りはゆっくり消えるよ。`,
      hard: (presses, seconds) => `${seconds} 秒以内に ${presses} 回押そう。飾りはゆっくり消えるよ。`
    },
    complete: 'ツリーのかざりつけ完了',
    finished: 'ラウンド終了',
    summary: (presses, target) => `押した回数 ${presses} / ${target}`,
    best: score => `最高スコア ${score}`,
    newBest: score => `最高スコア更新 ${score}`
  }
};

const difficulties = {
  easy: { sections: 5, fades: false, seconds: 0 },
  medium: { sections: 10, fades: true, seconds: 0 },
  hard: { sections: 20, fades: true, seconds: 30 }
};
const bestStorageKey = 'adaptatech-christmas-tree-best:20-press-challenge';
const menu = document.getElementById('control-panel');
const form = document.getElementById('game-menu');
const startButton = document.getElementById('control-panel-start-button');
const difficultySettings = document.getElementById('difficulty-settings');
const fadeSettings = document.getElementById('fade-settings');
const decorationTime = document.getElementById('decoration-time');
const difficultyDescription = document.getElementById('difficulty-description');
const game = document.getElementById('game-screen');
const sceneButton = document.getElementById('scene-activate');
const menuButton = document.getElementById('menu-button');
const soundButton = document.getElementById('sound-button');
const decorationStatus = document.getElementById('decoration-status');
const challengeHud = document.getElementById('challenge-hud');
const pressProgress = document.getElementById('press-progress');
const remainingTime = document.getElementById('remaining-time');
const timeMeter = document.getElementById('time-meter');
const bestScore = document.getElementById('best-score');
const results = document.getElementById('round-results');
const resultsTitle = document.getElementById('results-title');
const resultsSummary = document.getElementById('results-summary');
const resultsBest = document.getElementById('results-best');
const replayButton = document.getElementById('replay-button');

createTreeScene(document.getElementById('menu-scene'), { fullyLit: true });
const tree = createTreeScene(document.getElementById('play-scene'), { skyClearance: .16 });
const sky = createSkyAnimation(document.getElementById('sky-animation'));
const audio = createGameAudio(document.getElementById('tree-music'));

let screen = 'menu';
let attempt;
let clockId;
let replayId;
let sessionBest;

function language() {
  const lang = document.documentElement.lang;
  return Object.hasOwn(copy, lang) ? lang : 'en';
}

function updateDifficultySettings() {
  const difficulty = form.elements.difficulty.value;
  const { sections, fades, seconds } = difficulties[difficulty];
  difficultyDescription.textContent = copy[language()].difficulty[difficulty](sections, seconds);
  fadeSettings.hidden = !fades;
  fadeSettings.disabled = !fades;
}

function beatsRecord(result, best) {
  return !best || result.points > best.points ||
    (result.points === best.points && result.clearTime !== null &&
      (best.clearTime === null || result.clearTime < best.clearTime));
}

function readBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(bestStorageKey));
    if (Number.isInteger(saved?.points) && saved.points >= 0 && saved.points <= difficulties.hard.sections &&
        (saved.clearTime === null || (Number.isInteger(saved.clearTime) && saved.clearTime >= 0)) &&
        beatsRecord(saved, sessionBest)) {
      return saved;
    }
  } catch {
    // The round still works if browser storage is blocked.
  }
  return sessionBest;
}

function writeBest(best) {
  sessionBest = best;
  try {
    localStorage.setItem(bestStorageKey, JSON.stringify(best));
  } catch {
    // Keep the record for the current page visit.
  }
}

function updateClock(at = performance.now()) {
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

function restoreMenuAfterFullscreen() {
  if (screen !== 'menu') return;
  leaveFullscreen();
  startButton.focus();
}

function startGame() {
  const enteringGame = screen === 'menu';
  const { sections, fades, seconds } = difficulties[form.elements.difficulty.value];
  clearInterval(clockId);
  clearTimeout(replayId);
  attempt = {
    sections,
    seconds,
    decorationDuration: fades ? decorationTime.valueAsNumber * 1000 : Infinity,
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
    bestScore.textContent = readBest()?.points ?? '—';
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
  clearTimeout(replayId);
  screen = 'menu';
  audio.stop();
  sky.stop();
  tree.reset();
  leaveFullscreen();
  game.hidden = true;
  menu.hidden = false;
  startButton.focus();
}

function finishRun(complete, now) {
  clearInterval(clockId);
  screen = 'results';
  const clearTime = complete ? Math.round((now - attempt.startedAt) / 100) : null;
  const result = { points: attempt.presses, clearTime };
  const formerBest = readBest();
  const newBest = beatsRecord(result, formerBest);
  const best = newBest ? result : formerBest;
  if (newBest) writeBest(result);

  const lang = language();
  const message = copy[lang];
  const formatTime = tenths => message.time(new Intl.NumberFormat(lang, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(tenths / 10));
  const summary = message.summary(attempt.presses, attempt.sections);
  resultsTitle.textContent = complete ? message.complete : message.finished;
  resultsSummary.textContent = complete ? `${summary} · ${formatTime(clearTime)}` : summary;
  const bestMessage = newBest ? message.newBest(best.points) : message.best(best.points);
  resultsBest.textContent = best.clearTime === null ? bestMessage : `${bestMessage} · ${formatTime(best.clearTime)}`;

  sceneButton.hidden = true;
  challengeHud.hidden = true;
  results.hidden = false;
  replayButton.disabled = true;
  resultsTitle.focus({ preventScroll: true });
  replayId = setTimeout(() => { replayButton.disabled = false; }, 1200);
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
  decorationStatus.textContent = copy[language()].lit(section + 1);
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
document.addEventListener('DOMContentLoaded', updateDifficultySettings);
difficultySettings.addEventListener('change', updateDifficultySettings);
document.getElementById('language-toggle').addEventListener('click', () => {
  toggleLanguage();
  updateDifficultySettings();
});
sceneButton.addEventListener('click', activateScene);
menuButton.addEventListener('click', showMenu);
soundButton.addEventListener('click', () => {
  soundButton.setAttribute('aria-pressed', String(audio.toggle()));
  if (screen === 'play') sceneButton.focus({ preventScroll: true });
});
replayButton.addEventListener('click', startGame);
document.addEventListener('fullscreenchange', restoreMenuAfterFullscreen);
document.addEventListener('webkitfullscreenchange', restoreMenuAfterFullscreen);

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
  else if (!replayButton.disabled) startGame();
});
