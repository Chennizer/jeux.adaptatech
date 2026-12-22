'use strict';

// Keep the matching cost independent of the dimensions of the original photo.
const sampleWidth = 96;
const sampleHeight = 72;
function samplePhoto(image) {
  const canvas = document.createElement('canvas');
  canvas.width = sampleWidth;
  canvas.height = sampleHeight;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) return null;
  try {
    ctx.drawImage(image, 0, 0, sampleWidth, sampleHeight);
    const pixels = ctx.getImageData(0, 0, sampleWidth, sampleHeight).data;
    const light = new Uint8Array(sampleWidth * sampleHeight);
    for (let i = 0; i < light.length; i++) {
      const j = 4 * i;
      light[i] = (pixels[j] + 2 * pixels[j + 1] + pixels[j + 2]) >> 2;
    }
    return light;
  } catch {
    return null;
  }
}

// Fit a small shift and zoom to the middle of the path. Nearby objects along
// the edges usually move much faster and are unreliable alignment targets.
function matchPhotos(a, b) {
  if (!a || !b) return null;
  const w = sampleWidth;
  const cx = (w - 1) / 2;
  const cy = (sampleHeight - 1) / 2;
  let best = {error: Infinity};
  function compare(dx, dy, zoom) {
    let error = 0;
    for (let y = 12; y < 60; y += 3) {
      const v = cy + (y - cy) * zoom + dy;
      const row = Math.floor(v) * w;
      const fy = v % 1;
      for (let x = 15; x < 81; x += 3) {
        const u = cx + (x - cx) * zoom + dx;
        const i = row + Math.floor(u);
        const fx = u % 1;
        const top = b[i] + fx * (b[i + 1] - b[i]);
        const bottom = b[i + w] + fx * (b[i + w + 1] - b[i + w]);
        error += Math.min(50, Math.abs(a[y * w + x] - top - fy * (bottom - top)));
      }
      if (error >= best.error) return;
    }
    if (error < best.error) best = {dx, dy, zoom, error};
  }
  compare(0, 0, 1);
  const original = best.error;
  for (let dy = -4; dy <= 4; dy += 2) {
    for (let dx = -6; dx <= 6; dx += 2) {
      for (let z = 94; z <= 118; z += 4) compare(dx, dy, z / 100);
    }
  }
  const coarse = best;
  for (let y = -1; y <= 1; y += .5) {
    for (let x = -1; x <= 1; x += .5) {
      for (let z = -3; z <= 3; z++) compare(coarse.dx + x, coarse.dy + y, coarse.zoom + z / 100);
    }
  }
  // Don't invent a sideways movement on featureless photos or sharp turns.
  if (original < 700 || best.error >= original * .82) return null;
  return {x: best.dx / w, y: best.dy / sampleHeight, zoom: best.zoom};
}

// The centre of the path comes into view before the foreground at the edges.
// A broad feather keeps the boundary soft even on turns and panoramic crops.
const pathMask = 'radial-gradient(ellipse closest-side, black 42%, transparent 100%)';

function stepPoses(match, ratio, side) {
  // Map the measured shift into the visible part of an object-fit: cover photo.
  const x = match ? match.x * Math.max(1, ratio) : 0;
  const y = match ? match.y * Math.max(1, 1 / ratio) : 0;
  const zoom = match ? Math.max(1.08, Math.min(1.2, match.zoom)) : 1.15;
  const outgoing = [];
  const incoming = [];

  // Sample a single stride. Both views rise and settle together. The foot
  // alternates, but each press comes to rest on exactly the same framing.
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const travel = t * t * (3 - 2 * t);
    const lift = 4 * travel * (1 - travel);
    function pose(scale, portion) {
      const margin = (scale - 1) / 2;
      const clamp = d => 100 * Math.max(-margin, Math.min(margin, d));
      const dx = clamp(x * portion + side * .005 * lift);
      const dy = clamp(y * portion + .014 * lift);
      return {transform: 'translate(' + dx + '%, ' + dy + '%) scale(' + scale + ')'};
    }
    const scale = 1 + .08 * travel;
    // Keep matching landmarks aligned during the overlap. Without a reliable
    // match, let the outer edges keep travelling past the camera.
    const u = Math.min(1, 2 * travel);
    const approach = 1.08 + (scale * zoom - 1.08) * u * (2 - u);
    const passing = match ? 0 : .2 * Math.max(0, travel - .5);
    outgoing.push(pose(approach + passing, scale * travel));
    incoming.push(pose(scale, scale * (travel - 1)));
  }
  return {outgoing, incoming};
}

function moveStep(previous, frame, match, duration, side) {
  const image = frame.firstElementChild;
  const aspect = (image.naturalWidth || image.width) / (image.naturalHeight || image.height);
  const ratio = aspect / (innerWidth / innerHeight);
  const {outgoing, incoming} = stepPoses(match, ratio, side);
  previous.firstElementChild.animate(outgoing, duration);
  image.animate(incoming, duration);
  return frame.animate([
    {offset: 0, opacity: 0, maskSize: '20% 20%'},
    {offset: .30, opacity: 0, maskSize: '40% 40%'},
    {offset: .48, opacity: .8, maskSize: '104% 104%'},
    {offset: .57, opacity: 1, maskSize: '180% 180%'},
    {offset: .75, opacity: 1, maskSize: '350% 350%'},
    {offset: 1, opacity: 1, maskSize: '350% 350%'}
  ].map(key => ({...key, maskImage: pathMask, maskPosition: 'center', maskRepeat: 'no-repeat'})), duration);
}

function showPhoto(photo, index, mode, interval) {
  const scene = document.getElementById('scene');
  const previous = scene.lastElementChild;
  const frame = document.createElement('div');
  frame.className = mode === 'step' ? 'frame step' : 'frame';
  frame.append(photo.image);

  for (const animation of scene.getAnimations({subtree: true})) animation.finish();
  if (!previous || mode === 'none') {
    scene.replaceChildren(frame);
    return;
  }
  scene.replaceChildren(previous, frame);
  // A replay returns to the starting point, so it has no forward motion.
  const step = mode === 'step' && index > 0;
  const duration = Math.min(step ? 1150 : 950, Math.max(250, interval * .98));
  const transition = step
    ? moveStep(previous, frame, photo.match, duration, index % 2 ? 1 : -1)
    : frame.animate([{opacity: 0}, {opacity: 1}], {duration, easing: 'ease-in-out'});
  transition.finished.then(() => previous.remove());
}
