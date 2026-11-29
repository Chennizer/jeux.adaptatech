// Load the dependencies from the same revision as the HTML entry point.
const assetRevision = new URL(import.meta.url).search;
const [{ copy }, protocol] = await Promise.all([
  import(`./copy.js${assetRevision}`),
  import(`./protocol.js${assetRevision}`)
]);
const {
  DEFAULT_MATCH_SETTINGS, DIFFICULTIES, FRAME_INTERVAL, GAME_PATH, INPUT_MODES, MATCH_MODES,
  ONLINE_PARTIES_PATH, ONLINE_WORLD, ROOM_ALPHABET, ROOM_CODE, ROOM_CODE_LENGTH, ROOM_PING,
  VERSUS_DURATIONS, cleanPlayerName
} = protocol;

const get = id => document.getElementById(id);
const defaultWorker = 'space-adventure-coop.gui98789.workers.dev';
const siteDomains = ['www.adaptatech.org', 'adaptatech.org'];
const accessButtons = [...document.querySelectorAll('[data-access]')];
const difficultyButtons = [...document.querySelectorAll('#stop-action-mode-segmented-control [data-mode]')];
const pilotNames = [...document.querySelectorAll('.ship-card .pilot-name')];
const gamePilotNames = [...get('game-pilot-names').children];
const nameInput = get('player-name');
const matchMode = get('match-mode');
const matchDuration = get('match-duration');
const fullscreenButton = get('fullscreen-room');
const versusHud = get('versus-hud');
const versusClock = get('versus-clock');
const versusKills = [get('versus-kills-blue'), get('versus-kills-red')];
const noKills = [0, 0];
const PING_AFTER_MS = 8000;
const PING_TIMEOUT_MS = 8000;
const MAX_CODE_ATTEMPTS = 3;

const requestedInput = new URLSearchParams(location.search).get('input');
let input = INPUT_MODES.includes(requestedInput) ? requestedInput :
  (localStorage.getItem('spaceAdventureCoopInput') === 'gaze' ? 'gaze' : 'switch');
localStorage.setItem('spaceAdventureCoopInput', input);
let difficulty = 'normal';
let draftSettings = DEFAULT_MATCH_SETTINGS;
let pendingSettings = null;
let roundClock = null;
let game;
let session;
let socket;
let seat = null;
let state;
let status = '';
let reconnectTimer;
let attempts = 0;
let activeRound;
let incomingFrame;
let hostActed = false;
let lastPublishedAt = 0;
let lastPublishedKills = 0;
let lastReceivedAt = 0;
let lastRequestedAt = 0;
let lastMessageAt = 0;
let pingSentAt = 0;
let readyPending = false;

nameInput.value = cleanPlayerName(localStorage.getItem('spaceAdventureCoopName'));
const lobbyOptions = get('lobby-options');
if (lobbyOptions) lobbyOptions.open = false;

function text(key, ...args) {
  const value = (copy[document.documentElement.lang] ?? copy.fr)[key] ?? '';
  return typeof value === 'function' ? value(...args) : value;
}

const online = {
  ...ONLINE_WORLD,
  frameInterval: FRAME_INTERVAL,
  get input() { return input; },
  get isHost() { return seat === 0; },
  get mode() { return state?.round?.mode ?? currentSettings().mode; },
  get remainingMs() {
    if (!roundClock) return 0;
    const elapsed = roundClock.running ? performance.now() - roundClock.receivedAt : 0;
    return Math.max(0, roundClock.remainingMs - elapsed);
  },
  get inputs() { return state?.round?.inputs ?? [input, input]; },
  get gazeField() { return this.inputs.every(mode => mode === 'gaze'); },
  playerName(index) { return state?.players[index]?.name ?? ''; },
  positionPlayerNames(blueX, redX) {
    if (!gamePilotNames[0].hidden) gamePilotNames[0].style.left = `${100 * blueX / this.width}%`;
    if (!gamePilotNames[1].hidden) gamePilotNames[1].style.left = `${100 * redX / this.width}%`;
  },
  attach(engine) { game = engine; },
  chooseDifficulty,
  render,
  ready,
  requestFrame() {
    if (seat !== 1 || document.hidden || state?.phase !== 'playing' || !session?.connected) return;
    const now = performance.now();
    if (now - lastReceivedAt < FRAME_INTERVAL * 2 || now - lastRequestedAt < FRAME_INTERVAL) return;
    lastRequestedAt = now;
    send({ type: 'frame-request', roundId: activeRound });
  },
  fire(targetId) {
    if (state?.phase !== 'playing' || !session?.connected || (this.mode === 'versus' && !this.remainingMs)) return;
    if (this.isHost) {
      game.fire(seat, targetId);
      hostActed = true;
    } else {
      send({ type: 'fire', roundId: activeRound, targetId });
    }
  },
  publish(makeFrame) {
    if (!this.isHost || state?.phase !== 'playing' || !session?.connected || socket?.bufferedAmount > 96_000) return;
    const now = performance.now();
    const kills = this.mode === 'versus' ? game.kills[0] + game.kills[1] : 0;
    if (now - lastPublishedAt < FRAME_INTERVAL && kills === lastPublishedKills) return;
    if (send({ type: 'frame', roundId: activeRound, activity: hostActed, data: makeFrame() })) {
      lastPublishedAt = now;
      lastPublishedKills = kills;
      hostActed = false;
    }
  },
  finish() {
    if (activeRound) send({ type: 'finish', roundId: activeRound });
  }
};
window.spaceAdventureOnline = online;

