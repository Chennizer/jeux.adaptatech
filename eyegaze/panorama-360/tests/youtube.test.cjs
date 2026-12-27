const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function viewer(autoStart = true) {
  const player = {
    muted: true,
    volume: 35,
    isMuted() { return this.muted; },
    loadVideoById(id) { this.loaded = id; },
    mute() { this.muted = true; },
    unMute() { this.muted = false; },
    setVolume(value) { this.volume = value; },
    getVolume() { return this.volume; },
    getPlayerState() { return this.status; },
    heading: 3,
    pitch: 0,
    getSphericalProperties() { return {yaw: this.heading, pitch: this.pitch}; },
    setSphericalProperties(props) {
      assert.equal(props.enableOrientationSensor, false);
      this.heading = props.yaw ?? this.heading;
      this.pitch = props.pitch ?? this.pitch;
    },
    playVideo() { this.status = 1; this.events.onStateChange({data: 1}); },
    pauseVideo() { this.status = 2; this.events.onStateChange({data: 2}); },
    destroy() { this.destroyed = true; }
  };
  const timers = new Set();
  const app = vm.createContext({
    URL,
    location: {origin: 'https://example.com'},
    document: {createElement: () => ({})},
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    YT: {
      PlayerState: {PLAYING: 1, PAUSED: 2, ENDED: 0},
      Player: function(element, options) {
        player.events = options.events;
        player.vars = options.playerVars;
        player.host = options.host;
        return player;
      }
    }
  });
  vm.runInContext(readFileSync(join(__dirname, '..', 'youtube.js'), 'utf8'), app);
  const updates = [];
  const view = app.videoView({replaceChildren() {}}, {
    prepared() { if (autoStart) view.start('sPyAQQklc1s'); },
    sound(enabled) { player.soundShown = enabled; },
    ready() { updates.push('ready'); },
    state(playing) { updates.push(playing); },
    fail(error) { updates.push(error.message); }
  });
  return {app, view, timers, player, updates};
}

