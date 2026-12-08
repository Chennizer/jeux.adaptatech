import { isNarrowCabin } from './cabin.js';
import { disc, glow, seededRandom } from './canvas-art.js';
import { sceneryFadeProgress, winterLandscape, winterScenes } from './scenery.js';

function boughPath(ctx, x, top, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.bezierCurveTo(x + .16 * w, top + .26 * h, x + .56 * w, top + .61 * h, x + .76 * w, top + .67 * h);
  ctx.quadraticCurveTo(x + .73 * w, top + .74 * h, x + .55 * w, top + .71 * h);
  ctx.quadraticCurveTo(x + .77 * w, top + .89 * h, x + w, top + .91 * h);
  ctx.bezierCurveTo(x + .8 * w, top + 1.04 * h, x + .57 * w, top + .99 * h, x + .46 * w, top + .94 * h);
  ctx.quadraticCurveTo(x + .25 * w, top + 1.06 * h, x + .03 * w, top + .99 * h);
  ctx.quadraticCurveTo(x - .2 * w, top + 1.08 * h, x - .43 * w, top + .96 * h);
  ctx.bezierCurveTo(x - .62 * w, top + 1.03 * h, x - .88 * w, top + .98 * h, x - w, top + .94 * h);
  ctx.quadraticCurveTo(x - .73 * w, top + .84 * h, x - .56 * w, top + .72 * h);
  ctx.quadraticCurveTo(x - .72 * w, top + .76 * h, x - .79 * w, top + .68 * h);
  ctx.bezierCurveTo(x - .42 * w, top + .53 * h, x - .17 * w, top + .29 * h, x, top);
  ctx.closePath();
}

function evergreen(ctx) {
  ctx.save();
  ctx.translate(3, 430);
  ctx.scale(1, .15);
  glow(ctx, 0, 0, 210, '#2449568c');
  ctx.restore();

  const bark = ctx.createLinearGradient(-17, 0, 18, 0);
  bark.addColorStop(0, '#664635');
  bark.addColorStop(.48, '#987357');
  bark.addColorStop(1, '#49342b');
  ctx.fillStyle = bark;
  ctx.fillRect(-16, 365, 32, 65);

  const random = seededRandom(71);
  const tiers = [[-1, 205, 201, 194], [6, 146, 168, 184], [-7, 89, 133, 171], [2, 39, 100, 151], [0, 0, 67, 129]];
  for (const [x, y, w, h] of tiers) {
    const green = ctx.createLinearGradient(x - w * .71, y, x + w * .63, y + h);
    green.addColorStop(0, '#6a9d84');
    green.addColorStop(.5, '#326b58');
    green.addColorStop(1, '#102f2a');
    boughPath(ctx, x, y, w, h);
    ctx.fillStyle = green;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1a3f35';
    ctx.stroke();

    ctx.save();
    ctx.clip();
    for (let i = 0; i < 115; i++) {
      const startX = x + (random() * 2 - 1) * w;
      const startY = y + h * (.38 + random() * .64);
      const direction = Math.sign(startX - x);
      const length = 4 + random() * 20;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(startX + direction * length, startY + length * .42);
      ctx.lineWidth = .7 + random();
      ctx.strokeStyle = i % 3 ? '#a8d0ae23' : '#15382e50';
      ctx.stroke();
    }
    ctx.restore();
  }
}

const bulbColors = [
  ['#ffe78a', '#ffc34aab'], ['#ff9da8', '#fa467aab'], ['#a4eeff', '#36c7faab'],
  ['#c6ffc0', '#62e580ab'], ['#e3bbff', '#b588ffb0'], ['#ffca9a', '#ff8d55ab']
];

