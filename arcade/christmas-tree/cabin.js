import { disc, distantPine, fillPath, glow, seededRandom } from './canvas-art.js';

const fireplaceOpening = new Path2D('M-52 -1 V-52 C-52 -109 52 -109 52 -52 V-1Z');
const windowGlass = new Path2D('M-72 0 V-93 C-72 -185 72 -185 72 -93 V0Z');

export function isNarrowCabin(width, height) {
  return width / height < 1.2;
}

function hearthLayout(width, height) {
  const narrow = isNarrowCabin(width, height);
  return {
    x: width * .18,
    y: height * (narrow ? .704 : .755),
    scale: Math.min(width / (narrow ? 739 : 820), height / 612, 1.72)
  };
}

function drawRoom(ctx, width, height, hearth) {
  const floor = hearth.y;
  const wall = ctx.createLinearGradient(0, 0, 0, floor);
  wall.addColorStop(0, '#392a2a');
  wall.addColorStop(.4, '#6b4840');
  wall.addColorStop(1, '#966d54');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, floor);
  glow(ctx, hearth.x, floor - 70 * hearth.scale, Math.max(height * .54, width * .35), '#eea36653');

  const plankHeight = Math.max(18, height * .061);
  for (let y = height * .086; y < floor; y += plankHeight) {
    ctx.fillStyle = '#39252a42';
    ctx.fillRect(0, y, width, 2);
    ctx.fillStyle = '#efbd8d19';
    ctx.fillRect(0, y + 2, width, 1);
  }
  ctx.fillStyle = '#302227';
  ctx.fillRect(0, 0, width, height * .051);
  ctx.fillStyle = '#a675564f';
  ctx.fillRect(0, height * .051, width, 3);

  const boards = ctx.createLinearGradient(0, floor, 0, height);
  boards.addColorStop(0, '#8a6148');
  boards.addColorStop(.36, '#62443a');
  boards.addColorStop(1, '#382a30');
  ctx.fillStyle = boards;
  ctx.fillRect(0, floor, width, height - floor);
  ctx.strokeStyle = '#3b252d59';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    ctx.moveTo(width * (.5 + i * .092), floor);
    ctx.lineTo(width * (.5 + i * .19), height);
  }
  ctx.stroke();
  ctx.fillStyle = '#4b302b';
  ctx.fillRect(0, floor - Math.max(6, height * .013), width, Math.max(6, height * .013));
  ctx.fillStyle = '#bc8a5c6e';
  ctx.fillRect(0, floor - Math.max(6, height * .013), width, 2);

  ctx.save();
  ctx.translate(hearth.x, floor + 18 * hearth.scale);
  ctx.scale(1, .3);
  glow(ctx, 0, 0, 162 * hearth.scale, '#ffad5f80');
  ctx.restore();
}

