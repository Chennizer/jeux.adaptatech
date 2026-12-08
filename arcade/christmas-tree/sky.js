import { fillPath } from './canvas-art.js';
import { sceneryFadeProgress } from './scenery.js';

const stars = [
  [.055, .34, 2.9], [.08, .77, 2.2], [.126, .15, 3.6], [.15, .47, 2.4],
  [.223, .26, 2.7], [.272, .68, 3.9], [.312, .44, 2.4], [.35, .82, 2.1],
  [.37, .12, 3.3], [.444, .23, 2.8], [.528, .11, 2.3], [.613, .19, 3.5],
  [.68, .39, 2.9], [.712, .69, 4], [.75, .14, 2.7], [.802, .5, 2.3],
  [.847, .27, 3.8], [.866, .81, 2.7], [.91, .6, 3.2], [.948, .18, 2.9]
];

function strokePath(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(path));
}

function drawReindeer(ctx, x, y, lead) {
  ctx.save();
  ctx.translate(x, y);
  strokePath(ctx, 'M-15 6 Q-22 11 -24 18 M-8 7 L-14 13 -12 17 M8 7 L17 12 23 10 M13 4 L20 6 25 2', '#ba8d70', 2.7);
  fillPath(ctx, 'M-24 1 Q-21 -2 -18 -2 Q-7 -9 8 -4 Q12 -5 13 -15 Q16 -21 23 -18 L29 -13 Q30 -9 24 -9 L18 -9 Q19 0 13 5 Q1 12 -15 7 Q-22 6 -24 1Z', '#bb8c6c');
  fillPath(ctx, 'M12 -13 Q7 -16 10 -22 Q15 -21 17 -17Z', '#d4a07a');
  strokePath(ctx, 'M17 -17 Q13 -22 14 -29 M14 -23 L9 -26 M16 -22 Q20 -25 20 -29 M20 -26 L24 -28', '#e8c69a', 1.5);
  strokePath(ctx, 'M14 -9 L18 -4 M-19 -1 Q-13 -5 -7 -4', '#efbd8e', 2);
  fillPath(ctx, 'M15 -9 L19 -8 19 -4 15 -5Z', '#a62d4d');
  fillPath(ctx, 'M21 -15 a1 1 0 1 0 2 0 a1 1 0 1 0 -2 0', '#142132');
  if (lead) {
    fillPath(ctx, 'M26 -12 a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0', '#ff7a81');
  }
  ctx.restore();
}

function makeSleigh() {
  const canvas = document.createElement('canvas');
  canvas.width = 500;
  canvas.height = 134;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawReindeer(ctx, 143, 37, false);
  drawReindeer(ctx, 215, 32, true);
  strokePath(ctx, 'M73 34 Q105 46 159 31 Q191 39 230 26', '#edc183aa', 1.45);

  fillPath(ctx, 'M12 44 Q5 30 17 22 Q23 18 31 24 Q40 20 46 30 Q50 40 41 47Z', '#bd9561');
  strokePath(ctx, 'M17 25 Q20 28 25 25 M19 24 Q15 17 22 18 Q27 19 24 25', '#ffe1a4', 1.5);
  fillPath(ctx, 'M38 43 Q38 30 48 24 Q60 20 65 30 L71 32 70 40 Q62 43 59 41 L62 50Z', '#b9314a');
  fillPath(ctx, 'M52 17 Q52 12 59 12 Q69 12 68 22 L63 27 54 24Z', '#ffd1b1');
  fillPath(ctx, 'M58 19 Q63 22 69 19 Q69 24 64 27 L59 31 Q54 30 54 23Z', '#fff4df');
  fillPath(ctx, 'M43 12 Q48 1 55 4 Q63 3 67 14 L56 18 48 15Z', '#d74e5c');
  strokePath(ctx, 'M51 15 Q59 12 66 15 M69 33 L74 35', '#fff4df', 4);
  fillPath(ctx, 'M40 12 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', '#fff4df');

  strokePath(ctx, 'M23 54 L27 63 M64 52 L67 61 M7 60 Q10 64 18 64 H80 Q92 64 96 56', '#f4cb7c', 2.8);
  fillPath(ctx, 'M8 34 Q23 42 35 43 H63 Q78 43 85 28 Q88 21 93 24 Q101 30 93 42 Q85 56 65 56 H31 Q14 56 10 46Z', '#a8284a');
  strokePath(ctx, 'M10 34 Q25 43 36 43 H63 Q79 43 85 28 Q88 22 92 25', '#ffd68b', 2.3);
  strokePath(ctx, 'M22 48 Q47 56 75 48', '#ea7886', 1.4);
  return canvas;
}

