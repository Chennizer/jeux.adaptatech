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

function moveStep(previous, image, match, timing) {
  const rest = 1.08;
  const zoom = match ? Math.max(.96, Math.min(1.17, match.zoom)) : 1.09;
  // Alignment is measured in photo coordinates before the full-screen crop.
  const ratio = match ? (image.naturalWidth / image.naturalHeight) / (innerWidth / innerHeight) : 1;
  const x = match ? match.x * Math.max(1, ratio) : 0;
  const y = match ? match.y * Math.max(1, 1 / ratio) : 0;

  // The two photos share a viewpoint in the middle of the dissolve.
  // Limit the shift to the spare margin to keep the image edges offscreen.
  function pose(scale, fraction) {
    const margin = (scale - 1) / 2;
    const shift = d => Math.max(-margin, Math.min(margin, d * fraction * rest)) * 100;
    return 'translate(' + shift(x) + '%, ' + shift(y) + '%) scale(' + scale + ')';
  }
  const middle = rest * (1 + .7 * (zoom - 1));
  previous.animate([
    {transform: pose(rest, 0)},
    {transform: pose(middle, .7)},
    {transform: pose(rest * zoom, 1)}
  ], timing);
  image.animate([
    {transform: pose(1, 0)},
    {transform: pose(Math.max(1, middle / zoom), -.3)},
    {transform: pose(rest, 0)}
  ], timing);
}

function showPhoto(photo, lastPhoto, mode, interval) {
  const scene = document.getElementById('scene');
  const previous = scene.lastElementChild;
  const frame = document.createElement('div');
  frame.className = mode === 'step' ? 'frame step' : 'frame';
  const image = photo.image;
  frame.append(image);

  for (const animation of scene.getAnimations({subtree: true})) animation.finish();
  if (!previous || mode === 'none') {
    scene.replaceChildren(frame);
    return;
  }
  scene.replaceChildren(previous, frame);
  const step = mode === 'step' && lastPhoto;
  // At a brisk pace aim to settle just before the next switch press.
  const duration = step ? Math.min(820, Math.max(160, interval * .9)) : 320;
  const timing = {duration, easing: 'cubic-bezier(.33,0,.28,1)'};
  if (step) moveStep(lastPhoto.image, image, photo.match, timing);
  const fade = step
    ? [{opacity: 0}, {opacity: 0, offset: .22}, {opacity: 1, offset: .78}, {opacity: 1}]
    : [{opacity: 0}, {opacity: 1}];
  frame.animate(fade, timing).finished.then(() => previous.remove());
}
