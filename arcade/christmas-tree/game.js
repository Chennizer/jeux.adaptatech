import { createGameAudio } from './audio.js';
import { createDwellSelection, createGazePointer } from './gaze.js';
import { createTreeScene, decorationCount, drawDecorationPreview, finaleDuration } from './scene.js';
import { winterScenes } from './scenery.js';
import { createSceneryAnimation } from './sky.js';

const copy = {
  en: {
    time: value => `${value} s`,
    lit: (step, individual) => `${individual ? 'Decoration' : 'Section'} ${step} lit up.`,
    freeInstructions: 'Decorate the tree at your own pace. Each press reveals one decoration.',
    gazeInstructions: 'Look at a tile until it fills red to add that decoration.',
    gazeLit: (name, step) => `${name}. Decoration ${step} lit up.`,
    challengeInstructions: 'Light up the tree as quickly as you can.',
    gazeChallengeInstructions: goal => `Look at each tile ${goal === 1 ? 'once' : `${goal} times`} to light up the tree as fast as you can.`,
    gazeChallengeLit: (name, count, goal) => `${name}. ${count === goal ? 'Tile complete.' : `${count} of ${goal} looks counted.`}`,
    complete: 'Tree complete',
    finished: 'Time is up',
    summary: (count, gaze) => `${count} ${gaze ? (count === 1 ? 'look counted' : 'looks counted') : (count === 1 ? 'press' : 'presses')}`
  },
  fr: {
    time: value => `${value} s`,
    lit: (step, individual) => individual ? `Décoration ${step} allumée.` : `Section ${step} du sapin allumée.`,
    freeInstructions: 'Décore le sapin à ton rythme. Chaque pression fait apparaître une décoration.',
    gazeInstructions: 'Regarde une tuile jusqu’à ce qu’elle devienne rouge pour ajouter cette décoration.',
    gazeLit: (name, step) => `${name}. Décoration ${step} allumée.`,
    challengeInstructions: 'Allume le sapin le plus rapidement possible.',
    gazeChallengeInstructions: goal => `Fixe chaque tuile ${goal === 1 ? 'une fois' : `${goal} fois`} pour allumer le sapin le plus vite possible.`,
    gazeChallengeLit: (name, count, goal) => `${name}. ${count === goal ? 'Tuile terminée.' : `${count} sur ${goal} fixations.`}`,
    complete: 'Sapin décoré',
    finished: 'Temps écoulé',
    summary: (count, gaze) => `${count} ${gaze ? (count === 1 ? 'fixation validée' : 'fixations validées') : (count === 1 ? 'pression' : 'pressions')}`
  },
  ja: {
    time: value => `${value}秒`,
    lit: step => `${step} 番目の飾りが光ったよ。`,
    freeInstructions: '自分のペースでツリーを飾ろう。押すたびに飾りが一つずつ出てくるよ。',
    gazeInstructions: 'タイルが赤くなるまで見つめて、飾りを付けよう。',
    gazeLit: (name, step) => `${name}。${step} 番目の飾りが光ったよ。`,
    challengeInstructions: 'できるだけ早くツリーを光らせよう。',
    gazeChallengeInstructions: goal => `すべてのタイルを${goal}回ずつ見つめて、できるだけ早くツリーを光らせよう。`,
    gazeChallengeLit: (name, count, goal) => `${name}。${count === goal ? 'タイル完了。' : `${goal}回のうち${count}回選びました。`}`,
    complete: 'ツリーのかざりつけ完了',
    finished: '時間切れ',
    summary: (count, gaze) => `${gaze ? '選んだ回数' : '押した回数'} ${count}`
  }
};