test('keep photo and video sources separate and offer only the two curated video collections', () => {
  const videoDir = join(__dirname, '..', '..', 'videos-360');
  const videos = readFileSync(join(videoDir, 'index.html'), 'utf8');
  const photos = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  assert.doesNotMatch(photos, /youtube\.js|id="play"/);
  assert.doesNotMatch(videos, /mapillary\.js|id="photo"|<input(?![^>]*type="range")/);
  assert.doesNotMatch(photos + videos, /type="file"|video-link|local-video\.js/);
  const cards = [...videos.matchAll(/<button [^>]*data-id="([^"]+)"[^>]*data-place="([^"]+)"[^>]*>\s*<img src="([^"]+)"/g)];
  assert.equal(cards.length, 12);
  assert.equal((videos.match(/data-group="adventure" data-id=/g) || []).length, 6);
  assert.equal(new Set(cards.map(card => card[1])).size, cards.length);
  const adventures = [...videos.matchAll(/data-group="adventure" data-id="([^"]+)"/g)];
  assert.deepEqual(adventures.map(match => match[1]), [
    '53PvDEkgbno', 'V5rJVPSSoFs', '89JMIs4Hu5k', '-xNN-bJQ4vI', 'Au5ro1NOnhI', 'hEdzv7D4CbQ'
  ]);
  assert.match(videos, /<button type="button" data-id="G5Y_X9VeNrw"/);
  for (const [, id, , poster] of cards) {
    assert.match(id, /^[\w-]{11}$/);
    if (poster.startsWith('https:')) {
      assert.equal(poster, 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg');
      continue;
    }
    assert.match(readFileSync(join(videoDir, poster), 'utf8'), /<svg/);
  }
});

test('keep playback, keyboard and fullscreen controls on the gaze page', () => {
  const {player} = viewer();
  assert.equal(player.vars.controls, 0);
  assert.equal(player.vars.disablekb, 1);
  assert.equal(player.vars.fs, 0);
  assert.equal(player.vars.playsinline, 1);
});

test('turn right through zero, respect a manual drag, resume and release the iframe', () => {
  const {view, player, updates, timers} = viewer();
  player.events.onReady();
  assert.deepEqual(updates, [true, 'ready']);
  view.startTurn();
  view.turn(5);
  assert.equal(player.heading, 358);
  player.heading = 355;
  view.startTurn();
  view.turn(-10);
  assert.equal(player.heading, 5);
  player.pauseVideo();
  assert.equal(updates.at(-1), false);
  view.play();
  assert.equal(player.status, 1);
  view.dispose();
  assert.equal(player.destroyed, true);
  assert.equal(timers.size, 0);
  player.events.onError({data: 150});
  assert.equal(updates.at(-1), true);
});

test('allow delayed spherical metadata and stop polling when paused', () => {
  const {player, timers, updates} = viewer();
  player.getSphericalProperties = () => ({});
  player.events.onReady();
  assert.equal(timers.size, 2); // Audio verification and spherical metadata.
  player.pauseVideo();
  assert.equal(timers.size, 0);
  player.getSphericalProperties = () => ({yaw: 0});
  player.playVideo();
  assert.equal(updates.at(-1), 'ready');
});

test('distinguish unsupported rotation and an embed denied by the owner', () => {
  const {player, timers, updates} = viewer();
  player.getSphericalProperties = () => ({});
  player.events.onReady();
  for (let i = 0; i < 35 && timers.size; i++) {
    const next = timers.values().next().value;
    timers.delete(next);
    next();
  }
  assert.equal(updates.at(-1), 'not360');
  const other = viewer();
  other.player.events.onError({data: 150});
  assert.equal(other.updates.at(-1), 'embed');
});

test('look up and down from the current pitch without flipping over the poles', () => {
  const {view, player} = viewer();
  player.events.onReady();
  player.pitch = 30;
  view.startTurn();
  view.turn(0, 5);
  assert.equal(player.pitch, 35);
  assert.equal(player.heading, 3);
  view.turn(0, 65);
  assert.equal(player.pitch, 90);
  view.turn(12);
  assert.equal(player.pitch, 90);
  assert.equal(player.heading, 351);
  view.turn(0, -200);
  assert.equal(player.pitch, -90);
  view.turn(0, 5);
  assert.equal(player.pitch, -85);
});

test('show Play at the end without flashing a button during buffering', () => {
  const {view, player, updates} = viewer();
  player.events.onReady();
  player.events.onStateChange({data: 3});
  assert.deepEqual(updates, [true, 'ready']);
  player.events.onStateChange({data: 0});
  assert.equal(updates.at(-1), false);
  view.play();
  assert.equal(updates.at(-1), true);
});

test('start with sound, preserve volume and keep manual mute across replay', () => {
  const {view, player} = viewer();
  player.events.onReady();
  assert.equal(player.muted, false);
  assert.equal(player.soundShown, true);
  assert.equal(player.volume, 35);
  view.toggleSound();
  view.play();
  assert.equal(player.muted, true);
  assert.equal(player.soundShown, false);
  view.toggleSound();
  assert.equal(player.muted, false);
  const silent = viewer();
  silent.player.volume = 0;
  silent.player.events.onReady();
  assert.equal(silent.player.volume, 50);
});

test('prepare without playback, then start the selected video synchronously', () => {
  const {view, player} = viewer(false);
  player.events.onReady();
  assert.equal(player.host, 'https://www.youtube-nocookie.com');
  assert.equal(player.status, undefined);
  assert.equal(player.loaded, undefined);
  view.start('53PvDEkgbno');
  assert.equal(player.loaded, '53PvDEkgbno');
  assert.equal(player.muted, false);
  assert.equal(player.status, 1);
});

test('blocked playback waits for Play and never retries muted', () => {
  const {view, player, updates} = viewer();
  const play = player.playVideo;
  let attempts = 0;
  player.playVideo = () => {
    attempts++;
    player.events.onAutoplayBlocked();
  };
  player.events.onReady();
  assert.equal(attempts, 1);
  assert.equal(player.muted, false);
  assert.equal(updates.at(-1), false);
  player.playVideo = play;
  player.muted = true;
  view.play();
  assert.equal(player.muted, false);
  assert.equal(player.status, 1);
});

test('recover from mute restored after loading and pause if unmute is denied', () => {
  const {view, player, timers, updates} = viewer();
  function tick() {
    const fn = timers.values().next().value;
    timers.delete(fn);
    fn();
  }
  player.events.onReady();
  player.muted = true;
  tick();
  assert.equal(player.muted, false);
  player.muted = true;
  tick();
  assert.equal(player.status, 2);
  assert.equal(player.soundShown, false);
  assert.equal(updates.at(-1), false);
  view.toggleSound();
  assert.equal(player.muted, false);
  assert.equal(player.status, 1);
  view.dispose();
  assert.equal(timers.size, 0);
});
