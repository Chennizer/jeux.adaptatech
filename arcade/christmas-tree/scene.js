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

function lights(ctx, emphasis) {
  const strands = [[67, 22, 2, 9], [106, 42, -5, 18], [172, 76, 14, 21],
    [246, 112, -14, 26], [317, 150, 11, 27], [366, 172, -9, 27]];
  const bulbs = [
    ['#ffe78a', '#ffc34aab'], ['#ff9da8', '#fa467aab'], ['#a4eeff', '#36c7faab'],
    ['#c6ffc0', '#62e580ab'], ['#e3bbff', '#b588ffb0'], ['#ffca9a', '#ff8d55ab']
  ];
  for (const [strand, [y, width, tilt, dip]] of strands.entries()) {
    ctx.beginPath();
    ctx.moveTo(-width, y);
    ctx.quadraticCurveTo(0, y + dip * 2, width, y + tilt);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#cfc08d82';
    ctx.stroke();

    const bulbIntervals = Math.round(width / 6.5);
    for (let i = 0; i <= bulbIntervals; i++) {
      const t = i / bulbIntervals;
      const x = (2 * t - 1) * width;
      const bulbY = y + 4 * (1 - t) * t * dip + t * t * tilt;
      const [light, halo] = bulbs[(i + 2 * strand) % bulbs.length];
      glow(ctx, x, bulbY, 16 + 8 * emphasis, halo);
      disc(ctx, x, bulbY, 3.9 + emphasis, light);
      disc(ctx, x - .5, bulbY - .7, 1.55, '#fffef2');
    }
  }
}

function baubles(ctx, emphasis) {
  const positions = [[-16, 79], [35, 136], [-46, 158], [70, 207], [-77, 214], [22, 226],
    [-96, 293], [52, 283], [115, 306], [-145, 351], [-30, 362], [73, 374], [144, 350]];
  const colors = [
    ['#ffe0cd', '#f98274', '#ce4346', '#70263c', '#f680667f'],
    ['#f6f8ff', '#a9ccff', '#4f91dc', '#2d427b', '#7eb7ff7f'],
    ['#fffae2', '#ffe29a', '#e4a54c', '#93663a', '#ffd77c87'],
    ['#fde6ff', '#d8a9fa', '#a060b9', '#623676', '#e4a2ff80']
  ];
  for (const [index, [x, y]] of positions.entries()) {
    const [shine, light, color, shade, halo] = colors[index % colors.length];
    glow(ctx, x, y, 23 + 9 * emphasis, halo);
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
}

function candyCanes(ctx, emphasis) {
  const positions = [[17, 91, .28], [-54, 183, -.3], [50, 237, .25],
    [-62, 294, .35], [87, 337, -.25], [-116, 363, -.28]];
  for (const [x, y, angle] of positions) {
    glow(ctx, x, y, 20 + emphasis * 8, '#ffedef4b');
    ctx.save();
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
    ctx.restore();
  }
}

function snowflakes(ctx, emphasis) {
  const positions = [[-5, 137], [9, 186], [-87, 258], [83, 262], [-11, 287], [-76, 345], [36, 361], [158, 374]];
  for (const [x, y] of positions) {
    glow(ctx, x, y, 25 + emphasis * 9, '#b4ebff90');
    ctx.save();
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
    ctx.restore();
  }
}

function bows(ctx, emphasis) {
  const positions = [[3, 57], [-27, 132], [44, 179], [-44, 236], [1, 268], [-121, 323], [124, 327], [-3, 379]];
  for (const [x, y] of positions) {
    glow(ctx, x, y, 24 + emphasis * 8, '#f894ba60');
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
}

function star(ctx, emphasis) {
  const y = -14;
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

export const decorationGroups = [
  { draw: lights, name: { en: 'Fairy lights', fr: 'Guirlandes lumineuses', ja: '電飾' } },
  { draw: baubles, name: { en: 'Colorful ornaments', fr: 'Boules multicolores', ja: 'カラフルなオーナメント' } },
  { draw: candyCanes, name: { en: 'Candy canes', fr: 'Cannes de bonbon', ja: 'キャンディケイン' } },
  { draw: snowflakes, name: { en: 'Snowflakes', fr: 'Flocons', ja: '雪の結晶' } },
  { draw: bows, name: { en: 'Ribbons', fr: 'Rubans', ja: 'リボン' } },
  { draw: star, name: { en: 'Star', fr: 'Étoile', ja: '星' } }
];

export function createTreeScene(canvas, { fullyLit = false, skyClearance = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const backdropCtx = backdrop.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const revealTimes = [];
  let highlighted = -1;
  let frameId = 0;
  let treeTransform;
  if (fullyLit) revealTimes.push(...decorationGroups.map(() => -Infinity));

  function paint(now) {
    frameId = 0;
    if (!treeTransform) return;

    ctx.drawImage(backdrop, 0, 0);
    ctx.save();
    ctx.setTransform(...treeTransform);
    let animating = false;
    for (const [index, revealedAt] of revealTimes.entries()) {
      const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - revealedAt) / 220));
      animating ||= progress < 1;
      ctx.globalAlpha = .55 + .45 * (1 - (1 - progress) ** 2);
      decorationGroups[index].draw(ctx, highlighted === index ? 1 : 0);
    }
    ctx.restore();
    if (animating) frameId = requestAnimationFrame(paint);
  }

  function redraw() {
    cancelAnimationFrame(frameId);
    paint(performance.now());
  }

  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;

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

  return {
    lightNext() {
      const index = revealTimes.length;
      revealTimes.push(performance.now());
      redraw();
      return index;
    },
    highlight(index) {
      highlighted = index;
      redraw();
    },
    reset() {
      revealTimes.length = 0;
      highlighted = -1;
      redraw();
    }
  };
}
