function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function disc(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  disc(ctx, x, y, radius, gradient);
}

function distantPine(ctx, x, bottom, height, width, color) {
  const y = bottom - height;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width * .54, y + height * .51);
  ctx.lineTo(x + width * .28, y + height * .45);
  ctx.lineTo(x + width * .79, y + height * .76);
  ctx.lineTo(x + width * .49, y + height * .70);
  ctx.lineTo(x + width, bottom);
  ctx.lineTo(x - width, bottom);
  ctx.lineTo(x - width * .49, y + height * .70);
  ctx.lineTo(x - width * .79, y + height * .76);
  ctx.lineTo(x - width * .28, y + height * .45);
  ctx.lineTo(x - width * .54, y + height * .51);
  ctx.closePath();
  ctx.fill();
}

function winterLandscape(ctx, w, h, ground) {
  const random = seededRandom(45);
  const horizon = ground - h * .1;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a172e');
  sky.addColorStop(.45, '#2a4963');
  sky.addColorStop(.72, '#70929d');
  sky.addColorStop(1, '#94adb6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * .25, horizon, Math.max(w, h) * .63, '#a9bdc35c');

  for (let i = 0; i < 112; i++) {
    const radius = .4 + random() * 1.05;
    const x = random() * w;
    const y = random() * horizon * .82;
    disc(ctx, x, y, radius, i % 8 === 0 ? '#f9f0cf9c' : '#d4e8ec47');
  }

  const moonX = w * .205;
  const moonY = h * .225;
  const moonRadius = Math.max(10, Math.min(39, Math.min(w, h) * .05));
  glow(ctx, moonX, moonY, moonRadius * 4.6, '#f6e8c64e');
  const moon = ctx.createLinearGradient(moonX, moonY - moonRadius, moonX, moonY + moonRadius);
  moon.addColorStop(0, '#fff5da');
  moon.addColorStop(1, '#d8d5c4');
  disc(ctx, moonX, moonY, moonRadius, moon);
  disc(ctx, moonX - moonRadius * .31, moonY + moonRadius * .16, moonRadius * .23, '#9d9b991e');
  disc(ctx, moonX + moonRadius * .36, moonY - moonRadius * .27, moonRadius * .12, '#9d9b9924');

  ctx.fillStyle = '#66848e';
  ctx.beginPath();
  ctx.moveTo(0, horizon - h * .21);
  ctx.bezierCurveTo(w * .22, horizon - h * .28, w * .38, horizon - h * .04, w * .58, horizon - h * .1);
  ctx.bezierCurveTo(w * .78, horizon - h * .14, w * .9, horizon - h * .3, w, horizon - h * .22);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  for (let layer = 0; layer < 2; layer++) {
    const count = Math.max(20, Math.round(w / (layer ? 27 : 18)));
    for (let i = 0; i <= count; i++) {
      const progress = i / count;
      const x = (progress + (random() - .5) / count) * w;
      const edge = Math.abs(progress - .5) * 2;
      const base = horizon + h * (.025 + layer * .065 + .06 * Math.sin(progress * Math.PI));
      const height = h * (.065 + random() * .12 + .07 * edge + layer * .02);
      distantPine(ctx, x, base, height, height * (.2 + random() * .12), layer ? '#365660' : '#51747f');
    }
  }

  const snow = ctx.createLinearGradient(0, horizon, 0, h);
  snow.addColorStop(0, '#a8c6ce');
  snow.addColorStop(.5, '#d7e7e7');
  snow.addColorStop(1, '#a1bfca');
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(0, horizon + h * .022);
  ctx.bezierCurveTo(w * .22, horizon - h * .065, w * .32, horizon + h * .17, w * .62, horizon + h * .052);
  ctx.quadraticCurveTo(w * .86, horizon - h * .015, w, horizon + h * .025);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  ctx.fillStyle = '#eef4f38a';
  ctx.beginPath();
  ctx.moveTo(0, ground + h * .06);
  ctx.bezierCurveTo(w * .24, ground + h * .1, w * .61, ground - h * .037, w, ground + h * .075);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  for (let i = 0; i < 54; i++) {
    const x = random() * w;
    const y = ground - h * .02 + random() * (h - ground + h * .02);
    disc(ctx, x, y, .65 + random() * 1.3, '#fffef88e');
  }
}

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

function garland(ctx, [, y, width, tilt, dip], strand, progress) {
  ctx.beginPath();
  ctx.moveTo(-width, y);
  ctx.quadraticCurveTo(0, y + dip * 2, width, y + tilt);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#cfc08d82';
  ctx.stroke();

  const bulbIntervals = Math.round(width / 6.5);
  const wave = progress * 1.3 - .15;
  for (let i = 0; i <= bulbIntervals; i++) {
    const t = i / bulbIntervals;
    const x = (2 * t - 1) * width;
    const bulbY = y + 4 * (1 - t) * t * dip + t * t * tilt;
    const [light, halo] = bulbColors[(i + 2 * strand) % bulbColors.length];
    const shine = Math.max(0, 1 - Math.abs(t - wave) / .15);
    glow(ctx, x, bulbY, 16 + 13 * shine, halo);
    disc(ctx, x, bulbY, 3.9 + 1.9 * shine, light);
    disc(ctx, x - .5, bulbY - .7, 1.55 + shine, '#fffef2');
  }
}

const baubleColors = [
  ['#ffe0cd', '#f98274', '#ce4346', '#70263c', '#f680667f'],
  ['#f6f8ff', '#a9ccff', '#4f91dc', '#2d427b', '#7eb7ff7f'],
  ['#fffae2', '#ffe29a', '#e4a54c', '#93663a', '#ffd77c87'],
  ['#fde6ff', '#d8a9fa', '#a060b9', '#623676', '#e4a2ff80']
];

function bauble(ctx, [x, y], index) {
  const [shine, light, color, shade, halo] = baubleColors[index % baubleColors.length];
  glow(ctx, x, y, 23, halo);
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

function lantern(ctx, [x, y], _index, progress) {
  ctx.translate(x, y);
  glow(ctx, 0, 0, 38 + 14 * (1 - progress), '#ffbb678e');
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

function snowflake(ctx, [x, y]) {
  glow(ctx, x, y, 25, '#b4ebff90');
  ctx.translate(x, y);
  ctx.strokeStyle = '#d7f7ff';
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
    positions: [[-31, 195], [31, 301], [-59, 325], [115, 355]],
    motion: { swing: .21, rise: 5, size: .09, sparks: '#ffd384', radius: 27 }
  },
  {
    draw: snowflake,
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
const lightingOrder = [...decorations].sort((a, b) => b.position[1] - a.position[1]);
// Give Free Play a clear first response in the middle of the tree.
const [openingGarland] = decorations;
const individualOrder = [openingGarland, ...lightingOrder.filter(decoration => decoration !== openingGarland)];
export const decorationCount = decorations.length;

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
const finaleSnow = Array.from({ length: 34 }, (_, index) => ({
  x: (finaleRandom() * 2 - 1) * 226,
  y: 14 + finaleRandom() * 407,
  drift: (finaleRandom() * 2 - 1) * 22,
  wait: .14 + finaleRandom() * .39,
  size: 1.15 + finaleRandom() * 1.65,
  color: index % 3 ? '#ffebbb' : '#d3f5ff'
}));

function ribbonPoint(rise) {
  return [
    Math.sin(rise * Math.PI * 5.15 + .55) * 162 * (1 - rise),
    402 - 416 * rise
  ];
}

function drawFinaleRibbon(ctx, progress) {
  const rise = Math.min(1, progress / .71);
  const tail = Math.max(0, rise - .32);
  const opacity = Math.min(1, progress / .08, (.96 - progress) / .25);
  if (rise === tail || opacity <= 0) return;

  ctx.save();
  const [tailX, tailY] = ribbonPoint(tail);
  const [headX, headY] = ribbonPoint(rise);
  const gold = ctx.createLinearGradient(0, tailY, 0, headY);
  gold.addColorStop(0, '#ecb46b00');
  gold.addColorStop(.58, '#ffd483c7');
  gold.addColorStop(1, '#fff8d9');
  ctx.strokeStyle = gold;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  for (let i = 1; i <= 24; i++) {
    const [x, y] = ribbonPoint(tail + (rise - tail) * i / 24);
    ctx.lineTo(x, y);
  }
  ctx.globalAlpha = opacity * .24;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  glow(ctx, headX, headY, 32, '#ffde838a');
  ctx.fillStyle = '#fff9db';
  glint(ctx, headX, headY, 7);

  for (let i = 1; i <= 22; i++) {
    const trail = i / 22;
    const position = rise - trail * .55;
    if (position < 0) continue;
    const [x, y] = ribbonPoint(position);
    const drift = 8 + 30 * trail;
    ctx.globalAlpha = opacity * (1 - trail * .7);
    ctx.fillStyle = i % 3 ? '#ffdfa3' : '#d7f6ff';
    glint(ctx, x + Math.sin(i * 2.4) * drift, y + Math.cos(i * 1.7) * drift, 2 + (i % 4) * .7);
  }
  ctx.restore();
}

function drawFinale(ctx, progress) {
  ctx.save();
  ctx.globalAlpha = .66 * Math.sin(Math.PI * progress);
  ctx.translate(0, 430);
  ctx.scale(1, .16);
  glow(ctx, 0, 0, 220, '#ffdc9cbd');
  ctx.restore();

  ctx.save();
  for (const { x, y, drift, wait, size, color } of finaleSnow) {
    const age = (progress - wait) / .48;
    if (age < 0 || age >= 1) continue;
    ctx.globalAlpha = .77 * Math.sin(Math.PI * age);
    disc(ctx, x + drift * age, y + 42 * age, size, color);
  }
  ctx.restore();
  drawFinaleRibbon(ctx, progress);

  const bloom = (progress - .65) / .35;
  if (bloom < 0) return;
  ctx.save();
  ctx.translate(0, -14);
  ctx.globalAlpha = Math.sin(Math.PI * bloom);
  glow(ctx, 0, 0, 106 + 47 * bloom, '#ffd77cb8');
  glow(ctx, 0, 0, 47 + 26 * bloom, '#fff2bd7a');
  ctx.rotate(.3 + .45 * bloom);
  drawSparkles(ctx, 0, 0, bloom, '#fff1b5', 62);
  ctx.rotate(Math.PI / 6);
  drawSparkles(ctx, 0, 0, bloom, '#d5f7ff', 44);
  ctx.restore();
}

const revealDuration = 2500;
const fadeDuration = 900;
export const finaleDuration = 3000;

export function createTreeScene(canvas, { fullyLit = false, skyClearance = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backdropCtx = backdrop.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Map();
  let highlighted = new Set();
  let finaleStartedAt = null;
  let frameId = 0;
  let timeoutId;
  let lastPaint = -Infinity;
  let treeTransform;

  if (fullyLit) {
    for (const decoration of decorations) {
      visible.set(decoration, { revealedAt: -Infinity, fadeAt: Infinity, initialOpacity: 1 });
    }
  }

  function paint(now) {
    frameId = 0;
    if (!treeTransform) return;
    lastPaint = now;

    const animate = !reducedMotion.matches;
    const fadeLength = animate ? fadeDuration : 0;
    ctx.drawImage(backdrop, 0, 0);
    ctx.save();
    ctx.setTransform(...treeTransform);
    let needsFrame = false;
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
        drawFinale(ctx, progress);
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

  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) {
      treeTransform = undefined;
      redraw();
      return;
    }

    const ratio = Math.min(devicePixelRatio, 2, 2640 / width, 1800 / height);
    canvas.width = backdrop.width = Math.round(width * ratio);
    canvas.height = backdrop.height = Math.round(height * ratio);
    const ground = height * (width / height < .8 ? .79 : .863);
    const scale = Math.min(width / 472, height / 565, (ground - height * skyClearance) / 473);
    const treeX = width / 2;
    const treeY = ground - scale * 430;
    treeTransform = [scale * ratio, 0, 0, scale * ratio, treeX * ratio, treeY * ratio];

    backdropCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    winterLandscape(backdropCtx, width, height, ground);
    backdropCtx.setTransform(...treeTransform);
    evergreen(backdropCtx);
    redraw();
  });
  observer.observe(canvas);
  reducedMotion.addEventListener('change', redraw);

  return {
    lightSection(section, count, now, duration) {
      const order = count === decorationCount ? individualOrder : lightingOrder;
      const first = Math.floor(section * decorationCount / count);
      const end = Math.floor((section + 1) * decorationCount / count);
      highlighted = new Set(order.slice(first, end));
      for (const decoration of highlighted) {
        const stillLit = now < (visible.get(decoration)?.fadeAt ?? 0);
        visible.set(decoration, {
          revealedAt: now,
          fadeAt: now + duration,
          initialOpacity: stillLit ? 1 : .8
        });
      }
      redraw();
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
      visible.clear();
      highlighted.clear();
      redraw();
    }
  };
}
