import { createGameAudio } from './audio.js';
import { createTreeScene, decorationGroups } from './scene.js';
import { createSkyAnimation } from './sky.js';

const copy = {
  en: {
    time: value => `${value} s`,
    lit: decoration => `${decoration} lit up.`,
    target: (presses, seconds) => `${presses} presses in ${seconds} seconds per stage.`,
    complete: 'Tree complete',
    finished: 'Round complete',
    summary: (score, count, total, presses) => `Score ${score} · ${count}/${total} decoration types · ${presses} ${presses === 1 ? 'press' : 'presses'}`,
    best: score => `Best score ${score}`,
    newBest: score => `New best score ${score}`
  },
  fr: {
    time: value => `${value} s`,
    lit: decoration => `Décoration allumée : ${decoration}.`,
    target: (presses, seconds) => `${presses} pressions en ${seconds} secondes par étape.`,
    complete: 'Sapin décoré',
    finished: 'Partie terminée',
    summary: (score, count, total, presses) => `Score ${score} · ${count}/${total} types de décorations · ${presses} ${presses === 1 ? 'pression' : 'pressions'}`,
    best: score => `Record ${score}`,
    newBest: score => `Nouveau record ${score}`
  },
  ja: {
    time: value => `${value}秒`,
    lit: decoration => `${decoration}が光ったよ。`,
    target: (presses, seconds) => `各ステージで ${seconds} 秒以内に ${presses} 回押そう。`,
    complete: 'ツリーのかざりつけ完了',
    finished: 'ラウンド終了',
    summary: (score, count, total, presses) => `スコア ${score}・飾り ${count}/${total} 種類・${presses} 回`,
    best: score => `最高スコア ${score}`,
    newBest: score => `最高スコア更新 ${score}`
  }
};

const decorationBonus = 10;
const difficulties = {
  easy: { target: 2, seconds: 12 },
  medium: { target: 4, seconds: 9 },
  hard: { target: 6, seconds: 6 }
};
const menu = document.getElementById('control-panel');
const form = document.getElementById('game-menu');
const startButton = document.getElementById('control-panel-start-button');
const modeButtons = document.querySelectorAll('[data-mode]');
const freeDescription = document.getElementById('free-description');
const timedDescription = document.getElementById('timed-description');
const freeSettings = document.getElementById('free-settings');
const timedSettings = document.getElementById('timed-settings');
const decorationTime = document.getElementById('decoration-time');
const difficultyTarget = document.getElementById('difficulty-target');
const game = document.getElementById('game-screen');
const sceneButton = document.getElementById('scene-activate');
const menuButton = document.getElementById('menu-button');
const soundButton = document.getElementById('sound-button');
const decorationStatus = document.getElementById('decoration-status');
const challengeHud = document.getElementById('challenge-hud');
const stagePresses = document.getElementById('stage-presses');
const remainingTime = document.getElementById('remaining-time');
const timeMeter = document.getElementById('time-meter');
const score = document.getElementById('score');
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
let mode = 'free';
let attempt;
let clockId;
let replayId;
const sessionBests = new Map();

function language() {
  const lang = document.documentElement.lang;
  return Object.hasOwn(copy, lang) ? lang : 'en';
}

function updateDifficultyTarget() {
  const { target, seconds } = difficulties[form.elements.difficulty.value];
  difficultyTarget.textContent = copy[language()].target(target, seconds);
}

function setMode(nextMode) {
  mode = nextMode;
  const timed = mode === 'timed';
  for (const button of modeButtons) {
    const selected = button.dataset.mode === mode;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  freeDescription.hidden = timed;
  timedDescription.hidden = !timed;
  freeSettings.hidden = timed;
  freeSettings.disabled = timed;
  timedSettings.hidden = !timed;
  timedSettings.disabled = !timed;
  if (timed) updateDifficultyTarget();
}

function recordKey() {
  return `adaptatech-christmas-tree-best:${attempt.difficulty}`;
}

function beatsRecord(result, best) {
  return !best || result.points > best.points ||
    (result.points === best.points && result.clearTime !== null &&
      (best.clearTime === null || result.clearTime < best.clearTime));
}

function readBest() {
  const key = recordKey();
  const memoryBest = sessionBests.get(key);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.points) && saved.points >= 0 &&
        (saved.clearTime === null || (Number.isInteger(saved.clearTime) && saved.clearTime >= 0)) &&
        beatsRecord(saved, memoryBest)) {
      return saved;
    }
  } catch {
    // The round still works if browser storage is blocked.
  }
  return memoryBest;
}

function writeBest(best) {
  const key = recordKey();
  sessionBests.set(key, best);
  try {
    localStorage.setItem(key, JSON.stringify(best));
  } catch {
    // Keep the record for the current page visit.
  }
}

function points() {
  return attempt.totalPresses + decorationBonus * attempt.lit;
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

function updateScore() {
  stagePresses.textContent = `${attempt.stagePresses} / ${attempt.target}`;
  score.textContent = points();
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
  const timed = mode === 'timed';
  const enteringGame = screen === 'menu';
  const difficulty = form.elements.difficulty.value;
  clearInterval(clockId);
  clearTimeout(replayId);
  attempt = timed ? {
    difficulty,
    ...difficulties[difficulty],
    startedAt: null,
    deadline: null,
    stagePresses: 0,
    totalPresses: 0,
    lit: 0
  } : { decorationDuration: decorationTime.valueAsNumber * 1000 };
  tree.reset();
  screen = 'play';
  menu.hidden = true;
  results.hidden = true;
  game.hidden = false;
  sceneButton.hidden = false;
  challengeHud.hidden = !timed;
  decorationStatus.textContent = '';
  if (timed) {
    timeMeter.max = attempt.seconds;
    bestScore.textContent = readBest()?.points ?? '—';
    updateScore();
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

function announceDecoration(index) {
  const lang = language();
  const name = decorationGroups[index].name[lang];
  decorationStatus.textContent = copy[lang].lit(name);
}

function finishRun(complete, now) {
  clearInterval(clockId);
  screen = 'results';
  const clearTime = complete ? Math.round((now - attempt.startedAt) / 100) : null;
  const result = { points: points(), clearTime };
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
  const summary = message.summary(result.points, attempt.lit, decorationGroups.length, attempt.totalPresses);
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
  if (mode === 'timed' && attempt.deadline !== null && now >= attempt.deadline) {
    finishRun(false);
    return;
  }
  audio.ding();

  if (mode === 'free') {
    announceDecoration(tree.lightDecoration(now, attempt.decorationDuration));
    return;
  }

  if (attempt.startedAt === null) {
    attempt.startedAt = now;
    attempt.deadline = now + attempt.seconds * 1000;
    clockId = setInterval(updateClock, 80);
  }

  attempt.totalPresses++;
  attempt.stagePresses++;
  if (attempt.stagePresses === attempt.target) {
    tree.lightGroup(attempt.lit, now);
    announceDecoration(attempt.lit);
    attempt.lit++;
    if (attempt.lit === decorationGroups.length) {
      finishRun(true, now);
      return;
    }
    attempt.stagePresses = 0;
    attempt.deadline = now + attempt.seconds * 1000;
  }
  updateScore();
  updateClock(now);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  startGame();
});
timedSettings.addEventListener('change', updateDifficultyTarget);
for (const button of modeButtons) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}
document.getElementById('language-toggle').addEventListener('click', () => {
  toggleLanguage();
  if (mode === 'timed') updateDifficultyTarget();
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