function garland(ctx, [, y, width, tilt, dip], strand, progress, onLightBackground = false) {
  ctx.beginPath();
  ctx.moveTo(-width, y);
  ctx.quadraticCurveTo(0, y + dip * 2, width, y + tilt);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = onLightBackground ? '#36534b' : '#cfc08d82';
  ctx.stroke();

  const bulbIntervals = Math.round(width / 6.5);
  const wave = progress * 1.3 - .15;
  for (let i = 0; i <= bulbIntervals; i++) {
    const t = i / bulbIntervals;
    const x = (2 * t - 1) * width;
    const bulbY = y + 4 * (1 - t) * t * dip + t * t * tilt;
    const [light, halo] = bulbColors[(i + 2 * strand) % bulbColors.length];
    const shine = Math.max(0, 1 - Math.abs(t - wave) / .15);
    const bulbRadius = 3.9 + 1.9 * shine;
    if (onLightBackground) disc(ctx, x, bulbY, bulbRadius + .65, '#445469');
    else glow(ctx, x, bulbY, 16 + 13 * shine, halo);
    disc(ctx, x, bulbY, bulbRadius, light);
    disc(ctx, x - .5, bulbY - .7, 1.55 + shine, '#fffef2');
  }
}

const baubleColors = [
  ['#ffe0cd', '#f98274', '#ce4346', '#70263c', '#f680667f'],
  ['#f6f8ff', '#a9ccff', '#4f91dc', '#2d427b', '#7eb7ff7f'],
  ['#fffae2', '#ffe29a', '#e4a54c', '#93663a', '#ffd77c87'],
  ['#fde6ff', '#d8a9fa', '#a060b9', '#623676', '#e4a2ff80']
];

function bauble(ctx, [x, y], index, _progress, onLightBackground = false) {
  const [shine, light, color, shade, halo] = baubleColors[index % baubleColors.length];
  if (!onLightBackground) glow(ctx, x, y, 23, halo);
  const glass = ctx.createRadialGradient(x - 4, y - 5, 1, x + 1, y + 3, 15);
  glass.addColorStop(0, shine);
  glass.addColorStop(.27, light);
  glass.addColorStop(.64, color);
  glass.addColorStop(1, shade);
  ctx.fillStyle = '#f5d99d';
  ctx.fillRect(x - 3, y - 14, 6, 4);
  disc(ctx, x, y, 12.3, glass);
  disc(ctx, x - 4, y - 5, 2.1, '#fff8e0d8');
}

function largeBulb(ctx, [x, y, angle], index, progress) {
  const [light, halo] = bulbColors[(index + 2) % bulbColors.length];
  ctx.translate(x, y);
  ctx.rotate(angle);
  glow(ctx, 0, 2, 31 + 12 * (1 - progress), halo);
  ctx.fillStyle = '#cda46a';
  ctx.fillRect(-5, -17, 10, 7);
  ctx.fillStyle = '#fff0ba';
  ctx.fillRect(-6, -16, 12, 2);

  const glass = ctx.createRadialGradient(-3, -1, 1, 2, 5, 17);
  glass.addColorStop(0, '#fffdf1');
  glass.addColorStop(.42, light);
  glass.addColorStop(1, halo);
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-5, -11);
  ctx.bezierCurveTo(-15, -4, -12, 8, 0, 19);
  ctx.bezierCurveTo(12, 8, 15, -4, 5, -11);
  ctx.closePath();
  ctx.fill();
  disc(ctx, -3, -4, 2.4, '#fffcdf');
}

function icicle(ctx, [x, y, angle], _index, progress) {
  ctx.translate(x, y);
  ctx.rotate(angle);
  glow(ctx, 0, 4, 28 + 9 * (1 - progress), '#69d9ff9b');
  const ice = ctx.createLinearGradient(-9, -10, 8, 17);
  ice.addColorStop(0, '#f2ffff');
  ice.addColorStop(.48, '#7de7ff');
  ice.addColorStop(1, '#7198ed');
  ctx.fillStyle = ice;
  ctx.beginPath();
  ctx.moveTo(-9, -12);
  ctx.lineTo(8, -12);
  ctx.lineTo(5, 4);
  ctx.lineTo(2, 0);
  ctx.lineTo(-1, 24);
  ctx.lineTo(-5, 2);
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#edffffc9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-1, 14);
  ctx.stroke();
}

