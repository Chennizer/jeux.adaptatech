import * as T from '../../pedagogique/developpement-cerebral/vendor/three.module.min.js';

// All court art is drawn locally, once. The floor and stands have baked lighting
// so the game does not need shadow maps, post-processing or external images.
export function texture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function randomSource() {
  let seed = 1578;
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

function fill(ctx, color, ...rect) {
  ctx.fillStyle = color;
  ctx.fillRect(...rect);
}

function gradient(ctx, height, colors) {
  const paint = ctx.createLinearGradient(0, 0, 0, height);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

export function grain(ctx, width, height, strength) {
  const rand = randomSource();
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (rand() - 0.5) * strength;
    for (let j = 0; j < 3; j++) data[i + j] += noise;
  }
  ctx.putImageData(image, 0, 0);
}

function floor(ctx, w, h) {
  const rand = randomSource();
  ctx.save();
  ctx.scale(w / 18, h / 21);
  ctx.translate(9, 16);
  // Maple boards around a two-tone competition mat.
  fill(ctx, '#daa675', -9, -16, 18, 21);
  for (let i = -60; i < 60; i++) {
    for (let z = -18 + rand() * 2; z < 5; z += 2) {
      const x = i * 0.15;
      fill(ctx, 'hsl(33 63% ' + (64 + rand() * 15) + '%)', x, z, 0.149, 1.992);
      for (let strip = 0; strip < 9; strip++) {
        fill(ctx, '#8f4a240e', x + rand() * 0.14, z, 0.01, 1.98);
      }
    }
  }
  fill(ctx, '#096287', -3.86, -10.86, 7.72, 14.1);
  fill(ctx, '#1595ab', -3, -10, 6, 12.45);
  ctx.strokeStyle = '#e8ffff';
  ctx.lineWidth = 0.047;
  ctx.strokeRect(-3, -10, 6, 12.45);
  ctx.beginPath();
  ctx.moveTo(-3, -1.5);
  ctx.lineTo(0, -3);
  ctx.lineTo(3, -1.5);
  ctx.moveTo(-3, 0);
  ctx.lineTo(3, 0);
  for (let x = -2; x <= 2; x++) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 2.45);
  }
  ctx.stroke();
  fill(ctx, '#eaffff', -0.17, -5.019, 0.34, 0.038);
  fill(ctx, '#eaffff', -0.019, -5.17, 0.038, 0.34);
  for (let d = 1; d < 10; d++) {
    for (const side of [-1, 1]) {
      fill(ctx, '#cbeeffaa', side * 3.03, -d, side * (d === 5 ? 0.23 : 0.1), 0.024);
    }
  }
  // Pools of light from the windows on the left.
  ctx.save();
  ctx.transform(1, -0.42, 0, 1, 0, 0);
  for (let i = -6; i < 4; i++) {
    const band = ctx.createLinearGradient(-8, 0, 5, 0);
    band.addColorStop(0, '#fffae74d');
    band.addColorStop(1, '#fffde900');
    for (let j = 0; j < 3; j++) fill(ctx, band, -8, i * 3.25 + j * 0.9, 13, 0.85);
  }
  ctx.restore();
  const shade = ctx.createRadialGradient(0, -6, 1, 0, -6, 10);
  shade.addColorStop(0, '#0d3e5400');
  shade.addColorStop(0.68, '#04253a20');
  shade.addColorStop(1, '#09243f80');
  fill(ctx, shade, -9, -16, 18, 21);
  ctx.restore();
  grain(ctx, w, h, 10);
}

function branding(ctx, w, h) {
  fill(ctx, gradient(ctx, h, ['#113e68', '#092548']), 0, 0, w, h);
  ctx.save();
  ctx.transform(1, 0, -0.62, 1, 0, 0);
  for (let i = 0; i < 4; i++) {
    const x = (i + 0.5) * w / 4;
    for (let j = 0; j < 3; j++) fill(ctx, ['#1b8ca6', '#1c7197', '#175486'][j], x + j * 31, 0, 23, h);
  }
  ctx.restore();
  // A sequence of rolling-ball motifs along the barriers.
  for (let x = w / 4; x < w; x += w / 4) {
    ctx.save();
    ctx.translate(x, h * 0.5);
    ctx.fillStyle = '#66b9da';
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    for (const i of [-1, 0, 1]) {
      fill(ctx, '#66b9da', -95 + 13 * i, i * 13 - 2, 60 - 13 * i, 5);
    }
    ctx.restore();
  }
}

