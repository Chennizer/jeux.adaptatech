const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function viewer(options) {
  const app = vm.createContext(options);
  vm.runInContext(readFileSync(join(__dirname, '..', 'panorama.js'), 'utf8'), app);
  return app;
}

test('a pasted link never substitutes a different panorama', async () => {
  const app = viewer({photoGraph: async () => ({camera_type: 'perspective'})});
  await assert.rejects(app.selectPanorama('12', null), /flat/);
  app.photoGraph = async id => ({id, camera_type: 'equirectangular'});
  assert.equal((await app.selectPanorama('123', null)).id, '123');
});

test('preset fallback selects the closest spherical camera within 200 metres', async () => {
  const place = {lat: '40', lon: '-73'};
  const camera = (id, lat, camera_type = 'spherical') =>
    ({id, geometry: {coordinates: [-73, lat]}, camera_type});
  const data = [camera('1', 40, 'perspective'), camera('2', 40.0015), camera('3', 40.0001)];
  const app = viewer({
    graph: async (path, params) => {
      assert.equal(path, 'images');
      assert.equal(params.is_pano, true);
      return {data};
    },
    photoGraph: async id => data.find(item => item.id === id)
  });
  assert.equal((await app.selectPanorama('1', place)).id, '3');
  data.splice(1, 2, camera('4', 40.002));
  await assert.rejects(app.selectPanorama('1', place), /nearby/);
});

test('turning left and right across the seam covers the canvas in both directions', () => {
  const app = viewer();
  const draws = [];
  const canvas = {width: 803, height: 600, getContext: () => ({drawImage: (...args) => draws.push(args)})};
  const image = {naturalWidth: 4096, naturalHeight: 2048};
  const renderer = app.strips(canvas, image);
  for (const x of [-.001, 0, 1.001]) {
    draws.length = 0;
    renderer.draw(app.wrap(x));
    let end = 0;
    for (const [, sx, sy, sw, sh, dx, , dw] of draws) {
      assert.ok(sx >= 0 && sx + sw <= image.naturalWidth);
      assert.ok(sy >= 0 && sy + sh <= image.naturalHeight);
      assert.ok(Math.abs(dx - end) < .00001);
      end = dx + dw;
    }
    assert.equal(end, canvas.width);
    assert.ok(draws[0][1] > draws.at(-1)[1]);
  }
});

test('upgrading an image and rotating the device keep the same heading', () => {
  const positions = [];
  const app = viewer({
    document: {createElement: () => ({})}, innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1
  });
  app.strips = () => ({draw: x => positions.push(x), dispose() {}});
  const view = app.panoramaView({replaceChildren() {}}, .875, .5);
  view.show({});
  view.turn(90);
  view.show({});
  app.innerWidth = 375;
  view.resize();
  view.turn(-90);
  assert.deepEqual(positions, [.875, .125, .125, .125, .875]);
});

test('photo pitch survives a resolution upgrade and reverses immediately at the poles', () => {
  const app = viewer({
    document: {createElement: () => ({})}, innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1
  });
  const samples = [];
  app.globe = () => ({draw: (x, tilt) => samples.push([x, tilt]), dispose() {}});
  const view = app.panoramaView({replaceChildren() {}}, .25, .5);
  const image = {crossOrigin: 'anonymous'};
  view.show(image);
  view.turn(0, 45);
  view.show(image);
  assert.deepEqual(samples.at(-1), [.25, Math.PI / 4]);
  view.turn(0, 90);
  assert.deepEqual(samples.at(-1), [.25, Math.PI / 2]);
  view.turn(0, -45);
  assert.deepEqual(samples.at(-1), [.25, Math.PI / 4]);
  view.turn(0, -180);
  assert.deepEqual(samples.at(-1), [.25, -Math.PI / 2]);
});

test('2D fallback stays inside the source at both vertical limits', () => {
  const app = viewer();
  const image = {naturalWidth: 4096, naturalHeight: 2048};
  const ctx = {
    drawImage(image, x, y, w, h) {
      assert.ok(y >= -1e-9 && y + h <= image.naturalHeight + 1e-9);
    }
  };
  for (const [width, height] of [[360, 800], [1280, 720]]) {
    const renderer = app.strips({width, height, getContext: () => ctx}, image);
    for (const sign of [-1, 1]) renderer.draw(.5, sign * renderer.maxTilt());
  }
});