function drawWindow(ctx, x, base, scale) {
  ctx.save();
  ctx.translate(x, base);
  ctx.scale(scale, scale);
  glow(ctx, 0, -72, 133, '#b8d8f433');
  fillPath(ctx, 'M-84 6 V-94 C-84 -204 84 -204 84 -94 V6Z', '#402c30');
  fillPath(ctx, 'M-79 5 V-94 C-79 -196 79 -196 79 -94 V5Z', '#b58a65');

  ctx.save();
  ctx.clip(windowGlass);
  const night = ctx.createLinearGradient(0, -175, 0, 0);
  night.addColorStop(0, '#243751');
  night.addColorStop(.7, '#6789a0');
  night.addColorStop(1, '#b2d3df');
  ctx.fillStyle = night;
  ctx.fillRect(-75, -175, 150, 175);
  glow(ctx, 29, -112, 44, '#e5eeea70');
  disc(ctx, 29, -112, 10.5, '#f8edce');
  const random = seededRandom(17);
  for (let i = 0; i < 47; i++) {
    disc(ctx, (random() - .5) * 142, -20 - random() * 148, .55 + random() * 1.12, '#e6f5fcaf');
  }
  for (const [treeX, treeY, size] of [[-62, -18, 44], [-39, -25, 55], [-17, -18, 32], [45, -18, 37], [65, -13, 55]]) {
    distantPine(ctx, treeX, treeY, size, size * .29, '#3e6278');
  }
  fillPath(ctx, 'M-75 -25 Q-39 -32 -5 -19 T75 -16 V6 H-75Z', '#bbd3de');
  fillPath(ctx, 'M-75 -12 Q-28 -18 6 -12 T75 -9 V6 H-75Z', '#dce9ed');
  ctx.restore();

  ctx.fillStyle = '#554044';
  ctx.fillRect(-72, -85, 144, 6);
  ctx.fillRect(-3, -163, 6, 163);
  ctx.fillStyle = '#c49874';
  ctx.fillRect(-72, -85, 144, 1.7);
  ctx.fillRect(-3, -163, 1.7, 163);
  fillPath(ctx, 'M-89 0 H89 L85 8 H-85Z', '#c6936e');
  ctx.fillStyle = '#4b3333';
  ctx.fillRect(-85, 8, 170, 4);
  ctx.restore();
}

function drawWreath(ctx) {
  const random = seededRandom(32);
  ctx.save();
  ctx.translate(0, -197);
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#947f5c';
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.lineTo(0, -24);
  ctx.stroke();
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#203d36';
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.stroke();

  const greens = ['#49654b', '#6d8460', '#426956', '#335847'];
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 58; i++) {
    const angle = i * Math.PI / 29;
    const reach = 26 + random() * 6;
    ctx.strokeStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 21, Math.sin(angle) * 21);
    ctx.lineTo(Math.cos(angle + .24) * reach, Math.sin(angle + .24) * reach);
    ctx.stroke();
    if (i % 9 === 0) disc(ctx, Math.cos(angle) * 25, Math.sin(angle) * 25, 2.5, '#ce6254');
  }
  fillPath(ctx, 'M0 18 Q-20 7 -17 25 Q-10 30 0 23 Q11 31 18 23 Q19 9 0 18Z M-3 23 L-10 41 L-2 36 L3 24 L8 40 L13 36 L5 22Z', '#a9424c');
  disc(ctx, 0, 21, 3.5, '#d46d66');
  ctx.restore();
}

function drawFireplace(ctx, { x, y, scale }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#4c3434';
  ctx.fillRect(-105, -138, 210, 138);

  const random = seededRandom(126);
  const stoneColors = ['#a18271', '#a98e78', '#957767', '#b19780', '#876e63'];
  for (let row = 0; row < 6; row++) {
    const top = -136 + row * 22.5;
    let left = -103;
    while (left < 102) {
      const length = Math.min(row % 2 && left === -103 ? 23 : 35 + random() * 20, 104 - left);
      ctx.fillStyle = stoneColors[Math.floor(random() * stoneColors.length)];
      ctx.fillRect(left, top, length - 2, 20);
      ctx.fillStyle = '#f6d1ac39';
      ctx.fillRect(left + 2, top + 1, Math.max(0, length - 5), 1.2);
      left += length;
    }
  }
  fillPath(ctx, 'M-62 0 V-54 C-62 -126 62 -126 62 -54 V0Z', '#c0977d');
  const recess = ctx.createLinearGradient(0, -96, 0, 0);
  recess.addColorStop(0, '#291b21');
  recess.addColorStop(.7, '#44282a');
  recess.addColorStop(1, '#754332');
  ctx.fillStyle = recess;
  ctx.fill(fireplaceOpening);
  fillPath(ctx, 'M-115 -145 H115 L110 -135 H-110Z', '#be8a62');
  ctx.fillStyle = '#684737';
  ctx.fillRect(-108, -135, 216, 6);

  for (const [sockX, color] of [[-78, '#ad4951'], [78, '#4a7460']]) {
    ctx.save();
    ctx.translate(sockX, -135);
    fillPath(ctx, 'M-9 2 H8 L6 22 Q17 17 18 28 Q17 35 3 35 H-4 Q-12 35 -11 24Z', color);
    fillPath(ctx, 'M-11 0 H10 L9 8 H-10Z', '#eddbc5');
    ctx.restore();
  }
  drawWreath(ctx);

  fillPath(ctx, 'M-104 -2 H104 L118 9 H-118Z', '#b19681');
  ctx.fillStyle = '#725749';
  ctx.fillRect(-118, 9, 236, 6);
  ctx.restore();
}