const playModes = {
  free: { sections: decorationCount, fadeSeconds: 30, seconds: 0 },
  easy: { sections: 5, fadeSeconds: Infinity, seconds: 0 },
  medium: { sections: 10, fadeSeconds: 12, seconds: 0 },
  hard: { sections: 20, fadeSeconds: 12, seconds: 30 }
};
const gazeTileGoals = { easy: 1, medium: 2, hard: 3 };
const sceneryInterval = 60_000;
const bestStorageKey = 'adaptatech-christmas-tree-best:20-press-challenge';
const menu = document.getElementById('control-panel');
const form = document.getElementById('game-menu');
const startButton = document.getElementById('control-panel-start-button');
const intro = document.getElementById('control-panel-instructions');
const dwellSettings = document.getElementById('dwell-settings');
const dwellTime = document.getElementById('dwell-time');
const dwellValue = document.getElementById('dwell-value');
const tileSizeSettings = document.getElementById('tile-size-settings');
const challengeSettings = document.getElementById('challenge-settings');
const modeDescription = document.getElementById('mode-description');
const game = document.getElementById('game-screen');
const gazePointer = document.getElementById('gazePointer');
const decorationPicker = document.getElementById('decoration-picker');
const decorationTiles = [...decorationPicker.querySelectorAll('[data-decoration]')];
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
const hideGazePointer = createGazePointer(game, gazePointer);
const dwellSelection = createDwellSelection([...decorationTiles, replayButton], tile => {
  if (tile === replayButton) replayButton.click();
  else activateScene(tile);
});

for (const tile of decorationTiles) {
  drawDecorationPreview(tile.querySelector('canvas'), tile.dataset.decoration);
}

let screen = 'menu';
let attempt;
let clockId;
let phaseTimeoutId;
let sceneryIntervalId;
const sessionBestTimes = new Map();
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

function gazeSelected() {
  return form.elements.inputMode.value === 'eyegaze';
}

function updateDwellValue() {
  const label = formatTime(dwellTime.valueAsNumber * 10);
  dwellValue.textContent = label;
  dwellTime.setAttribute('aria-valuetext', label);
}

function updateModeSettings() {
  const mode = selectedMode();
  const free = mode === 'free';
  const gaze = gazeSelected();
  const message = copy[language()];
  intro.hidden = !free || gaze;
  dwellSettings.hidden = !gaze;
  dwellTime.disabled = !gaze;
  tileSizeSettings.hidden = !gaze;
  tileSizeSettings.disabled = !gaze;
  updateDwellValue();
  challengeSettings.hidden = free;
  challengeSettings.disabled = free;
  const freeInstructions = gaze ? message.gazeInstructions : message.freeInstructions;
  const challengeInstructions = gaze && !free
    ? message.gazeChallengeInstructions(gazeTileGoals[mode])
    : message.challengeInstructions;
  modeDescription.textContent = free ? freeInstructions : challengeInstructions;
}

function formatTime(tenths) {
  const lang = language();
  const number = new Intl.NumberFormat(lang, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(tenths / 10);
  return copy[lang].time(number);
}

function recordKey() {
  return attempt.gaze
    ? `adaptatech-christmas-tree-best:gaze-${attempt.gazeGoal}-per-tile:${attempt.dwellDuration}`
    : bestStorageKey;
}

function readBestTime() {
  const key = recordKey();
  const sessionBestTime = sessionBestTimes.get(key) ?? Infinity;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.points === attempt.sections && Number.isInteger(saved.clearTime) &&
        saved.clearTime >= 0 && saved.clearTime <= attempt.seconds * 10) {
      return Math.min(saved.clearTime, sessionBestTime);
    }
  } catch {
    // The round still works if browser storage is blocked.
  }
  return sessionBestTime;
}