function lantern(ctx, [x, y], _index, progress, onLightBackground = false) {
  ctx.translate(x, y);
  if (!onLightBackground) glow(ctx, 0, 0, 38 + 14 * (1 - progress), '#ffbb678e');
  ctx.strokeStyle = '#fad596';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -22);
  ctx.stroke();
  const glass = ctx.createRadialGradient(0, 3, 1, 0, 3, 16);
  glass.addColorStop(0, '#fff7bf');
  glass.addColorStop(.56, '#ffd480');
  glass.addColorStop(1, '#ce6847');
  ctx.fillStyle = glass;
  ctx.fillRect(-9, -9, 18, 22);
  ctx.fillStyle = '#a86c42';
  ctx.beginPath();
  ctx.moveTo(-13, -9);
  ctx.lineTo(0, -19);
  ctx.lineTo(13, -9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#976443';
  ctx.strokeRect(-9, -9, 18, 22);
  ctx.fillRect(-11, 13, 22, 3);
  ctx.fillStyle = '#fffeed';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.bezierCurveTo(-9, 7, -4, 10, 0, 10);
  ctx.bezierCurveTo(5, 10, 8, 4, 0, -6);
  ctx.fill();
  ctx.fillStyle = '#d5965e';
  ctx.fillRect(-1, 0, 2, 13);
}

function candyCane(ctx, [x, y, angle]) {
  glow(ctx, x, y, 20, '#ffedef4b');
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(0, -6);
  ctx.bezierCurveTo(0, -18, 15, -18, 15, -7);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff9e5';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#c54345';
  ctx.setLineDash([3.6, 4.6]);
  ctx.stroke();
}

function snowflake(ctx, [x, y], _index, _progress, onLightBackground = false) {
  if (!onLightBackground) glow(ctx, x, y, 25, '#b4ebff90');
  ctx.translate(x, y);
  ctx.strokeStyle = onLightBackground ? '#25618a' : '#d7f7ff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -12);
    ctx.moveTo(-3, -7);
    ctx.lineTo(0, -9);
    ctx.lineTo(3, -7);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
}

function bow(ctx, [x, y]) {
  glow(ctx, x, y, 24, '#f894ba60');
  ctx.fillStyle = '#b95d7d';
  ctx.beginPath();
  ctx.moveTo(x - 3, y);
  ctx.lineTo(x - 10, y + 14);
  ctx.lineTo(x - 3, y + 11);
  ctx.lineTo(x, y + 14);
  ctx.lineTo(x + 2, y + 5);
  ctx.lineTo(x + 7, y + 15);
  ctx.lineTo(x + 8, y + 11);
  ctx.lineTo(x + 14, y + 12);
  ctx.lineTo(x + 3, y);
  ctx.fill();
  const satin = ctx.createLinearGradient(0, y - 9, 0, y + 5);
  satin.addColorStop(0, '#ffd0d5');
  satin.addColorStop(.55, '#e49bb5');
  satin.addColorStop(1, '#9e4c6b');
  ctx.fillStyle = satin;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - 17, y - 17, x - 22, y - 8, x - 16, y + 2);
  ctx.quadraticCurveTo(x - 14, y + 9, x, y + 2);
  ctx.bezierCurveTo(x + 18, y + 10, x + 24, y - 7, x + 15, y - 9);
  ctx.quadraticCurveTo(x + 11, y - 12, x, y);
  ctx.fill();
  disc(ctx, x, y, 3.5, '#fbe0d2');
}

