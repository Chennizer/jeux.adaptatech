const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Run the same browser scripts with local stand-ins for Graph and the image CDN.
function player() {
  const context = vm.createContext({navigator: {}, innerWidth: 1440, innerHeight: 900,
    devicePixelRatio: 1, AbortController, AbortSignal});
  for (const file of ['mapillary.js', 'transition.js']) {
    vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), context, {filename: file});
  }
  context.PhotoBuffer = vm.runInContext('PhotoBuffer', context);
  return context;
}

const metadata = id => ({id, thumb_2048_url: 'large/' + id, thumb_1024_url: 'small/' + id});
const tick = () => new Promise(resolve => setImmediate(resolve));

test('a fixed view near the panorama seam wraps without a blank edge', () => {
  const app = player();
  const draws = [];
  const photo = {naturalWidth: 2048, naturalHeight: 1024};
  const context = {drawImage: (image, x, y) => draws.push([x, y])};
  app.document = {createElement: () => ({getContext: () => context})};
  const frame = app.fixedView(photo, {x: '0.9292855754598777', y: '0.5'});
  assert.equal(frame.width, 512);
  assert.equal(draws.length, 2);
  assert.equal(draws[0][0] + photo.naturalWidth, draws[1][0]);
  assert.ok(draws[1][0] > 0 && draws[1][0] < frame.width);
  assert.equal(draws[0][1], draws[1][1]);
  draws.length = 0;
  app.fixedView(photo);
  assert.deepEqual(draws, [[-768, -298]]);
});

test('a panoramic walk upgrades the current crop and one ahead without delaying a step', async () => {
  const app = player();
  const ids = ['803335529473093', '2', '3'];
  const pending = new Map();
  app.document = {createElement: () => ({getContext: () => ({drawImage() {}})})};
  app.graph = async (path, params) => {
    assert.match(params.fields, /thumb_original_url/);
    return {data: ids.map(id => ({...metadata(id), camera_type: 'spherical',
      width: 8192, height: 4096, thumb_original_url: 'full/' + id}))};
  };
  app.decodePhoto = async (src, signal) => {
    if (!src.startsWith('full/')) return {naturalWidth: 2048, naturalHeight: 1024};
    return new Promise(resolve => pending.set(src, {resolve, signal}));
  };
  const controller = new AbortController();
  const buffer = new app.PhotoBuffer(ids, controller.signal, false);
  const first = await buffer.take(0);
  const canvas = first.image;
  assert.equal(canvas.width, 512);
  assert.equal(pending.size, 1);
  pending.get('full/' + ids[0]).resolve({naturalWidth: 8192, naturalHeight: 4096});
  await tick();
  assert.equal(first.image, canvas);
  assert.equal(canvas.width, 2048);
  assert.deepEqual([...pending.keys()], ['full/' + ids[0], 'full/2']);
  const second = await buffer.take(1);
  assert.equal(second.image.width, 512);
  await buffer.take(2);
  assert.equal(pending.get('full/2').signal.aborted, true);
  controller.abort();
  assert.equal(pending.get('full/3').signal.aborted, true);
});

test('unavailable originals leave the preview playable', async () => {
  const app = player();
  app.graph = async () => ({data: [{...metadata('1'), thumb_original_url: 'full/1'}]});
  app.decodePhoto = async src => {
    if (src === 'full/1') throw new Error('missing');
    return {src, naturalWidth: 1024, naturalHeight: 768};
  };
  const buffer = new app.PhotoBuffer(['1'], new AbortController().signal, false);
  const frame = await buffer.take(0);
  await tick();
  assert.equal(frame.image.src, 'large/1');
});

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

test('steps alternate and settle on a fully covered, stationary photo', () => {
  const {stepPoses} = player();
  const values = key => key.transform.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
  for (const match of [null, {x: .07, y: -.06, zoom: 1.18}]) {
    for (const ratio of [.35, 1, 3.2]) {
      const {incoming, outgoing} = stepPoses(match, ratio, 1);
      assert.deepEqual(values(outgoing[0]), values(incoming.at(-1)));
      for (const key of [...outgoing, ...incoming]) {
        const [x, y, scale] = values(key);
        assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= 50 * (scale - 1) + 1e-6);
      }
    }
  }
  const right = stepPoses(null, 1, 1).incoming;
  const left = stepPoses(null, 1, -1).incoming;
  const middle = Math.floor(right.length / 2);
  const [x, y] = values(right[middle]);
  assert.ok(x > 0 && y > 0);
  assert.equal(values(left[middle])[0], -x);
  assert.deepEqual(values(right.at(-1)), [0, 0, 1.08]);
});

test('walk reveals the path, fade only blends, none switches immediately', () => {
  const app = player();
  const effects = [];
  function element() {
    return {
      width: 1024, height: 768,
      append(child) { this.firstElementChild = child; },
      animate(keys) { effects.push(keys); return {finished: Promise.resolve()}; },
      remove() {}
    };
  }
  const scene = {
    getAnimations: () => [],
    replaceChildren(...frames) { this.lastElementChild = frames.at(-1); }
  };
  app.document = {getElementById: () => scene, createElement: element};
  function show(mode, index) {
    effects.length = 0;
    app.showPhoto({image: element()}, index, mode, 1000);
  }
  show('step', 0);
  assert.equal(effects.length, 0);
  show('step', 1);
  assert.equal(effects.filter(keys => keys[0].transform).length, 2);
  assert.ok(effects.some(keys => keys[0].maskImage && keys[0].maskSize !== keys.at(-1).maskSize));
  show('fade', 2);
  assert.equal(effects.length, 1);
  assert.ok(effects[0].every(key => 'opacity' in key && !key.transform && !key.maskImage));
  show('none', 3);
  assert.equal(effects.length, 0);
});
