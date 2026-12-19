const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function localPlayer() {
  const events = [];
  const file = {};
  const video = {
    readyState: 2,
    async play() { this.paused = false; this.onplaying?.(); },
    pause() { this.paused = true; this.onpause?.(); },
    removeAttribute(name) { delete this[name]; },
    load() {},
    requestVideoFrameCallback(fn) { this.frame = fn; return 1; },
    cancelVideoFrameCallback() { this.frame = null; }
  };
  const app = vm.createContext({
    document: {createElement: () => video},
    URL: {
      createObjectURL(input) { assert.equal(input, file); return 'blob:local'; },
      revokeObjectURL(url) { events.push(url); }
    },
    wrap: x => x - Math.floor(x),
    panoramaView(container, x, y, layout) {
      events.push([x, y, layout]);
      return {
        show() { events.push('show'); },
        refresh() { events.push('frame'); },
        dispose() { events.push('dispose'); }
      };
    }
  });
  vm.runInContext(readFileSync(join(__dirname, '..', 'local-video.js'), 'utf8'), app);
  const player = app.localVideoView({firstChild: {}}, file, 'eac', -90, {
    ready() { events.push('ready'); },
    state(playing) { events.push(playing); },
    fail(error) { events.push(error.message); }
  });
  return {video, player, events};
}

test('local video uses the selected projection, refreshes frames and releases the blob', () => {
  const {player, video, events} = localPlayer();
  video.frame();
  video.frame();
  assert.deepEqual(events, [[.25, .5, 'eac'], true, 'show', 'ready', 'frame']);
  player.toggle();
  assert.equal(video.frame, null);
  player.toggle();
  assert.ok(video.frame);
  player.dispose();
  assert.equal(video.frame, null);
  assert.equal(video.src, undefined);
  assert.deepEqual(events.slice(-4), [false, true, 'blob:local', 'dispose']);
});

test('closing the viewer during startup cancels decoding and detaches errors', () => {
  const {player, video, events} = localPlayer();
  video.onerror();
  assert.equal(events.at(-1), 'file');
  player.dispose();
  assert.equal(video.onerror, null);
  assert.equal(video.onloadeddata, null);
  assert.equal(video.paused, true);
});
