import { disc, glow, seededRandom } from './canvas-art.js';

function fillPath(ctx, path, color) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(path));
}

function snowShadow(ctx, x, y, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, .19);
  glow(ctx, 0, 0, width, '#34465885');
  ctx.restore();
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

function drawCottage(ctx, x, y, size, wall) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  snowShadow(ctx, 3, 0, 55);
  fillPath(ctx, 'M-28 -33 L18 -38 L18 0 L-28 0Z', wall);
  fillPath(ctx, 'M18 -38 L34 -29 L34 -4 L18 0Z', '#3e4251');
  fillPath(ctx, 'M16 -65 H24 V-36 H16Z', '#545360');
  fillPath(ctx, 'M14 -65 Q19 -69 26 -65 L25 -62 H15Z', '#d9e7e9');
  fillPath(ctx, 'M-36 -29 L-7 -60 L24 -34 L38 -29 L36 -24 L19 -30 L-34 -24Z', '#424c59');
  fillPath(ctx, 'M-37 -30 Q-23 -45 -9 -61 Q-6 -63 -2 -59 L26 -36 Q36 -31 39 -29 L36 -27 Q30 -27 22 -32 L-31 -26Z', '#e0e9ee');

  for (const [windowX, windowY] of [[-19, -22], [3, -24]]) {
    glow(ctx, windowX + 5, windowY + 5, 16, '#ffcf7466');
    ctx.fillStyle = '#5a4748';
    ctx.fillRect(windowX - 1, windowY - 1, 12, 13);
    ctx.fillStyle = '#ffdc97';
    ctx.fillRect(windowX, windowY, 10, 10);
    ctx.fillStyle = '#996446';
    ctx.fillRect(windowX + 4, windowY, 1.6, 10);
    ctx.fillRect(windowX, windowY + 4, 10, 1.6);
  }
  ctx.fillStyle = '#574852';
  ctx.fillRect(-10, -13, 9, 13);
  disc(ctx, -3, -5, 1, '#d7ad68');
  fillPath(ctx, 'M-29 -2 Q-16 2 -7 -1 Q8 2 19 -2 L21 2 H-30Z', '#d5e3e8');
  ctx.restore();
}

function drawVillage(ctx, w, h, horizon) {
  const size = Math.max(.53, Math.min(1.1, Math.min(w, h) / 660));
  const homes = [
    [.07, .039, .65, '#6a5864'], [.24, .061, .68, '#6f626c'],
    [.155, .072, .92, '#89675e'], [.89, .049, .62, '#705961'],
    [.816, .073, .84, '#80605e'], [.968, .075, .73, '#6b606e']
  ];
  for (const [x, y, scale, color] of homes) {
    drawCottage(ctx, w * x, horizon + h * y, size * scale, color);
  }
}

function drawAurora(ctx, w, h) {
  const curtain = ctx.createLinearGradient(0, h * .06, 0, h * .52);
  curtain.addColorStop(0, '#77dfbd00');
  curtain.addColorStop(.31, '#76ebae42');
  curtain.addColorStop(.54, '#74cde04b');
  curtain.addColorStop(.77, '#9d8fe219');
  curtain.addColorStop(1, '#8d8ce200');
  ctx.fillStyle = curtain;
  ctx.beginPath();
  ctx.moveTo(-w * .12, h * .43);
  ctx.bezierCurveTo(w * .14, h * .08, w * .35, h * .42, w * .60, h * .22);
  ctx.bezierCurveTo(w * .80, h * .06, w * .98, h * .23, w * 1.1, h * .09);
  ctx.lineTo(w * 1.1, h * .19);
  ctx.bezierCurveTo(w * .99, h * .34, w * .82, h * .18, w * .63, h * .34);
  ctx.bezierCurveTo(w * .36, h * .54, w * .15, h * .21, -w * .12, h * .55);
  ctx.fill();

  ctx.strokeStyle = '#94e1c231';
  ctx.lineWidth = Math.max(1.4, h * .006);
  ctx.beginPath();
  ctx.moveTo(-w * .08, h * .39);
  ctx.bezierCurveTo(w * .15, h * .15, w * .35, h * .46, w * .62, h * .255);
  ctx.bezierCurveTo(w * .80, h * .115, w * .97, h * .27, w * 1.08, h * .13);
  ctx.stroke();
}

