(() => {
  const player = $('player');
  const action = $('actionButton');
  const other = $('otherButton');
  const story = $('storyPage');
  const message = $('messagePage');
  const host = $('gameHost');
  const image = $('illustration');
  const caption = $('caption');
  const video = $('movie');
  const voice = new Audio();
  const music = new Audio();
  const pictures = '../../images/samuraikata/';
  const chapters = [
    1, 2, 3, 'cherry', 5, 6, 7, 'meditation', 9, 10, 11, 'lamp'
  ];
  const hasMovie = new Set([1, 3, 5, 7, 9, 11]);
  const brush = $('brushPrompt');
  const backTarget = $('previousButton');
  const statLabels = {cherry: 'flowers', meditation: 'impacts', lamp: 'lanterns'};
  let route, index, config, score, track;
  let task, advance, playingMedia, paused, handsFree, narrated;
  let api, activeGame, selectedSide, scanTime, lastState, closing;
  let tickId, lastFrame, idle;
  let held = null, lastUp = -Infinity;

  const current = () => route[index];
  const isAuto = () => handsFree || config.access === 'auto';
  const after = (ms, run) => { task = {ms, run}; };
  const next = () => openPage(index + 1);
  const previous = () => openPage(Math.max(0, index - 1));
  const key = which => keyName(config[which]);
  const gameStep = () => player.dataset.page === 'game' && !!api;

  function showPrompt(name, ready, text, which = 'primary', second = '') {
    const id = [name, ready, text, which, second, isAuto()].join('|');
    if (id === lastState) return;
    const wasReady = action.dataset.ready === 'true';
    const changed = action.dataset.action !== name;
    lastState = id;
    action.dataset.ready = String(ready);
    action.dataset.action = name;
    action.dataset.which = which;
    action.setAttribute('aria-disabled', String(!ready));
    $('actionText').textContent = text;
    $('keyCap').hidden = !ready || isAuto();
    $('keyCap').textContent = key(which);
    if (!story.hidden) {
      // Keep the text visible for silent reading or if recorded narration failed.
      brush.hidden = name !== 'paint' || !narrated;
      caption.classList.toggle('advanceable', ready);
      caption.classList.toggle('concealed', !brush.hidden || name === 'wait' || name === 'watching');
    }
    other.hidden = !second;
    if (second) {
      other.querySelector('span').textContent = second;
      other.querySelector('kbd').textContent = key('secondary');
    }
    if (ready && (changed || !wasReady) && name !== 'release' && !isAuto()) cue();
    if (ready && !isAuto()) {
      const hint = message.hidden ? '' : [$('messageTitle').textContent,
        ...[...$('instructions').children].map(p => p.textContent.trim().replace(/[.!]$/, ''))].join('. ') + '. ';
      const announceKey = name === 'continueStory' || (config.access === 'dual' && gameStep());
      const keys = second ? key(which) + ', ' + text + '. ' + key('secondary') + ', ' + second :
        (announceKey ? key(which) + ', ' : '') + text;
      speak(hint + keys);
    } else if (!ready) silencePrompt();
  }

  function prompt(name, fn, text = t(name)) {
    advance = fn;
    idle = 0;
    showPrompt(name, !!fn, text);
  }

  // Time only passes while the player is active. The same clock controls
  // transitions, optional assistance and scanning, independent of frame rate.
  function tick(now) {
    tickId = requestAnimationFrame(tick);
    const elapsed = Math.min(500, Math.max(0, now - lastFrame));
    lastFrame = now;
    if (paused) return;
    if (task) {
      task.ms -= elapsed;
      if (task.readingTime) followCaption(1 - task.ms / task.readingTime);
      if (task.ms <= 0) {
        const run = task.run;
        task = null;
        run();
        return;
      }
    }
    if (gameStep()) updateGame(elapsed);
    if (action.dataset.ready !== 'true') { idle = 0; return; }
    if (player.dataset.page === 'conclusion') return;
    const delay = isAuto() ? (gameStep() ? 1500 : player.dataset.page === 'instruction' ? 6500 : 2400) : config.helpMs;
    if (delay && (idle += elapsed) >= delay) {
      idle = 0;
      activate('primary', true);
    }
  }

  function playMusic() {
    if (!config.music || config.muted || paused || !isPlaying()) return;
    music.volume = .18;
    music.src = '../../songs/samurai/samuraisong' + track + '.mp3';
    track = track === 7 ? 4 : track + 1;
    music.play().catch(() => {});
  }
  music.onended = playMusic;

  function stopMedia() {
    const media = playingMedia;
    if (!media) return;
    playingMedia = null;
    media.onended = media.onerror = media.ontimeupdate = null;
    media.pause();
    media.removeAttribute('src');
    media.load();
    video.hidden = true;
  }

  // Never truncate long recordings. Restart the watchdog only when media time
  // advances. Missing files, autoplay restrictions and stalled decoders all
  // leave a usable caption and a route forward.
  function playMedia(media, src, done) {
    stopMedia();
    playingMedia = media;
    let lastPosition = 0;
    const finish = success => {
      if (media.onended !== ended) return;
      task = null;
      stopMedia();
      if (paused) after(0, () => done(success));
      else done(success);
    };
    const ended = () => finish(true);
    const watch = () => after(8500, () => finish(false));
    media.onended = ended;
    media.onerror = () => finish(false);
    media.ontimeupdate = () => {
      if (paused || media.currentTime <= lastPosition) return;
      lastPosition = media.currentTime;
      if (media === voice && media.duration) followCaption(media.currentTime / media.duration);
      watch();
    };
    media.muted = config.muted;
    media.src = src;
    watch();
    media.play().catch(() => { if (!paused) finish(false); });
  }

  function displayCaption(text) {
    caption.textContent = text;
    caption.scrollTop = 0;
  }

  // At large zoom, follow a long passage a page at a time. Leave one line
  // of overlap to make it easy to find the next line, even in reduced motion.
  function followCaption(fraction) {
    const total = caption.scrollHeight;
    const height = caption.clientHeight;
    if (!height || total <= height + 1) return;
    const step = Math.max(height / 2, height - 48);
    const top = Math.floor(fraction * total / step) * step;
    if (top > caption.scrollTop) caption.scrollTop = top;
  }

  function read(part, done) {
    const suffix = lang === 'ja' ? 'jp' : lang;
    function textOnly() {
      if (isAuto()) {
        prompt('reading', null);
        const duration = Math.max(3800, caption.textContent.length * (lang === 'ja' ? 190 : 65));
        after(duration, () => done(false));
        task.readingTime = duration;
      } else if (caption.scrollTop + caption.clientHeight + 1 < caption.scrollHeight) {
        prompt('next', () => {
          caption.scrollTop += Math.max(48, caption.clientHeight - 48);
          textOnly();
        });
      } else done(false);
    }
    if (config.muted) return textOnly();
    prompt('listen', null);
    playMedia(voice, '../../narration/samurai/scene' + current() + 'p' + part + suffix + '.mp3',
      ok => {
        if (part === 1) narrated = ok;
        if (!ok) return textOnly();
        followCaption(1);
        done(true);
      });
  }

  // Each scene boundary needs its own press, including the return from a challenge.
  function continueStory() {
    const upcoming = route[index + 1];
    if (isAuto() || !upcoming) return next();
    prompt('continueStory', next, t(games.includes(upcoming) ? 'toChallenge' : 'continueStory'));
  }

  function startScene(number) {
    const [first, second] = storyTextParts[lang]['scene' + number];
    const guided = config.mode === 'story' || isAuto() || config.muted;
    const count = route.slice(0, index + 1).filter(page => typeof page === 'number').length;
    $('progress').textContent = t('scene') + ' ' + count + ' / 9';
    narrated = false;
    image.classList.remove('colored');
    image.src = pictures + 'scene' + number + (number === 3 ? '.jpeg' : '.jpg');
    displayCaption(first);
    function movie() {
      prompt('watching', null);
      video.hidden = false;
      video.volume = .35;
      playMedia(video, '../../animations/samurai/scene' + number + '.mp4', continueStory);
    }
    function afterReading(heardNarration) {
      if (!hasMovie.has(number) || config.reducedMotion) return continueStory();
      // Give silent readers time to finish before the video covers the caption.
      if (!heardNarration && !isAuto()) prompt('playVideo', movie);
      else movie();
    }
    function color() {
      image.classList.add('colored');
      prompt('wait', null);
      after(config.reducedMotion ? 300 : 4950, () => {
        displayCaption(second);
        const finish = () => read(2, afterReading);
        if (guided || isAuto()) finish();
        else prompt('more', finish);
      });
    }
    const begin = () => read(1, () => prompt('paint', color));
    if (guided) begin();
    else prompt('read', begin);
  }

  function gameInstructions(game) {
    const {access, mode, chargeMode, timing} = config;
    const dual = access === 'dual';
    let hint;
    if (game === 'cherry') {
      hint = t(dual ? 'sidesHint' : scanMode() ? 'chooseHint' : 'cutHint');
      if (timing && mode === 'samurai') hint += ' ' + t('timedHint');
    } else if (game === 'meditation') {
      hint = t(dual ? 'dualMoonHint' : chargeMode + 'Hint');
    } else {
      hint = t(dual ? 'dualLampHint' : scanMode() ? 'scanLampHint' : mode === 'story' ? 'lampHint' : 'doubleHint');
    }
    if (scanMode() && game !== 'meditation') hint += ' ' + t(access + 'Hint');
    return isAuto() ? t('autoHint') : hint;
  }

  function showMessage(title, lines) {
    message.scrollTop = 0;
    $('messageTitle').textContent = title;
    $('instructions').replaceChildren(...lines.map(line => {
      const p = document.createElement('p');
      if (typeof line === 'string') p.textContent = line;
      else {
        const label = document.createElement('strong');
        label.textContent = line.label;
        p.append(label, ' · ' + line.value);
      }
      return p;
    }));
  }

  function intro(game) {
    $('progress').textContent = t('training') + ' ' + (games.indexOf(game) + 1) + ' / 3';
    showMessage(t(game + 'Title'), [
      gameInstructions(game), t('goal') + ' · ' + config[game]
    ]);
    prompt('startGame', () => startGame(game));
  }

  function startGame(game) {
    message.hidden = true;
    backTarget.hidden = true;
    action.removeAttribute('aria-describedby');
    host.hidden = false;
    player.dataset.page = 'game';
    selectedSide = 'primary';
    scanTime = 0;
    closing = false;
    activeGame = game;
    prompt('loading', null);
    host.replaceChildren($(game === 'lamp' ? 'lampTemplate' : 'canvasTemplate').content.cloneNode(true));
    try {
      api = game === 'cherry' ? createCherry() : game === 'meditation' ? createMoon() : createLanterns();
      window.storyGameApi = api;
      api.start({...config, goal: config[game], lang, cue});
      updateGame(0);
    } catch (error) {
      console.error(error);
      stopGame();
      message.hidden = false;
      host.hidden = true;
      player.dataset.page = 'instruction';
      backTarget.hidden = !index;
      showMessage(t(game + 'Title'), [t('unavailable')]);
      prompt('next', next);
    }
  }

  function cycleSide() {
    selectedSide = selectedSide === 'primary' ? 'secondary' : 'primary';
    api.highlight(selectedSide);
    scanTime = 0;
    cue(false);
  }

  function updateGame(dt) {
    if (closing) return;
    const goal = config[activeGame];
    const progress = api.getProgress();
    const tally = progress + ' / ' + goal;
    if ($('progress').textContent !== tally) {
      $('progress').textContent = tally;
      $('status').textContent = t(statLabels[activeGame]) + ' ' + tally;
      score[activeGame] = Math.max(score[activeGame], progress);
      idle = 0;
    }
    if (progress >= goal) {
      closing = true;
      prompt('complete', null);
      after(activeGame === 'lamp' && !config.reducedMotion ? 3300 : 1800, continueStory);
      return;
    }
    const s = api.getState();
    if (!s.ready) {
      showPrompt('wait', false, t('wait'));
      return;
    }
    const dual = config.access === 'dual';
    const manual = config.access === 'step';
    const step = manual && (s.sides || s.action === 'chooseLamp');
    let text, second = step ? t('cycle') : '';
    if (s.sides) {
      if (config.access === 'scan' && (scanTime += dt) >= config.scanMs) cycleSide();
      text = t(selectedSide === 'primary' ? 'left' : 'right');
      if (dual) second = t('right');
    } else {
      const label = {
        timing: 'timingNow', fire: 'launch', repeat: 'repeatCharge', release: 'letGo',
        hold: s.held && config.chargeMode === 'hold' ? 'keepHolding' : 'holdCharge',
        charge: dual ? 'charge' : 'launch'
      }[s.action] || s.action;
      text = t(label);
      if (s.slot && scanMode()) text += ' · ' + s.slot;
      if (s.action === 'repeat') text += ' · ' + (s.taps + 1) + '/3';
    }
    const which = dual && ['free','fire'].includes(s.action) ? 'secondary' : 'primary';
    showPrompt(s.action, true, text, which, second);
  }

  function stopGame() {
    api?.stop();
    api = window.storyGameApi = null;
    host.replaceChildren();
    activeGame = null;
  }
  function cleanPage() {
    silencePrompt();
    task = advance = null;
    stopMedia();
    stopGame();
    lastState = '';
    idle = 0;
  }
  function openPage(pageIndex) {
    cleanPage();
    index = pageIndex;
    const page = current();
    const isScene = typeof page === 'number';
    story.hidden = !isScene;
    message.hidden = isScene;
    if (isScene) action.removeAttribute('aria-describedby');
    else action.setAttribute('aria-describedby', 'messageTitle instructions');
    host.hidden = true;
    $('pauseButton').hidden = !page;
    backTarget.hidden = !index;
    $('progress').hidden = !page;
    delete player.dataset.scene;
    delete player.dataset.game;
    if (isScene) {
      player.dataset.page = 'story';
      player.dataset.scene = page;
      startScene(page);
      if (!config.reducedMotion) story.animate?.([{opacity:0}, {opacity:1}], 750);
    } else if (page) {
      player.dataset.page = 'instruction';
      player.dataset.game = page;
      intro(page);
    } else {
      player.dataset.page = 'conclusion';
      const results = games.filter(g => route.includes(g)).map(g => ({label: t(statLabels[g]), value: score[g]}));
      showMessage(t(route.length > 1 ? 'finished' : 'complete'), results);
      prompt('home', home);
    }
    action.focus({preventScroll:true});
  }

  const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  let ownsFullscreen = false;

  // Request directly from the start gesture, without delaying audio or play.
  async function enterFullscreen() {
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request || fullscreenElement()) return;
    try {
      await request.call(root);
      ownsFullscreen = true;
      if (!isPlaying()) leaveFullscreen();
    } catch { /* Embedded browsers can restrict fullscreen. Keep playing. */ }
  }

  async function leaveFullscreen() {
    if (!ownsFullscreen) return;
    ownsFullscreen = false;
    if (fullscreenElement() !== document.documentElement) return;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try { await exit?.call(document); } catch { /* The browser may already be exiting. */ }
  }

  function start() {
    if (isPlaying()) return;
    unlockSound();
    config = {...settings};
    route = config.activity === 'full' ? chapters : [config.activity];
    score = {cherry:0, meditation:0, lamp:0};
    handsFree = paused = false;
    track = 4;
    $('landing').hidden = true;
    player.hidden = false;
    enterFullscreen();
    resetScan();
    playMusic();
    openPage(0);
    lastFrame = performance.now();
    tickId = requestAnimationFrame(tick);
  }
  function home() {
    cancelAnimationFrame(tickId);
    music.pause();
    cleanPage();
    player.hidden = true;
    leaveFullscreen();
    $('landing').hidden = false;
    $('startJourneyButton').focus({preventScroll:true});
    resetScan();
  }

  function activate(which, assisted = false) {
    if (paused || !isPlaying() || action.dataset.ready !== 'true') return;
    idle = 0;
    if (!gameStep() || closing) {
      const run = advance;
      advance = null;
      run?.();
      return;
    }
    if (assisted) api.assist();
    else if (activeGame === 'cherry' && scanMode()) {
      if (which === 'secondary' && config.access === 'step') cycleSide();
      else { api.press(selectedSide); scanTime = 0; }
    } else api.press(which);
    updateGame(0);
  }

  function pause() {
    if (!isPlaying() || paused || !current()) return;
    paused = true;
    silencePrompt();
    playingMedia?.pause();
    music.pause();
    api?.pause(true);
    held = null;
    $('back').hidden = !index && !gameStep();
    $('replay').hidden = player.dataset.page !== 'story';
    $('autoPlay').hidden = isAuto();
    $('assist').hidden = action.dataset.ready !== 'true';
    $('assist').textContent = t('assist');
    showDialog('pauseDialog');
  }
  function unpause(fn) {
    if (!paused) return;
    silencePrompt();
    $('pauseDialog').close();
    paused = false;
    idle = 0;
    lastFrame = performance.now();
    if (fn === home) return home();
    if (isAuto() && advance) showPrompt(action.dataset.action, true, $('actionText').textContent);
    if (fn && fn !== assistOnce) fn();
    else {
      api?.pause(false);
      if (playingMedia) {
        const media = playingMedia, failed = media.onerror;
        media.play().catch(() => { if (!paused) failed?.(); });
      }
      if (fn === assistOnce) assistOnce();
    }
    if (config.music && !config.muted) music.play().catch(() => {});
    action.focus({preventScroll:true});
  }
  const assistOnce = () => activate('primary', true);
  backTarget.onclick = event => {
    event.stopPropagation();
    previous();
  };
  $('pauseButton').onclick = pause;
  $('pauseDialog').oncancel = e => { e.preventDefault(); unpause(); };
  $('resume').onclick = () => unpause();
  $('back').onclick = () => unpause(gameStep() ? () => openPage(index) : previous);
  $('replay').onclick = () => unpause(() => openPage(index));
  $('skip').onclick = () => unpause(next);
  $('quit').onclick = () => unpause(home);
  $('assist').onclick = () => unpause(assistOnce);
  $('autoPlay').onclick = () => { handsFree = true; unpause(); };
  $('startJourneyButton').onclick = start;

  // Keep a physical press attached to the game where it started. A held
  // switch and the browser's synthetic click must never activate the next cue.
  function down(source, which) {
    if (held || paused || performance.now() - lastUp < config.delayMs) return;
    if (action.dataset.ready !== 'true') return;
    held = {source, which, api};
    activate(which);
  }
  function up(source) {
    if (!held || held.source !== source) return;
    const press = held;
    held = null;
    lastUp = performance.now();
    if (press.api && press.api === api) {
      api.release(press.which);
      updateGame(0);
    }
  }
  function physicalKey(event) {
    return event.code && event.code !== 'Unidentified' ? event.code :
      event.key === ' ' ? 'Space' : event.key.length === 1 ? 'Key' + event.key.toUpperCase() : event.key;
  }
  document.addEventListener('keydown', event => {
    const code = physicalKey(event);
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (code === 'Tab') {
      keyboardNav = true;
      clearInterval(scanTimer);
      scanned?.classList.remove('scanned');
      scanned = null;
      return;
    }
    if ($('keyDialog').open) {
      if (code === 'Escape') return;
      event.preventDefault();
      if (event.repeat) return;
      const which = $('keyDialog').dataset.binding;
      const otherKey = which === 'primary' ? 'secondary' : 'primary';
      if (code === settings[otherKey] && which === 'primary' && !['dual','step'].includes(settings.access)) {
        settings.secondary = settings.primary;
      }
      if (code === settings[otherKey] || /^(Shift|Control|Alt|Meta|CapsLock|Unidentified)/.test(code)) {
        $('bindingError').textContent = t('conflict');
        return;
      }
      settings[which] = code;
      refresh();
      $('keyDialog').close();
      return;
    }
    if (!dialog() && isPlaying() && code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) pause();
      return;
    }
    const second = code === settings.secondary && ['dual', 'step'].includes(settings.access);
    const standard = ['Space','Enter','NumpadEnter'].includes(code);
    if (!second && code !== settings.primary && !standard) return;
    if (event.repeat) { event.preventDefault(); return; }
    unlockSound();
    if (!isPlaying() || dialog()) {
      if (scanned && scanMode()) {
        event.preventDefault();
        if (second && settings.access === 'step') moveScan();
        else selectChoice(scanned);
      } else if (!dialog() && (!keyboardNav || !standard)) {
        event.preventDefault();
        start();
      } else if (dialog() && !standard) {
        event.preventDefault();
        const focused = document.activeElement;
        if (focused.matches('button,input')) focused.click();
        else if (focused.tagName === 'SELECT') selectChoice(focused);
        else if (paused) unpause();
      }
      return;
    }
    if (keyboardNav && [other, backTarget, $('pauseButton')].includes(document.activeElement)) {
      if (!standard) {
        event.preventDefault();
        document.activeElement.click();
      }
      return;
    }
    event.preventDefault();
    down(code, second ? 'secondary' : 'primary');
  });
  document.addEventListener('keyup', event => up(physicalKey(event)));

  function pointerSide(event) {
    if (event.target.closest('#otherButton')) return 'secondary';
    if (event.target.closest('#actionButton')) return action.dataset.which;
    if (config.access === 'dual' && activeGame === 'cherry' && event.clientX >= innerWidth / 2) return 'secondary';
    return action.dataset.which;
  }
  // A release can generate a click after the next prompt has already appeared.
  // Decide whether to use that click when the press begins.
  let ignorePointerClick = false;
  document.addEventListener('pointerdown', () => { keyboardNav = false; });
  player.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('#pauseButton, #previousButton') || paused) return;
    const holdToCharge = !closing && activeGame === 'meditation' &&
      ['hold','release'].includes(config.chargeMode) && config.access !== 'dual';
    ignorePointerClick = holdToCharge || action.dataset.ready !== 'true';
    if (holdToCharge) {
      e.preventDefault();
      player.setPointerCapture(e.pointerId);
      down(e.pointerId, pointerSide(e));
    }
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    player.addEventListener(name, e => up(e.pointerId));
  }
  player.addEventListener('click', e => {
    if (e.target.closest('#pauseButton, #previousButton') || paused) return;
    // detail 0 is the activation generated by an assistive technology or keyboard.
    if (e.detail && ignorePointerClick) return;
    down('click', pointerSide(e));
    up('click');
  });
  $('landing').addEventListener('click', e => {
    if (!e.target.closest('button') && !scanMode()) start();
  });
  window.addEventListener('blur', () => { if (held) up(held.source); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
})();