function star(ctx, [, y], _index, progress) {
  const emphasis = 1 - progress;
  glow(ctx, 0, y, 79 + emphasis * 16, '#ffc76591');
  glow(ctx, 0, y, 43 + emphasis * 8, '#ffde917e');
  const gold = ctx.createLinearGradient(0, y - 25, 0, y + 24);
  gold.addColorStop(0, '#fffbe4');
  gold.addColorStop(.52, '#ffdd7e');
  gold.addColorStop(1, '#e8a747');
  ctx.fillStyle = gold;
  ctx.beginPath();
  for (let tip = 0; tip < 10; tip++) {
    const angle = tip * Math.PI / 5 - Math.PI / 2;
    const radius = tip % 2 ? 13 : 29;
    ctx.lineTo(Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#ffedbe';
  ctx.stroke();
}

const decorationGroups = [
  {
    draw: garland,
    tile: { type: 'lights', zoom: 1, position: [0, -9, 33, -3, 15] },
    positions: [[0, 246, 112, -14, 26], [0, 106, 42, -5, 18], [0, 366, 172, -9, 27],
      [0, 172, 76, 14, 21], [0, 317, 150, 11, 27], [0, 67, 22, 2, 9]]
  },
  {
    draw: largeBulb,
    positions: [[-26, 103, .16], [66, 156, -.21], [-98, 231, .21], [129, 286, -.18], [-113, 341, .2], [120, 381, -.15]],
    motion: { swing: .11, rise: 4, size: .12, sparks: '#f7c4b0', radius: 25 }
  },
  {
    draw: bauble,
    tile: { type: 'baubles', zoom: 2.1 },
    positions: [[-16, 79], [35, 136], [-46, 158], [70, 207], [-77, 214], [22, 226], [-96, 293],
      [52, 283], [115, 306], [-145, 351], [-30, 362], [73, 374], [144, 350]],
    motion: { swing: .1, rise: 5, size: .22, sparks: '#ffe1a7', radius: 28 }
  },
  {
    draw: icicle,
    positions: [[-52, 122, .12], [88, 181, -.11], [-119, 248, .1], [148, 314, -.14], [-183, 376, .08], [184, 374, -.1]],
    motion: { swing: .04, rise: 10, size: .1, sparks: '#c6f7ff', radius: 26 }
  },
  {
    draw: candyCane,
    positions: [[17, 91, .28], [-54, 183, -.3], [50, 237, .25], [-62, 294, .35], [87, 337, -.25], [-116, 363, -.28]],
    motion: { swing: .36, rise: 6, size: .1, sparks: '#ffdbdc', radius: 25 }
  },
  {
    draw: lantern,
    tile: { type: 'lanterns', zoom: 1.65, position: [0, 3] },
    positions: [[-31, 195], [31, 301], [-59, 325], [115, 355]],
    motion: { swing: .21, rise: 5, size: .09, sparks: '#ffd384', radius: 27 }
  },
  {
    draw: snowflake,
    tile: { type: 'snowflakes', zoom: 2.3 },
    positions: [[-5, 137], [9, 186], [-87, 258], [83, 262], [-11, 287], [-76, 345], [36, 361], [158, 374]],
    motion: { swing: .19, rise: 18, size: .15, sparks: '#c3edff', radius: 27 }
  },
  {
    draw: bow,
    positions: [[3, 57], [-27, 132], [44, 179], [-44, 236], [1, 268], [-121, 323], [124, 327], [-3, 379]],
    motion: { swing: .15, rise: 4, size: .24, sparks: '#ffc0d5', radius: 24 }
  },
  {
    draw: star,
    positions: [[0, -14]],
    motion: { swing: .06, rise: 8, size: .2, sparks: '#fff0b4', radius: 47 }
  }
];

const decorations = decorationGroups.flatMap(group =>
  group.positions.map((position, index) => ({ group, position, index })));
const gazeDecorations = new Map(decorationGroups.filter(group => group.tile).map(group =>
  [group.tile.type, decorations.filter(decoration => decoration.group === group)]));
const lightingOrder = [...decorations].sort((a, b) => b.position[1] - a.position[1]);
// Give Free Play a clear first response in the middle of the tree.
const [openingGarland] = decorations;
const individualOrder = [openingGarland, ...lightingOrder.filter(decoration => decoration !== openingGarland)];
export const decorationCount = decorations.length;

export function drawDecorationPreview(canvas, type) {
  const group = gazeDecorations.get(type)?.[0].group;
  if (!group) return;
  const ctx = canvas.getContext('2d');
  const { zoom, position = [0, 0] } = group.tile;
  const scale = canvas.width / 96 * zoom;
  ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  group.draw(ctx, position, 0, 1, true);
}

function glint(ctx, x, y, size) {
  const curve = size * .14;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + curve, y - curve, x + size, y);
  ctx.quadraticCurveTo(x + curve, y + curve, x, y + size);
  ctx.quadraticCurveTo(x - curve, y + curve, x - size, y);
  ctx.quadraticCurveTo(x - curve, y - curve, x, y - size);
  ctx.fill();
}

function drawSparkles(ctx, x, y, progress, color, radius) {
  ctx.save();
  ctx.globalAlpha *= .83 * (1 - progress);
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + progress * .35;
    const distance = radius * (.62 + .9 * progress) * (i % 2 ? 1 : .72);
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance;
    const size = (i % 3 + 2.5) * (1 - .35 * progress);
    glint(ctx, px, py, size);
  }
  ctx.restore();
}

