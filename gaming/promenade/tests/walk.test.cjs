const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Run the same browser scripts with local stand-ins for Graph and the image CDN.
function player() {
  const context = vm.createContext({navigator: {}, innerWidth: 1440, devicePixelRatio: 1});
  for (const file of ['mapillary.js', 'transition.js']) {
    vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), context, {filename: file});
  }
  context.PhotoBuffer = vm.runInContext('PhotoBuffer', context);
  return context;
}

const metadata = id => ({id, thumb_2048_url: 'large/' + id, thumb_1024_url: 'small/' + id});
const tick = () => new Promise(resolve => setImmediate(resolve));

test('batches keep route order, limit concurrent downloads and release past frames', async () => {
  const app = player();
  const ids = Array.from({length: 15}, (_, i) => String(i + 1));
  const batches = [];
  let active = 0, peak = 0;
  app.graph = async (path, params) => {
    assert.equal(path, 'images');
    const batch = params.image_ids.split(',');
    batches.push(batch);
    return {data: batch.map(metadata).reverse()};
  };
  app.decodePhoto = async src => {
    peak = Math.max(peak, ++active);
    await tick();
    active--;
    return {src};
  };
  const buffer = new app.PhotoBuffer(ids, new AbortController().signal, false);
  for (let i = 0; i < ids.length; i++) {
    const photo = await buffer.take(i);
    assert.equal(photo.image.src, 'large/' + ids[i]);
    assert.ok(buffer.frames.size <= 6);
    assert.ok(!buffer.frames.has(i));
  }
  assert.equal(peak, 3);
  assert.deepEqual(batches.map(batch => batch.length), [6, 6, 3]);
  assert.deepEqual(batches.flat(), ids);
  assert.equal(buffer.frames.size, 0);
});

test('data saving limits the buffer, missing metadata falls back to a single lookup, exit stops loading', async () => {
  const app = player();
  app.navigator.connection = {saveData: true};
  const calls = [];
  app.graph = async path => {
    calls.push(path);
    return path === 'images' ? {data: [metadata('1'), metadata('3')]} : metadata(path);
  };
  app.decodePhoto = async src => ({src});
  const controller = new AbortController();
  const buffer = new app.PhotoBuffer(['1', '2', '3', '4'], controller.signal, false);
  await tick();
  assert.equal(buffer.frames.size, 3);
  assert.equal((await buffer.frames.get(1)).image.src, 'small/2');
  assert.deepEqual(calls, ['images', '2']);
  controller.abort();
  await assert.rejects(buffer.take(0), {name: 'AbortError'});
});

test('a failed photo can be retried without skipping forward', async () => {
  const app = player();
  app.graph = async path => path === 'images' ? {data: ['1', '2', '3'].map(metadata)} : metadata(path);
  let offline = true;
  app.decodePhoto = async src => {
    if (offline && src === 'large/2') throw new Error('missing');
    return {src};
  };
  const buffer = new app.PhotoBuffer(['1', '2', '3'], new AbortController().signal, false);
  await buffer.take(0);
  await assert.rejects(buffer.take(1), /missing/);
  offline = false;
  assert.equal((await buffer.take(1)).id, '2');
  assert.equal((await buffer.take(2)).id, '3');
});

test('walk alignment recovers a known shift and zoom and ignores featureless frames', () => {
  const {matchPhotos, width, height} = vm.runInContext(
    '({matchPhotos, width: sampleWidth, height: sampleHeight})', player());
  function view(dx, dy, zoom) {
    return Uint8Array.from({length: width * height}, (_, i) => {
      const x = (i % width - (width - 1) / 2 - dx) / zoom;
      const y = (Math.floor(i / width) - (height - 1) / 2 - dy) / zoom;
      return 125 + 50 * Math.sin(x / 4) + 55 * Math.cos(y / 3 + x / 5);
    });
  }
  const first = view(0, 0, 1);
  const match = matchPhotos(first, view(3, -2, 1.08));
  assert.ok(Math.abs(match.x * width - 3) < .6);
  assert.ok(Math.abs(match.y * height + 2) < .6);
  assert.ok(Math.abs(match.zoom - 1.08) < .02);
  const blank = new Uint8Array(first.length);
  assert.equal(matchPhotos(blank, blank), null);
  assert.equal(matchPhotos(first, null), null);
});