function drawPond(ctx, w, h, _horizon, ground) {
  ctx.save();
  ctx.translate(w * .82, ground + h * .042);
  ctx.scale(w * .29, h * .092);
  fillPath(ctx, 'M-1.02 .21 Q-1.16 -.25 -.43 -.66 Q.12 -1 1.01 -.57 L1.35 .59 Q.74 1.03 -.12 .96 Q-.82 .79 -1.02 .21Z', '#d1e2ee');

  const outline = new Path2D('M-.98 .16 Q-1.05 -.24 -.37 -.6 Q.12 -.89 .99 -.49 L1.26 .55 Q.73 .91 -.12 .85 Q-.78 .69 -.98 .16Z');
  const ice = ctx.createLinearGradient(0, -.75, 0, .9);
  ice.addColorStop(0, '#617f9d');
  ice.addColorStop(.56, '#8fb7c9');
  ice.addColorStop(1, '#a7c4d7');
  ctx.fillStyle = ice;
  ctx.fill(outline);
  ctx.clip(outline);
  for (let i = 0; i < 9; i++) {
    const y = -.52 + i * .153;
    const length = .065 + i * .026;
    ctx.fillStyle = i % 2 ? '#e8ebf04f' : '#fae9d581';
    ctx.fillRect(-.27 - length / 2, y, length, .027);
  }
  ctx.strokeStyle = '#eff9ff83';
  ctx.lineWidth = .013;
  ctx.beginPath();
  ctx.moveTo(-.62, .29);
  ctx.lineTo(-.25, .33);
  ctx.lineTo(-.03, .20);
  ctx.lineTo(.30, .28);
  ctx.lineTo(.64, .21);
  ctx.moveTo(.33, .28);
  ctx.lineTo(.47, .39);
  ctx.lineTo(.75, .48);
  ctx.moveTo(-.49, -.20);
  ctx.quadraticCurveTo(-.13, -.33, .34, -.31);
  ctx.stroke();
  ctx.restore();
}

function parcel(ctx, x, y, size, color, side, ribbon) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  snowShadow(ctx, 4, 0, 32);
  fillPath(ctx, 'M-23 -25 H13 V0 H-23Z', color);
  fillPath(ctx, 'M13 -25 L24 -32 V-7 L13 0Z', side);
  fillPath(ctx, 'M-23 -25 L-12 -33 L24 -32 L13 -25Z', color);
  fillPath(ctx, 'M-23 -25 L-12 -33 L24 -32 L13 -25Z', '#ffffff32');
  fillPath(ctx, 'M-9 -25 H-3 V0 H-9Z M-9 -25 L2 -32 H8 L-3 -25Z', ribbon);
  fillPath(ctx, 'M13 -16 L24 -23 V-18 L13 -11Z', ribbon);
  ctx.strokeStyle = ribbon;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.bezierCurveTo(-16, -36, -11, -44, -4, -38);
  ctx.quadraticCurveTo(2, -35, 0, -31);
  ctx.bezierCurveTo(5, -43, 19, -39, 10, -33);
  ctx.quadraticCurveTo(5, -30, 0, -31);
  ctx.stroke();
  disc(ctx, 0, -31, 2, ribbon);
  ctx.restore();
}

function drawVillageGifts(ctx) {
  parcel(ctx, -74, 440, .88, '#b94c5d', '#874654', '#ffd889');
  parcel(ctx, -39, 449, .62, '#7ba39a', '#4c7979', '#fff0c4');
  parcel(ctx, 58, 443, .79, '#c8955e', '#9c6b50', '#ffedbd');
}

function drawSnowman(ctx) {
  ctx.save();
  ctx.translate(-192, 454);
  ctx.scale(.86, .86);
  snowShadow(ctx, 0, 0, 33);
  const snow = ctx.createLinearGradient(-18, -48, 22, -14);
  snow.addColorStop(0, '#f6f9f6');
  snow.addColorStop(.63, '#d7e8ec');
  snow.addColorStop(1, '#98b7ca');
  disc(ctx, 0, -22, 22, snow);
  disc(ctx, 0, -49, 16, snow);
  disc(ctx, 1, -70, 12, snow);
  ctx.strokeStyle = '#644b53';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M-12 -45 L-25 -54 L-31 -63 M-25 -54 L-33 -53 M13 -48 L26 -55 L31 -65 M26 -55 L34 -58'));
  fillPath(ctx, 'M-13 -63 Q0 -57 13 -64 L13 -59 Q2 -53 -13 -57Z M9 -59 L15 -44 L9 -42 L4 -58Z', '#b95362');
  fillPath(ctx, 'M-11 -77 Q1 -73 14 -79 L14 -75 Q0 -71 -14 -74Z M-8 -76 L-10 -89 L9 -91 L11 -77Z', '#354253');
  disc(ctx, -3, -72, 1.55, '#43505d');
  disc(ctx, 6, -73, 1.55, '#43505d');
  fillPath(ctx, 'M1 -68 L14 -66 L1 -65Z', '#d69560');
  disc(ctx, 1, -48, 1.8, '#54636f');
  disc(ctx, 1, -38, 1.8, '#54636f');
  ctx.restore();
  parcel(ctx, 62, 441, .63, '#7889af', '#545c89', '#e7dfaa');
}