function drawDecoration(ctx, { group, position, index }, progress, opacity, withSparkles, highlight) {
  ctx.save();
  ctx.globalAlpha = opacity;
  const [x, y] = position;
  if (highlight) glow(ctx, x, y, group.motion?.radius ?? 38, '#ffefac80');
  if (progress < 1 && group.motion) {
    const { swing, rise, size, sparks, radius } = group.motion;
    const settling = (1 - progress) ** 2;
    if (withSparkles) drawSparkles(ctx, x, y, progress, sparks, radius);
    ctx.translate(x, y - rise * settling);
    ctx.rotate(swing * settling * Math.cos(progress * Math.PI * 3));
    const scale = 1 - size * settling + size * .5 * Math.sin(Math.PI * progress);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
  }
  group.draw(ctx, position, index, progress);
  ctx.restore();
}

const finaleRandom = seededRandom(83);
const finaleSnow = Array.from({ length: 34 }, () => ({
  x: (finaleRandom() * 2 - 1) * 226,
  y: 14 + finaleRandom() * 407,
  drift: (finaleRandom() * 2 - 1) * 22,
  wait: .14 + finaleRandom() * .39,
  size: 1.15 + finaleRandom() * 1.65
}));
const starSparks = Array.from({ length: 32 }, (_, index) => ({
  angle: Math.PI * 2 * index / 32 + finaleRandom() * .23,
  radius: 55 + finaleRandom() * 121,
  size: 2.1 + finaleRandom() * 3.2,
  delay: finaleRandom() * .16
}));

function ribbonPoint(rise, direction) {
  return [
    direction * Math.sin(rise * Math.PI * 5.15 + .55) * 162 * (1 - rise),
    402 - 416 * rise
  ];
}