function drawStars(ctx, width, height, elapsed) {
  const opacity = ctx.globalAlpha;
  for (const [index, [u, v, size]] of stars.entries()) {
    const period = 2800 + index % 7 * 500;
    const phase = elapsed / period * Math.PI * 2 + index * 1.7;
    const shine = .5 + .5 * Math.sin(phase);
    const x = width * u;
    const y = height * v;
    const radius = size * (.75 + .45 * shine);
    ctx.globalAlpha = opacity * (.17 + .57 * shine ** 2);
    ctx.fillStyle = index % 3 ? '#fff5ce' : '#c8efff';
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius * .28, y - radius * .22);
    ctx.lineTo(x + radius * .83, y);
    ctx.lineTo(x + radius * .28, y + radius * .22);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius * .28, y + radius * .22);
    ctx.lineTo(x - radius * .83, y);
    ctx.lineTo(x - radius * .28, y - radius * .22);
    ctx.fill();
  }
  ctx.globalAlpha = opacity;
}

export function createSceneryAnimation(canvas) {
  const ctx = canvas.getContext('2d');
  const sleigh = makeSleigh();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let ambient = null;
  let previousAmbient = null;
  let lastPaint = -Infinity;
  let frameId = 0;

  function drawSky(elapsed) {
    const skyHeight = height * .4;
    drawStars(ctx, width, skyHeight, elapsed);

    const progress = (elapsed % 32000 - 1500) / 10500;
    if (progress >= 0 && progress <= 1) {
      const sleighWidth = Math.min(width * .65, skyHeight, 260);
      const sleighHeight = sleighWidth * sleigh.height / sleigh.width;
      const x = progress * (width + sleighWidth) - sleighWidth;
      const y = skyHeight * (.215 + .026 * Math.sin(progress * Math.PI * 2)) - sleighHeight / 2;
      ctx.drawImage(sleigh, x, y, sleighWidth, sleighHeight);
    }
  }

  function drawAnimation({ painter, startedAt }, now, opacity) {
    const elapsed = Math.max(0, now - startedAt);
    ctx.save();
    ctx.globalAlpha = opacity;
    if (painter) painter(ctx, width, height, elapsed);
    else drawSky(elapsed);
    ctx.restore();
  }

  function frame(now) {
    if (now - lastPaint >= 30) {
      lastPaint = now;
      const blend = previousAmbient ? sceneryFadeProgress(now, ambient.startedAt) : 1;
      if (blend === 1) previousAmbient = null;
      ctx.clearRect(0, 0, width, height);
      if (previousAmbient) drawAnimation(previousAmbient, now, 1 - blend);
      drawAnimation(ambient, now, blend);
    }
    frameId = requestAnimationFrame(frame);
  }

  function syncMotion() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    ctx.clearRect(0, 0, width, height);
    if (!ambient || !width || !height) return;
    if (reducedMotion.matches) {
      previousAmbient = null;
      ambient.painter?.(ctx, width, height, 0);
    } else {
      lastPaint = -Infinity;
      frame(performance.now());
    }
  }

  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    if (width && height) {
      const ratio = Math.min(devicePixelRatio, 2, 2640 / width, 1800 / height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    syncMotion();
  });
  observer.observe(canvas);
  reducedMotion.addEventListener('change', syncMotion);

  return {
    start(painter = null, transitionAt = null) {
      if (ambient?.painter === painter) return;
      previousAmbient = transitionAt === null ? null : ambient;
      ambient = { painter, startedAt: transitionAt ?? performance.now() };
      syncMotion();
    },
    stop() {
      ambient = null;
      previousAmbient = null;
      syncMotion();
    }
  };
}