function drawRug(ctx, x, y, radius, depth) {
  ctx.fillStyle = '#813d46';
  ctx.beginPath();
  ctx.ellipse(x, y, radius, depth, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [edge, color, weight] of [[.94, '#dbac829e', 2.2], [.85, '#4f2c39', 4], [.79, '#c9837c83', 1]]) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * edge, depth * edge, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawCabin(ctx, width, height, ground, treeX) {
  const narrow = isNarrowCabin(width, height);
  const hearth = hearthLayout(width, height);
  drawRoom(ctx, width, height, hearth);
  drawWindow(ctx, width * (narrow ? .70 : .804), height * (narrow ? .405 : .545),
    Math.min(width / (narrow ? 470 : 725), height / (narrow ? 618 : 440), 1.64));
  drawFireplace(ctx, hearth);
  drawRug(ctx, treeX, ground + height * .019, Math.min(width * (narrow ? .342 : .274), height * .39), height * .057);
}

function drawFlame(ctx, x, width, height, bend, top, base) {
  ctx.save();
  ctx.translate(x, -7);
  ctx.scale(width, height);
  const flame = ctx.createLinearGradient(0, -1, 0, 0);
  flame.addColorStop(0, top);
  flame.addColorStop(1, base);
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-.77, 0);
  ctx.bezierCurveTo(-1.2, -.32, -.12, -.64, bend, -1);
  ctx.bezierCurveTo(bend + .43, -.82, .03, -.62, .31, -.47);
  ctx.bezierCurveTo(.48, -.36, .77, -.54, .65, -.68);
  ctx.bezierCurveTo(1.12, -.47, .98, -.16, .63, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawCabinFire(ctx, width, height, elapsed) {
  const hearth = hearthLayout(width, height);
  const sway = Math.sin(elapsed / 580);
  const swell = Math.cos(elapsed / 720);
  const opacity = ctx.globalAlpha;
  ctx.save();
  ctx.translate(hearth.x, hearth.y);
  ctx.scale(hearth.scale, hearth.scale);
  ctx.clip(fireplaceOpening);
  glow(ctx, 0, -22, 60, '#ed864e85');
  drawFlame(ctx, -17, 25, 44 + swell * 6, -.35 + sway * .12, '#e66d46', '#ffbd63');
  drawFlame(ctx, 14, 22, 44 - sway * 6, .29 - swell * .18, '#f3894e', '#ffbf6b');
  drawFlame(ctx, -3 + sway * 3, 27, 65 + swell * 7, .14 + sway * .26, '#ff9d51', '#ffe5a3');
  drawFlame(ctx, 5, 13, 32 + sway * 4, .1 - sway * .23, '#ffd07e', '#fff0bd');

  fillPath(ctx, 'M-44 -9 L-39 -16 L28 -6 L30 0 H13 L-42 -3Z M-25 -4 L34 -17 L41 -12 L38 -7 L-6 0 H-24Z', '#5b322d');
  for (let i = 0; i < 7; i++) {
    const rise = (elapsed / (2100 + i * 170) + i * .17) % 1;
    ctx.globalAlpha = opacity * Math.sin(Math.PI * rise) * .78;
    disc(ctx, (i - 3) * 7 + Math.sin(rise * 4 + i) * 4, -19 - rise * 56,
      1.2 + i % 3 * .5, '#ffe0a7');
  }
  ctx.restore();
}