function invite(code) {
  const url = new URL(GAME_PATH, location.origin);
  url.searchParams.set('mode', 'multiplayer');
  if (code) url.searchParams.set('room', code);
  return url;
}

function createRoom(remaining = MAX_CODE_ATTEMPTS) {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  const code = Array.from(bytes, byte => ROOM_ALPHABET[byte % ROOM_ALPHABET.length]).join('');
  connect(code, true, remaining - 1);
}

function connect(code, create = false, codeRetries = 0) {
  if (session || !ROOM_CODE.test(code)) return;
  saveName();
  const storageKey = `spaceAdventureCoop.online.${code}`;
  const storedKey = create ? null : sessionStorage.getItem(storageKey);
  const key = storedKey ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  if (!create) sessionStorage.setItem(storageKey, key);
  const requestedSettings = create ? draftSettings : null;
  session = { code, key, storageKey, create, codeRetries, requestedSettings };
  status = 'connecting';
  attempts = 0;
  openSocket();
}

function openSocket() {
  const current = session;
  if (!current) return;
  const url = new URL(`${ONLINE_PARTIES_PATH}${current.code}`, location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  if (siteDomains.includes(location.hostname) || location.hostname.endsWith('.netlify.app')) url.host = defaultWorker;
  const next = new WebSocket(url);
  socket = next;
  const timeout = setTimeout(() => { if (!current.connected) next.close(); }, 5000);
  next.addEventListener('open', () => send({
    type: 'hello', key: current.key, create: current.create, input, difficulty, name: nameInput.value,
    ...current.requestedSettings
  }));
  next.addEventListener('message', ({ data }) => {
    if (socket !== next) return;
    lastMessageAt = performance.now();
    pingSentAt = 0;
    const message = JSON.parse(data);
    if (message.type === 'error') {
      if (message.reason === 'code-taken' && current.create && current.codeRetries > 0) {
        reset('connecting');
        createRoom(current.codeRetries);
        return;
      }
      if (message.reason === 'idle' || message.reason === 'reconnect-expired') {
        history.replaceState(null, '', invite());
        get('room-input').value = '';
      }
      reset(message.reason, true);
    } else if (message.type === 'welcome') {
      clearTimeout(timeout);
      current.connected = true;
      if (current.create) sessionStorage.setItem(current.storageKey, current.key);
      current.create = false;
      attempts = 0;
      const changedSeat = seat !== message.seat;
      seat = message.seat;
      input = message.input;
      if (changedSeat && typeof message.name === 'string') nameInput.value = message.name;
      status = '';
      history.replaceState(null, '', invite(current.code));
      if (changedSeat) game.assignShip(seat === 0 ? 'blue' : 'red');
      render();
    } else if (message.type === 'state') {
      const requested = current.requestedSettings;
      if (requested?.mode === 'versus' &&
          (message.settings?.mode !== requested.mode || message.settings.durationMinutes !== requested.durationMinutes)) {
        leave('versusUnavailable');
        return;
      }
      current.requestedSettings = null;
      if (message.phase === 'playing' && state?.phase !== 'playing') lastReceivedAt = performance.now();
      state = message;
      roundClock = message.round?.mode === 'versus' ? {
        remainingMs: message.round.remainingMs,
        receivedAt: performance.now(),
        running: message.phase === 'playing'
      } : null;
      pendingSettings = null;
      readyPending = false;
      if (status === 'reconnecting') status = '';
      render();
    } else if (message.type === 'frame' && state?.round?.id === message.roundId) {
      lastReceivedAt = performance.now();
      incomingFrame = message.data;
      if (activeRound === message.roundId && !online.isHost) {
        game.receive(incomingFrame);
        renderVersusHud();
      } else render();
    } else if (message.type === 'fire' && online.isHost && message.roundId === activeRound) {
      game.fire(message.seat, message.targetId);
    } else if (message.type === 'frame-request' && online.isHost && message.roundId === activeRound) {
      game.advanceBackgroundFrame();
    }
  });
  next.addEventListener('close', event => {
    clearTimeout(timeout);
    if (socket !== next) return;
    current.connected = false;
    socket = null;
    if (roundClock) roundClock = { remainingMs: online.remainingMs, running: false };
    pendingSettings = null;
    game?.pause(true);
    if (event.code === 4002) return reset('replaced');
    if (attempts >= 5) return reset('unavailable');
    status = seat === null ? 'connecting' : 'reconnecting';
    reconnectTimer = setTimeout(openSocket, Math.min(5000, 500 * 2 ** attempts++));
    render();
  });
  render();
}

function send(message) {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

function reset(reason = '', forget = false) {
  clearTimeout(reconnectTimer);
  if (forget && session && !session.create) sessionStorage.removeItem(session.storageKey);
  const previous = socket;
  socket = null;
  session = null;
  seat = null;
  state = null;
  roundClock = null;
  pendingSettings = null;
  activeRound = null;
  incomingFrame = null;
  hostActed = false;
  readyPending = false;
  status = reason;
  previous?.close();
  if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
  get('room-share-value').hidden = true;
  game?.lobby();
  render();
}

function leave(reason = '') {
  send({ type: 'leave' });
  history.replaceState(null, '', invite());
  get('room-input').value = '';
  reset(reason, true);
  get(reason ? 'match-mode' : 'create-room').focus();
}

function chooseDifficulty(mode) {
  if (!DIFFICULTIES.includes(mode) || seat === 1) return;
  difficulty = mode;
  if (session?.connected && state?.phase === 'lobby') send({ type: 'difficulty', difficulty });
}

function currentSettings() {
  return pendingSettings ?? state?.settings ?? (state ? DEFAULT_MATCH_SETTINGS : draftSettings);
}

function canEditMatchSettings() {
  return !session || (session.connected && state?.settings && state.phase === 'lobby' &&
    seat === state.hostSeat && !pendingSettings && !readyPending);
}

function chooseMatchSettings() {
  if (!canEditMatchSettings()) return;
  const settings = { mode: matchMode.value, durationMinutes: Number(matchDuration.value) };
  if (!MATCH_MODES.includes(settings.mode) || !VERSUS_DURATIONS.includes(settings.durationMinutes)) return;
  const current = currentSettings();
  if (settings.mode === current.mode && settings.durationMinutes === current.durationMinutes) return;
  draftSettings = settings;
  if (settings.mode === 'coop' && status === 'versusUnavailable') status = '';
  if (session && send({ type: 'settings', ...settings })) pendingSettings = settings;
  render();
}

function renderMatchSettings() {
  const { mode, durationMinutes } = currentSettings();
  matchMode.value = mode;
  matchDuration.value = String(durationMinutes);
  matchMode.disabled = matchDuration.disabled = !canEditMatchSettings();
  get('match-duration-row').hidden = mode !== 'versus';
}

function pilotLabel(index, names) {
  const name = names?.[index] ?? online.playerName(index);
  const ship = text(index === 0 ? 'blue' : 'red');
  if (!name) return ship;
  const otherName = names?.[1 - index] ?? online.playerName(1 - index);
  return name === otherName ? `${name} (${ship})` : name;
}

function setText(node, label) {
  if (node.textContent !== label) node.textContent = label;
}

function renderVersusHud() {
  if (versusHud.hidden) return;
  const seconds = Math.ceil(online.remainingMs / 1000);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (versusClock.textContent !== clock) {
    versusClock.setAttribute('aria-label', text('timeLeft', clock));
    versusClock.textContent = clock;
  }
  const kills = activeRound ? game.kills : noKills;
  versusKills.forEach((node, index) => {
    const label = `${text(index === 0 ? 'blueShort' : 'redShort')} ${kills[index]}`;
    if (node.textContent === label) return;
    node.setAttribute('aria-label', text('kills', pilotLabel(index), kills[index]));
    node.textContent = label;
  });
}

function renderVersusResult(round) {
  const title = round.reason === 'left' ? text('leftRound') :
    round.winner === null ? text('tie') : text('winner', pilotLabel(round.winner, round.playerNames));
  setText(get('versus-result-title'), title);
  const kills = round.kills ?? noKills;
  const totals = kills.map((count, index) => text('kills', pilotLabel(index, round.playerNames), count));
  setText(get('versus-result-totals'), totals.join('\n'));
}

function ready() {
  const me = state?.players[seat];
  if (!session?.connected || !me || readyPending || pendingSettings || !game?.loaded ||
      !state.players.every(player => player.connected)) return;
  if (state.phase === 'finished' && me.ready) return;
  if (!['lobby', 'finished'].includes(state.phase)) return;
  if (!me.ready) enterFullscreen();
  readyPending = send({ type: 'ready', input, ready: !me.ready, settingsRevision: state.settingsRevision });
  status = '';
  render();
}

function enterFullscreen() {
  if (!document.fullscreenEnabled || document.fullscreenElement || navigator.userActivation?.isActive === false) return;
  document.documentElement.requestFullscreen().catch(() => {});
}

function renderFullscreenButton() {
  const phase = state?.phase;
  fullscreenButton.hidden = !document.fullscreenEnabled || Boolean(document.fullscreenElement) ||
    (phase !== 'playing' && phase !== 'paused');
}

function render() {
  const joined = seat !== null && Boolean(state);
  const me = state?.players[seat];
  const phase = state?.phase ?? 'lobby';
  const inGame = phase === 'playing' || phase === 'paused';
  const paused = inGame && (phase === 'paused' || !session?.connected);
  const finished = phase === 'finished';
  const versus = state?.round?.mode === 'versus';
  const canReady = Boolean(game?.loaded && session?.connected && !readyPending && !pendingSettings &&
    state?.players.every(player => player.connected));
  get('room-entry').hidden = joined;
  get('room-info').hidden = !joined;
  get('leave-room').hidden = !joined;
  get('create-room').disabled = Boolean(session);
  get('join-room-button').disabled = Boolean(session);
  nameInput.disabled = Boolean(session && (!session.connected || me?.ready || phase !== 'lobby'));
  get('room-code').textContent = session?.code ?? '';
  let lobbyStatus = status;
  if (!lobbyStatus && phase === 'lobby' && state) {
    if (state.players.some(player => !player.connected)) lobbyStatus = 'waiting';
    else if (me?.ready) lobbyStatus = 'waitingReady';
  }
  setText(get('room-status'), text(lobbyStatus));
  get('exit-room').hidden = !inGame && !finished;
  renderFullscreenButton();
  get('online-pause').hidden = !paused;
  if (paused) get('online-pause').textContent = text(session?.connected ? 'paused' : 'reconnecting');
  renderMatchSettings();
  versusHud.hidden = !inGame || !versus;
  get('hud-score').hidden = versus;
  get('game-over-score').hidden = versus;
  get('versus-results').hidden = !finished || !versus;

  for (const button of accessButtons) {
    const selected = button.dataset.access === input;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = Boolean(session && (!session.connected || me?.ready || inGame));
  }
  for (const button of difficultyButtons) button.disabled = seat === 1 || inGame || Boolean(me?.ready);
  if (game) {
    difficulty = state?.difficulty ?? difficulty;
    game.setDifficulty(difficulty);
  }

  const readyButton = get('control-panel-start-button');
  readyButton.hidden = !joined;
  readyButton.disabled = !canReady || inGame;
  readyButton.textContent = text(!game?.loaded ? 'loading' : me?.ready ? 'cancel' : 'ready');
  get('continue-button').disabled = !canReady || Boolean(me?.ready);
  get('continue-button').textContent = text(me?.ready ? 'retryWaiting' : 'retry');
  if (finished) {
    const hint = state.round?.reason === 'idle' ? 'idleRound' : '';
    get('retry-hint').textContent = text(me?.ready ? 'retryWaiting' : hint);
  }

  pilotNames.forEach((badge, i) => {
    const nickname = online.playerName(i);
    for (const nameTag of [badge, gamePilotNames[i]]) {
      nameTag.hidden = !nickname;
      setText(nameTag, nickname);
    }
  });

  if (!game?.loaded || !state?.round) return;
  if (inGame && activeRound !== state.round.id) {
    if (state.hasFrame && !incomingFrame) return;
    activeRound = state.round.id;
    lastPublishedAt = 0;
    lastPublishedKills = 0;
    hostActed = false;
    game.start();
    if (incomingFrame) game.receive(incomingFrame, online.isHost);
    incomingFrame = null;
  }
  if (inGame) game.pause(paused);
  renderVersusHud();
  if (finished) {
    activeRound = null;
    incomingFrame = null;
    game.result(state.round.score);
    if (versus) renderVersusResult(state.round);
  }
}

async function copyRoom(kind) {
  const current = session;
  if (!current) return;
  const value = kind === 'code' ? current.code : invite(current.code).href;
  const copied = await navigator.clipboard?.writeText(value).then(() => true, () => false);
  if (session !== current) return;
  const fallback = get('room-share-value');
  fallback.hidden = Boolean(copied);
  if (!copied) {
    fallback.value = value;
    fallback.setAttribute('aria-label', text(kind));
    fallback.select();
  }
  status = copied ? 'copied' : 'manual';
  render();
}

for (const button of accessButtons) button.addEventListener('click', () => {
  if (!INPUT_MODES.includes(button.dataset.access)) return;
  input = button.dataset.access;
  localStorage.setItem('spaceAdventureCoopInput', input);
  if (session?.connected) send({ type: 'ready', input, ready: false, settingsRevision: state?.settingsRevision });
  render();
});
function saveName() {
  const name = cleanPlayerName(nameInput.value);
  nameInput.value = name;
  localStorage.setItem('spaceAdventureCoopName', name);
  if (session?.connected && state?.phase === 'lobby' && name !== online.playerName(seat)) send({ type: 'name', name });
}
nameInput.addEventListener('change', saveName);
matchMode.addEventListener('change', chooseMatchSettings);
matchDuration.addEventListener('change', chooseMatchSettings);
get('create-room').addEventListener('click', () => createRoom());
get('join-room').addEventListener('submit', event => {
  event.preventDefault();
  const code = get('room-input').value.trim().toUpperCase();
  if (ROOM_CODE.test(code)) connect(code);
  else { status = 'invalid'; render(); }
});
get('copy-room-code').addEventListener('click', () => copyRoom('code'));
get('copy-room-link').addEventListener('click', () => copyRoom('link'));
get('leave-room').addEventListener('click', () => leave());
get('exit-room').addEventListener('click', () => leave());
get('leave-multiplayer').addEventListener('click', event => {
  if (session && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) leave();
});
fullscreenButton.addEventListener('click', enterFullscreen);
document.addEventListener('fullscreenchange', renderFullscreenButton);

window.addEventListener('offline', () => socket?.close());
window.addEventListener('online', () => {
  if (!session || socket) return;
  clearTimeout(reconnectTimer);
  openSocket();
});
document.addEventListener('visibilitychange', () => {
  lastMessageAt = performance.now();
  pingSentAt = 0;
});
setInterval(() => {
  if (document.hidden || !session?.connected || socket?.readyState !== WebSocket.OPEN) return;
  const now = performance.now();
  if (pingSentAt) {
    if (now - pingSentAt >= PING_TIMEOUT_MS) socket.close();
  } else if (now - lastMessageAt >= PING_AFTER_MS) {
    pingSentAt = now;
    socket.send(ROOM_PING);
  }
}, 1000);
setInterval(renderVersusHud, 125);

await import(`../space-invaders-fruits/game.js${assetRevision}`);
render();
const initialCode = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
if (ROOM_CODE.test(initialCode)) {
  get('room-input').value = initialCode;
  if (sessionStorage.getItem(`spaceAdventureCoop.online.${initialCode}`)) connect(initialCode);
}