function drawSled(ctx) {
  ctx.save();
  ctx.translate(132, 439);
  snowShadow(ctx, 0, 8, 58);
  ctx.strokeStyle = '#6d4e43';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M-41 0 Q-29 4 6 4 H38 Q47 3 50 -6 M-24 3 L-17 -16 M23 3 L28 -14'));
  fillPath(ctx, 'M-42 -17 L37 -20 L43 -13 L-35 -10Z', '#a4735a');
  ctx.strokeStyle = '#e2b084';
  ctx.lineWidth = 1.5;
  ctx.stroke(new Path2D('M-33 -15 L34 -17 M-30 -12 L39 -15'));
  ctx.restore();
  parcel(ctx, 126, 425, .78, '#a85473', '#794459', '#ffe0ad');
  parcel(ctx, 155, 422, .56, '#637fa9', '#465d86', '#e7f1eb');
}

export const winterScenes = [
  {
    seed: 45,
    sky: ['#111b33', '#3b5570', '#8293a2', '#a7b9c3'],
    haze: '#dbb8a64a',
    moon: .185,
    hill: '#6d8290',
    forest: ['#54717e', '#3b5363'],
    snow: ['#a9c1cb', '#dbe8e8', '#a4bfcc'],
    landscape: drawVillage,
    foreground: drawVillageGifts,
    finale: { direction: 1, gold: '#ffda95', pale: '#fff3c9', accent: '#f7bcb7', glow: '#ffcc8199' }
  },
  {
    seed: 62,
    sky: ['#07192b', '#1c4964', '#729c9d', '#99b6c0'],
    haze: '#a5d5c750',
    moon: .806,
    hill: '#557d87',
    forest: ['#426d78', '#2b5260'],
    snow: ['#9dbdc9', '#d9eaeb', '#99b8c9'],
    drawSky: drawAurora,
    foreground: drawSnowman,
    finale: { direction: -1, gold: '#c2ebbc', pale: '#fff6cc', accent: '#b9efff', glow: '#b5efc795' }
  },
  {
    seed: 79,
    sky: ['#141d3c', '#485378', '#8797aa', '#acbed0'],
    haze: '#d7c4d654',
    moon: .745,
    hill: '#717e9d',
    forest: ['#526681', '#3a536d'],
    snow: ['#a0bacd', '#dce9f1', '#afc4d9'],
    landscape: drawPond,
    foreground: drawSled,
    finale: { direction: 1, gold: '#edcfff', pale: '#fff0d9', accent: '#a9eaff', glow: '#ddbdff97' }
  }
];

export function winterLandscape(ctx, w, h, ground, scene) {
  const random = seededRandom(scene.seed);
  const horizon = ground - h * .1;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  [0, .45, .72, 1].forEach((stop, index) => sky.addColorStop(stop, scene.sky[index]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * scene.moon, horizon, Math.max(w, h) * .63, scene.haze);
  scene.drawSky?.(ctx, w, h);

  for (let i = 0; i < 112; i++) {
    const radius = .4 + random() * 1.05;
    const x = random() * w;
    const y = random() * horizon * .82;
    disc(ctx, x, y, radius, i % 8 === 0 ? '#f9f0cf9c' : '#d4e8ec47');
  }

  const moonX = w * scene.moon;
  const moonY = h * .225;
  const moonRadius = Math.max(10, Math.min(39, Math.min(w, h) * .05));
  glow(ctx, moonX, moonY, moonRadius * 4.6, '#f6e8c64e');
  const moon = ctx.createLinearGradient(moonX, moonY - moonRadius, moonX, moonY + moonRadius);
  moon.addColorStop(0, '#fff5da');
  moon.addColorStop(1, '#d8d5c4');
  disc(ctx, moonX, moonY, moonRadius, moon);
  disc(ctx, moonX - moonRadius * .31, moonY + moonRadius * .16, moonRadius * .23, '#9d9b991e');
  disc(ctx, moonX + moonRadius * .36, moonY - moonRadius * .27, moonRadius * .12, '#9d9b9924');

  ctx.fillStyle = scene.hill;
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
      distantPine(ctx, x, base, height, height * (.2 + random() * .12), scene.forest[layer]);
    }
  }

  const snow = ctx.createLinearGradient(0, horizon, 0, h);
  [0, .5, 1].forEach((stop, index) => snow.addColorStop(stop, scene.snow[index]));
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
  scene.landscape?.(ctx, w, h, horizon, ground);

  for (let i = 0; i < 54; i++) {
    const x = random() * w;
    const y = ground - h * .02 + random() * (h - ground + h * .02);
    disc(ctx, x, y, .65 + random() * 1.3, '#fffef88e');
  }
}