function stands(ctx, w, h) {
  const rand = randomSource();
  fill(ctx, '#132944', 0, 0, w, h);
  for (let row = 0; row < 6; row++) {
    const y = row * 82;
    fill(ctx, '#254565', 0, y + 42, w, 16);
    for (let col = 0; col < 38; col++) {
      const x = col * 54;
      if (col % 13 < 2) {
        for (let s = 0; s < 2; s++) {
          fill(ctx, '#687c8e', x, y + s * 41, 54, 20);
          fill(ctx, '#a1b8c0', x, y + s * 41, 54, 3);
        }
        continue;
      }
      const colors = ['#187295', '#145779', '#196588', '#298eaf', '#26769c'];
      const color = (col + row) % 13 === 8 ? '#80c5db' : colors[Math.floor(rand() * colors.length)];
      for (const offset of [0, 4]) {
        ctx.fillStyle = offset ? color : '#719eaf';
        ctx.beginPath();
        ctx.roundRect(x + 4, y + offset, 46, 49 - offset, 9);
        ctx.fill();
      }
      fill(ctx, '#0734578c', x + 9, y + 37, 36, 10);
      fill(ctx, color, x + 5, y + 52, 44, 6);
      fill(ctx, '#091e35', x + 11, y + 58, 31, 15);
    }
  }
}

function windows(ctx, w, h) {
  const rand = randomSource();
  fill(ctx, gradient(ctx, h, ['#75bde2', '#d7f4ff', '#fffde8']), 0, 0, w, h);
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = i < 80 ? '#8ebcc480' : '#6fafa480';
    ctx.beginPath();
    ctx.arc(rand() * w, h - rand() * 60, rand() * 65 + 18, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let x = 0; x < w; x += 100) fill(ctx, '#39627d', x, 0, 6, h);
  for (let y = 0; y < h; y += 160) fill(ctx, '#39627d', 0, y, w, 7);
}

function backdrop(ctx, w, h) {
  fill(ctx, gradient(ctx, h, ['#0a2447', '#154c79']), 0, 0, w, h);
  ctx.save();
  ctx.transform(1, 0, -0.58, 1, 0, 0);
  for (const start of [130, 1780]) {
    for (let i = 0; i < 6; i++) fill(ctx, ['#076190', '#0988a8', '#27c6c6', '#31cecc'][i % 4], start + i * 74, 0, 60, h);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'white';
  ctx.font = 'italic 1000 188px Arial, sans-serif';
  ctx.fillText('ADAPTATECH', w / 2, 325);
}

export function buildArena(scene) {
  const meshes = new Map();
  function panel(paint, w, h, width, height, x, y, z, rotation = 0) {
    if (!meshes.has(paint)) {
      meshes.set(paint, new T.MeshBasicMaterial({ map: texture(w, h, paint) }));
    }
    const plane = new T.Mesh(new T.PlaneGeometry(width, height), meshes.get(paint));
    plane.position.set(x, y, z);
    plane.rotation.order = 'YXZ';
    plane.rotation.y = rotation;
    scene.add(plane);
    return plane;
  }
  panel(floor, 2048, 2304, 18, 21, 0, 0, -5.5).rotation.x = -Math.PI / 2;

  const blocks = [];
  function block(x, y, z, w, h, depth, color) {
    blocks.push({ x, y, z, w, h, depth, color });
  }
  for (const side of [-1, 1]) {
    const angle = -side * Math.PI / 2;
    panel(branding, 2048, 128, 17, 0.84, side * 6.2, 0.42, -5.5, angle);
    panel(stands, 2048, 492, 18, 3.24, side * 7.4, 1.94, -5.5, angle).rotation.x = -0.45;
    panel(windows, 2000, 480, 20, 4.2, side * 8.5, 5.3, -5.5, angle);
    block(side * 6.2, 0.86, -5.5, 0.095, 0.055, 17, '#80c7de');
    block(side * 8.18, 3.31, -5.5, 0.23, 0.24, 18, '#1c3853');
    block(side * 7.6, 3.67, -5.5, 0.05, 0.055, 18, '#8198a7');
    for (let z = -14; z <= 4; z += 3) {
      block(side * 8, 5.55, z, 0.32, 4.75, 0.21, '#20425f');
      block(side * 7.6, 3.47, z, 0.055, 0.43, 0.055, '#7f96a6');
    }
  }
  panel(branding, 2048, 128, 14, 0.84, 0, 0.42, -12.1);
  panel(stands, 2048, 492, 17, 3.28, 0, 1.94, -13.47).rotation.x = -0.45;
  panel(windows, 2000, 480, 18, 4.2, 0, 5.35, -14.6);
  const sign = panel(backdrop, 2048, 512, 6.4, 1.46, 0, 1.49, -12.85);
  block(0, 0.86, -12.1, 14, 0.055, 0.09, '#80c7de');
  block(0, 3.31, -14.1, 18, 0.24, 0.2, '#244361');
  block(0, 7.5, -5, 20, 0.45, 21, '#28415b');
  for (let x = -8; x <= 8; x += 2) block(x, 5.6, -14, 0.16, 4.7, 0.31, '#234966');
  for (let z = -14; z <= 4; z += 3) {
    block(0, 7.06, z, 18, 0.47, 0.24, '#142e4c');
    for (const x of [-5, 0, 5]) block(x, 6.75, z, 3, 0.09, 0.27, '#eeffff');
  }
  const beams = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), blocks.length);
  blocks.forEach(({ x, y, z, w, h, depth, color }, i) => {
    beams.setMatrixAt(i, new T.Matrix4().makeScale(w, h, depth).setPosition(x, y, z));
    beams.setColorAt(i, new T.Color(color));
  });
  scene.add(beams);
  return sign;
}