function writeBestTime(clearTime) {
  const key = recordKey();
  sessionBestTimes.set(key, clearTime);
  try {
    localStorage.setItem(key, JSON.stringify({ points: attempt.sections, clearTime }));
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
  const gaze = gazeSelected();
  const dwellDuration = Math.round(dwellTime.valueAsNumber * 1000);
  const { sections: defaultSections, fadeSeconds, seconds: timeLimit } = playModes[mode];
  const gazeGoal = gaze ? (gazeTileGoals[mode] ?? 0) : 0;
  const sections = gazeGoal ? decorationTiles.length * gazeGoal : defaultSections;
  // The timed challenge gives gaze players the same time to move between targets.
  const seconds = gaze && timeLimit ? timeLimit + Math.ceil((sections - 1) * dwellDuration / 1000) : timeLimit;
  clearInterval(clockId);
  clearTimeout(phaseTimeoutId);
  clearInterval(sceneryIntervalId);
  attempt = {
    sections,
    seconds,
    individual: mode === 'free',
    gaze,
    gazeGoal,
    gazeProgress: new Map(),
    dwellDuration,
    decorationDuration: fadeSeconds * 1000,
    startedAt: null,
    deadline: null,
    steps: 0
  };
  tree.reset();
  screen = 'play';
  menu.hidden = true;
  results.close();
  game.append(gazePointer);
  game.classList.toggle('eyegaze-mode', gaze);
  game.dataset.tileSize = gaze ? form.elements.tileSize.value : 'small';
  decorationPicker.hidden = !gaze;
  for (const tile of decorationTiles) {
    const indicators = tile.querySelector('.decoration-progress');
    indicators.replaceChildren(...Array.from({ length: gazeGoal }, () => document.createElement('span')));
    tile.classList.remove('goal-met');
  }
  game.hidden = false;
  if (gaze) {
    game.removeAttribute('aria-keyshortcuts');
    dwellSelection.enable(decorationTiles, dwellDuration);
  } else {
    game.setAttribute('aria-keyshortcuts', 'Space');
    dwellSelection.disable();
    hideGazePointer();
  }
  challengeHud.hidden = seconds === 0;
  decorationStatus.textContent = '';
  if (seconds) {
    const record = readBestTime();
    bestTime.textContent = Number.isFinite(record) ? formatTime(record) : '—';
    updateClock();
  }
  game.focus({ preventScroll: true });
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
  dwellSelection.disable();
  hideGazePointer();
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
  resultsSummary.textContent = complete ? formatTime(clearTime) : message.summary(attempt.steps, attempt.gaze);
  resultsSummary.classList.toggle('elapsed', complete);
  results.showModal();
  if (attempt.gaze) {
    results.append(gazePointer);
    dwellSelection.enable([replayButton], attempt.dwellDuration);
  }
}

function finishRun(complete, now) {
  clearInterval(clockId);
  dwellSelection.disable();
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

function countGazeStep(tile) {
  const count = attempt.gazeProgress.get(tile) ?? 0;
  if (count === attempt.gazeGoal) return count;
  const next = count + 1;
  attempt.gazeProgress.set(tile, next);
  attempt.steps++;
  tile.querySelector('.decoration-progress').children[count].classList.add('is-lit');
  if (next === attempt.gazeGoal) tile.classList.add('goal-met');
  return next;
}

function activateScene(tile) {
  if (screen !== 'play' || attempt.gaze !== Boolean(tile)) return;
  const now = performance.now();
  if (attempt.deadline !== null && now >= attempt.deadline) {
    finishRun(false);
    return;
  }
  audio.playSwitchSound();

  const message = copy[language()];
  if (tile) {
    tree.lightDecoration(tile.dataset.decoration, now, attempt.decorationDuration);
    const name = tile.querySelector('.decoration-label').textContent;
    decorationStatus.textContent = attempt.gazeGoal
      ? message.gazeChallengeLit(name, countGazeStep(tile), attempt.gazeGoal)
      : message.gazeLit(name, ++attempt.steps);
  } else {
    const section = attempt.steps % attempt.sections;
    tree.lightSection(section, attempt.sections, now, attempt.decorationDuration);
    attempt.steps++;
    decorationStatus.textContent = message.lit(section + 1, attempt.individual);
  }
  if (attempt.individual) return;

  if (attempt.startedAt === null) {
    attempt.startedAt = now;
    if (attempt.seconds) {
      attempt.deadline = now + attempt.seconds * 1000;
      clockId = setInterval(updateClock, 80);
    }
  }

  if (attempt.steps === attempt.sections) {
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
dwellTime.addEventListener('input', updateDwellValue);
document.getElementById('language-toggle').addEventListener('click', () => {
  toggleLanguage();
  updateModeSettings();
});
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
  if (screen === 'results' && event.key === 'Enter') {
    event.preventDefault();
    return;
  }
  const switchKey = event.code === 'Space' || event.key === ' ' || event.key === 'Spacebar';
  if (!switchKey) return;

  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    event.preventDefault();
    return;
  }
  const target = event.target;
  if (screen === 'menu' && target instanceof Element &&
      target.closest('input, select, textarea, [contenteditable], button, a[href]')) return;
  event.preventDefault();

  if (screen === 'menu') form.requestSubmit();
  else if (screen === 'play') activateScene();
  else if (screen === 'results') replayButton.click();
});