function drawFinaleRibbon(ctx, progress, { direction, gold, pale, accent, glow: halo }) {
  const rise = Math.min(1, progress / .56);
  const tail = Math.max(0, rise - .32);
  const opacity = Math.min(1, progress / .08, (.74 - progress) / .18);
  if (rise === tail || opacity <= 0) return;

  ctx.save();
  const [tailX, tailY] = ribbonPoint(tail, direction);
  const [headX, headY] = ribbonPoint(rise, direction);
  const gradient = ctx.createLinearGradient(0, tailY, 0, headY);
  gradient.addColorStop(0, `${gold}00`);
  gradient.addColorStop(.58, `${gold}d5`);
  gradient.addColorStop(1, pale);
  ctx.strokeStyle = gradient;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  for (let i = 1; i <= 24; i++) {
    const [x, y] = ribbonPoint(tail + (rise - tail) * i / 24, direction);
    ctx.lineTo(x, y);
  }
  ctx.globalAlpha = opacity * .24;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  glow(ctx, headX, headY, 33, halo);
  ctx.fillStyle = pale;
  glint(ctx, headX, headY, 7);

  for (let i = 1; i <= 22; i++) {
    const trail = i / 22;
    const position = rise - trail * .55;
    if (position < 0) continue;
    const [x, y] = ribbonPoint(position, direction);
    const drift = 8 + 30 * trail;
    ctx.globalAlpha = opacity * (1 - trail * .7);
    ctx.fillStyle = i % 3 ? gold : accent;
    glint(ctx, x + Math.sin(i * 2.4) * drift, y + Math.cos(i * 1.7) * drift, 2 + (i % 4) * .7);
  }
  ctx.restore();
}

function drawStarBurst(ctx, bloom, palette) {
  const pulse = Math.sin(Math.PI * bloom);
  ctx.save();
  ctx.translate(0, -14);
  ctx.globalAlpha = pulse;
  glow(ctx, 0, 0, 106 + 47 * bloom, palette.glow);
  glow(ctx, 0, 0, 49 + 28 * bloom, `${palette.pale}87`);
  ctx.rotate(.3 + .45 * bloom);
  drawSparkles(ctx, 0, 0, bloom, palette.pale, 60);
  ctx.restore();

  ctx.save();
  for (const [index, { angle, radius, size, delay }] of starSparks.entries()) {
    const age = (bloom - delay) / (.94 - delay);
    if (age < 0 || age >= 1) continue;
    const spread = radius * (1 - (1 - age) ** 2);
    const x = Math.cos(angle) * spread;
    const y = -14 + Math.sin(angle) * spread * .58 + 117 * age ** 2;
    ctx.globalAlpha = Math.sin(Math.PI * age) ** .74;
    ctx.fillStyle = index % 3 ? palette.pale : palette.accent;
    glint(ctx, x, y, size * (1 - .42 * age));
  }

  const waveY = -14 + 445 * bloom;
  for (const { position: [x, y] } of decorations) {
    const shine = Math.max(0, 1 - Math.abs(y - waveY) / 43);
    if (!shine) continue;
    ctx.globalAlpha = .7 * shine * pulse;
    glow(ctx, x, y, 21 + shine * 9, palette.glow);
    ctx.fillStyle = palette.pale;
    glint(ctx, x + 4, y - 6, 2 + 3.4 * shine);
  }
  ctx.restore();
}

