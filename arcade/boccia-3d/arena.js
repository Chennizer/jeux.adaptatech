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
  ctx.scale(w / 22, h / 25);
  ctx.translate(11, 19);
  // Maple boards around a two-tone competition mat.
  fill(ctx, '#d0a575', -11, -19, 22, 25);
  for (let i = -74; i < 74; i++) {
    for (let z = -22 + rand() * 3; z < 6; z += 3) {
      const x = i * 0.15;
      fill(ctx, 'hsl(35 59% ' + (74 + rand() * 8) + '%)', x, z, 0.149, 2.992);
      for (let strip = 0; strip < 9; strip++) {
        fill(ctx, '#8f4a240e', x + rand() * 0.14, z, 0.01, 2.98);
      }
    }
  }
  fill(ctx, '#176288', -3.66, -10.66, 7.32, 13.8);
  fill(ctx, '#178fa7', -3, -10, 6, 12.5);
  // Subtle two-metre bands give the player a sense of depth from the ramp.
  for (let z = -10; z < 0; z += 4) fill(ctx, '#c5fffc10', -3, z, 6, 2);
  ctx.strokeStyle = '#e8ffff';
  ctx.lineWidth = 0.036;
  ctx.strokeRect(-3, -10, 6, 12.5);
  ctx.beginPath();
  ctx.moveTo(-3, -1.5);
  ctx.lineTo(0, -3);
  ctx.lineTo(3, -1.5);
  ctx.moveTo(-3, 0);
  ctx.lineTo(3, 0);
  for (let x = -2; x <= 2; x++) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 2.5);
  }
  ctx.stroke();
  fill(ctx, '#eaffff', -0.17, -5.019, 0.34, 0.038);
  fill(ctx, '#eaffff', -0.019, -5.17, 0.038, 0.34);
  for (let d = 1; d < 10; d++) {
    for (const side of [-1, 1]) {
      fill(ctx, '#cbeeffaa', side * 3.03, -d, side * (d % 2 === 0 ? 0.24 : 0.1), 0.024);
    }
  }
  const light = ctx.createLinearGradient(-9, -8, 9, -3);
  light.addColorStop(0, '#fffce630');
  light.addColorStop(0.55, '#ffffff04');
  light.addColorStop(1, '#06345424');
  fill(ctx, light, -11, -19, 22, 25);
  const shade = ctx.createRadialGradient(0, -5, 2, 0, -5, 10);
  shade.addColorStop(0, '#07284500');
  shade.addColorStop(0.68, '#0629470d');
  shade.addColorStop(1, '#09243f73');
  fill(ctx, shade, -11, -19, 22, 25);
  ctx.restore();
  grain(ctx, w, h, 7);
}

function windows(ctx, w, h) {
  fill(ctx, gradient(ctx, h, ['#91c2d8', '#d4eaf1', '#fff9e8']), 0, 0, w, h);
  for (let x = 0; x < w; x += w / 8) fill(ctx, '#44667d', x, 0, 12, h);
  fill(ctx, '#44667d', 0, h / 2, w, 7);
}

// Keep the middle of the back wall clear behind the jack.
function pennants(ctx, w, h) {
  const colors = ['#ff5361', '#ffd352', '#32dcc3', '#85c5ff'];
  ctx.translate(w / 2, 0);
  ctx.strokeStyle = '#d1e4ef';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(w * 0.15, 0);
    const length = w * 0.34;
    const sag = t => h * (0.05 + 1.55 * t * (1 - t));
    for (let i = 0; i < 8; i++) {
      const x = length * i / 8, y = sag(i / 8);
      const dx = length / 8, dy = sag((i + 1) / 8) - y;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.fillStyle = colors[(i + (side > 0 ? 2 : 0)) % colors.length];
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.1, y + dy * 0.1);
      ctx.lineTo(x + dx * 0.9, y + dy * 0.9);
      ctx.lineTo(x + dx * 0.5 - dy * 0.3, y + dy * 0.5 + h * 0.51);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Low, unmarked bleachers sit well beyond the playing surface. All of the
// steps and wall panels share a single draw call.
export function buildArena(scene) {
  const floorMap = texture(2048, 2304, floor);
  const ground = new T.Mesh(new T.PlaneGeometry(22, 25), new T.MeshBasicMaterial({ map: floorMap }));
  ground.position.set(0, 0, -6.5);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const panes = new T.MeshBasicMaterial({ map: texture(1024, 256, windows) });
  const blocks = [];
  function block(x, y, z, w, h, depth, color) {
    blocks.push({ x, y, z, w, h, depth, color });
  }
  function wall(x, z, width, angle) {
    const glass = new T.Mesh(new T.PlaneGeometry(width, 3.5), panes);
    glass.position.set(x, 4.75, z);
    glass.rotation.y = angle;
    scene.add(glass);
    function span(distance, y, height, thickness, color) {
      if (x) {
        // Stop each side at the front edge of the matching back row.
        const inset = distance + thickness / 2;
        block(x - Math.sign(x) * distance, y, z + inset / 2, thickness, height, width - inset, color);
      } else block(0, y, z + distance, width, height, thickness, color);
    }
    span(0, 1.5, 3, 0.16, '#37536c');
    span(0.04, 2.94, 0.16, 0.25, '#213e55');
    for (let row = 0; row < 3; row++) {
      const depth = 2.72 - row * 0.86;
      const height = 0.44 + row * 0.49;
      span(depth, height / 2, height, 0.86, row === 0 ? '#183956' : '#264965');
      span(depth, height, 0.075, 0.9, x ? '#a5bdc9' : '#597992');
    }
  }
  wall(0, -17.5, 22, 0);
  for (const side of [-1, 1]) wall(side * 10.5, -6, 23, -side * Math.PI / 2);
  const flags = new T.Mesh(new T.PlaneGeometry(12, 0.77),
    new T.MeshBasicMaterial({ map: texture(2048, 144, pennants), alphaTest: 0.45 }));
  flags.position.set(0, 0.557, -14.25);
  scene.add(flags);
  block(0, 6.6, -6, 22, 0.25, 25, '#365069');
  const beams = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), blocks.length);
  blocks.forEach(({ x, y, z, w, h, depth, color }, i) => {
    beams.setMatrixAt(i, new T.Matrix4().makeScale(w, h, depth).setPosition(x, y, z));
    beams.setColorAt(i, new T.Color(color));
  });
  scene.add(beams);
  return { flags };
}