function drawFinale(ctx, progress, palette) {
  const reflectedLight = Math.sin(Math.PI * progress);
  ctx.save();
  ctx.globalAlpha = .82 * reflectedLight;
  ctx.translate(0, 439);
  ctx.scale(1, .17);
  glow(ctx, 0, 0, 226, palette.glow);
  ctx.restore();

  const ripple = (progress - .72) / .28;
  if (ripple >= 0) {
    ctx.save();
    ctx.globalAlpha = .75 * Math.sin(Math.PI * ripple);
    ctx.strokeStyle = palette.pale;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 439, 45 + 183 * ripple, 7 + 24 * ripple, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  for (const [index, { x, y, drift, wait, size }] of finaleSnow.entries()) {
    const age = (progress - wait) / .48;
    if (age < 0 || age >= 1) continue;
    ctx.globalAlpha = .77 * Math.sin(Math.PI * age);
    disc(ctx, x + drift * age, y + 44 * age, size, index % 3 ? palette.pale : palette.accent);
  }
  ctx.restore();
  drawFinaleRibbon(ctx, progress, palette);
  if (progress >= .53) drawStarBurst(ctx, (progress - .53) / .47, palette);
}

const revealDuration = 2500;
const fadeDuration = 900;
export const finaleDuration = 4000;

const evergreenBounds = { left: -220, top: -8, width: 440, height: 472 };
const evergreenSprite = document.createElement('canvas');
const evergreenRatio = 3;
evergreenSprite.width = evergreenBounds.width * evergreenRatio;
evergreenSprite.height = evergreenBounds.height * evergreenRatio;
const spriteCtx = evergreenSprite.getContext('2d');
spriteCtx.setTransform(evergreenRatio, 0, 0, evergreenRatio,
  -evergreenBounds.left * evergreenRatio, -evergreenBounds.top * evergreenRatio);
evergreen(spriteCtx);

export function createTreeScene(canvas, { fullyLit = false, skyClearance = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Map();
  const gazePositions = new Map();
  let backdrop = { scenery: winterScenes[0], canvas: document.createElement('canvas') };
  let previousBackdrop = null;
  let fadeStartedAt = null;
  let highlighted = new Set();
  let finaleStartedAt = null;
  let frameId = 0;
  let timeoutId;
  let lastPaint = -Infinity;
  let viewport = { width: 0, height: 0 };

  if (fullyLit) {
    for (const decoration of decorations) {
      visible.set(decoration, { revealedAt: -Infinity, fadeAt: Infinity, initialOpacity: 1 });
    }
  }

  function drawForeground(layer, opacity) {
    ctx.save();
    ctx.setTransform(...layer.treeTransform);
    ctx.globalAlpha = opacity;
    layer.scenery.foreground(ctx);
    ctx.restore();
  }

  function paint(now) {
    frameId = 0;
    if (!viewport.width || !viewport.height) return;
    lastPaint = now;

    const animate = !reducedMotion.matches;
    const fadeLength = animate ? fadeDuration : 0;
    const blend = animate && previousBackdrop ? sceneryFadeProgress(now, fadeStartedAt) : 1;
    if (blend === 1) previousBackdrop = null;
    ctx.drawImage((previousBackdrop ?? backdrop).canvas, 0, 0);
    if (previousBackdrop) {
      ctx.globalAlpha = blend;
      ctx.drawImage(backdrop.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }

    const treeTransform = previousBackdrop
      ? backdrop.treeTransform.map((target, index) => {
        const start = previousBackdrop.treeTransform[index];
        return start + (target - start) * blend;
      })
      : backdrop.treeTransform;
    ctx.save();
    ctx.setTransform(...treeTransform);
    const { left, top, width, height } = evergreenBounds;
    ctx.drawImage(evergreenSprite, left, top, width, height);
    ctx.restore();
    if (previousBackdrop) drawForeground(previousBackdrop, 1 - blend);
    drawForeground(backdrop, blend);

    ctx.save();
    ctx.setTransform(...treeTransform);
    let needsFrame = Boolean(previousBackdrop);
    let nextFadeAt = Infinity;
    for (const decoration of decorations) {
      const appearance = visible.get(decoration);
      if (!appearance) continue;

      const { revealedAt, fadeAt, initialOpacity } = appearance;
      if (now >= fadeAt + fadeLength) {
        visible.delete(decoration);
        continue;
      }
      const progress = animate ? Math.max(0, Math.min(1, (now - revealedAt) / revealDuration)) : 1;
      const revealOpacity = initialOpacity + (1 - initialOpacity) * Math.min(1, progress * 4);
      const fadeOpacity = now < fadeAt ? 1 : 1 - (now - fadeAt) / fadeLength;
      drawDecoration(ctx, decoration, progress, revealOpacity * fadeOpacity,
        Number.isFinite(fadeAt), !animate && highlighted.has(decoration));
      needsFrame ||= progress < 1 || now >= fadeAt;
      nextFadeAt = Math.min(nextFadeAt, fadeAt);
    }
    if (animate && finaleStartedAt !== null) {
      const progress = Math.max(0, (now - finaleStartedAt) / finaleDuration);
      if (progress < 1) {
        drawFinale(ctx, progress, backdrop.scenery.finale);
        needsFrame = true;
      }
    }
    ctx.restore();
    if (needsFrame) frameId = requestAnimationFrame(animateFrame);
    else if (Number.isFinite(nextFadeAt)) timeoutId = setTimeout(redraw, Math.max(1, nextFadeAt - now));
  }

  function animateFrame(now) {
    if (now - lastPaint >= 30) paint(now);
    else frameId = requestAnimationFrame(animateFrame);
  }

  function redraw() {
    clearTimeout(timeoutId);
    cancelAnimationFrame(frameId);
    paint(performance.now());
  }

  function paintBackdrop(layer, width, height, ratio) {
    const { scenery, canvas: surface } = layer;
    surface.width = canvas.width;
    surface.height = canvas.height;
    const backdropCtx = surface.getContext('2d');
    const ground = height * (width / height < .8 ? .79 : .863);
    const narrowCabin = scenery.background && isNarrowCabin(width, height);
    const scale = Math.min(width / (narrowCabin ? 600 : 472), height / 565, (ground - height * skyClearance) / 473);
    const treeX = width * (narrowCabin ? .625 : .5);
    const treeY = ground - scale * 430;
    layer.treeTransform = [scale * ratio, 0, 0, scale * ratio, treeX * ratio, treeY * ratio];

    backdropCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (scenery.background) scenery.background(backdropCtx, width, height, ground, treeX);
    else winterLandscape(backdropCtx, width, height, ground, scenery);
    if (fullyLit) scenery.ambient?.(backdropCtx, width, height, 0);
  }

  function rebuildBackdrop() {
    const { width, height } = viewport;
    if (width && height) {
      const ratio = Math.min(devicePixelRatio, 2, 2640 / width, 1800 / height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      paintBackdrop(backdrop, width, height, ratio);
      if (previousBackdrop) paintBackdrop(previousBackdrop, width, height, ratio);
    }
    redraw();
  }

  const observer = new ResizeObserver(([entry]) => {
    viewport = entry.contentRect;
    rebuildBackdrop();
  });
  observer.observe(canvas);
  reducedMotion.addEventListener('change', redraw);

  function lightDecorations(selection, now, duration) {
    highlighted = new Set(selection);
    for (const decoration of highlighted) {
      const stillLit = now < (visible.get(decoration)?.fadeAt ?? 0);
      visible.set(decoration, {
        revealedAt: now,
        fadeAt: now + duration,
        initialOpacity: stillLit ? 1 : .8
      });
    }
    redraw();
  }

  return {
    setScenery(next, transitionAt = null) {
      if (next === backdrop.scenery) return;
      fadeStartedAt = transitionAt;
      previousBackdrop = transitionAt !== null && !reducedMotion.matches ? backdrop : null;
      if (previousBackdrop) backdrop = { scenery: next, canvas: document.createElement('canvas') };
      else backdrop.scenery = next;
      rebuildBackdrop();
    },
    lightSection(section, count, now, duration) {
      const order = count === decorationCount ? individualOrder : lightingOrder;
      const first = Math.floor(section * decorationCount / count);
      const end = Math.floor((section + 1) * decorationCount / count);
      lightDecorations(order.slice(first, end), now, duration);
    },
    lightDecoration(type, now, duration) {
      const choices = gazeDecorations.get(type);
      if (!choices) return;
      const index = gazePositions.get(type) ?? 0;
      lightDecorations([choices[index]], now, duration);
      gazePositions.set(type, (index + 1) % choices.length);
    },
    celebrate(now) {
      finaleStartedAt = now;
      highlighted.clear();
      for (const decoration of decorations) {
        visible.set(decoration, { revealedAt: -Infinity, fadeAt: Infinity, initialOpacity: 1 });
      }
      redraw();
    },
    reset() {
      finaleStartedAt = null;
      previousBackdrop = null;
      visible.clear();
      gazePositions.clear();
      highlighted.clear();
      redraw();
    }
  };
}
