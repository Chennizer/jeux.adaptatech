import * as T from '../../pedagogique/developpement-cerebral/vendor/three.module.min.js';
import { buildArena, grain, texture } from './arena.js';
import { buildHand } from './hand.js';
import { buildSpectators } from './spectators.js';
import { RAMP, RADIUS, position, previewShot, scoringRadius, target } from './match.js';

const colors = { red: '#fa2937', blue: '#2373fb', white: '#fffef7' };
const up = new T.Vector3(0, 1, 0);
const lime = 0xe0ff54;

// The ball has twelve stitched leather panels. Rotate the dodecahedron a
// little so the seam paths never pass through a pole of the spherical map.
function seams(ctx, w, h) {
  const geometry = new T.DodecahedronGeometry(1);
  geometry.rotateX(0.18);
  const edges = new T.EdgesGeometry(geometry);
  const vertices = edges.attributes.position;
  const path = new Path2D();
  for (let edge = 0; edge < vertices.count; edge += 2) {
    const a = new T.Vector3().fromBufferAttribute(vertices, edge);
    const b = new T.Vector3().fromBufferAttribute(vertices, edge + 1);
    for (const offset of [-1, 0, 1]) {
      let previous;
      for (let i = 0; i <= 20; i++) {
        const p = a.clone().lerp(b, i / 20).normalize();
        let u = Math.atan2(p.z, -p.x) / (Math.PI * 2) + 0.5;
        if (i) u += Math.round(previous - u);
        previous = u;
        const x = (u + offset) * w, y = Math.acos(p.y) / Math.PI * h;
        if (!i) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
    }
  }
  edges.dispose();
  geometry.dispose();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, color] of [[13, '#13040815'], [8, '#19020636'], [4, '#11060a77'], [2, '#150205a0']]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  }
  ctx.strokeStyle = '#ffffff8f';
  ctx.setLineDash([3, 5]);
  ctx.lineWidth = 1.4;
  ctx.stroke(path);
}

function ballMaterial(color) {
  const map = texture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    seams(ctx, w, h);
    grain(ctx, w, h, 24);
  });
  return new T.MeshStandardMaterial({ map, roughness: 0.51, bumpMap: map, bumpScale: 0.0017 });
}

function flat(geometry, color, opacity = 1) {
  return new T.Mesh(geometry, new T.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: T.DoubleSide
  }));
}

function ring(outer, width, color, opacity) {
  const mesh = flat(new T.RingGeometry(outer - width, outer, 64), color, opacity);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function shadow(size) {
  const map = texture(96, 96, ctx => {
    const shade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    shade.addColorStop(0, '#001220e8');
    shade.addColorStop(0.45, '#00122080');
    shade.addColorStop(1, '#00122000');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 96, 96);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// The ball rests on a level tray. Both bends share a tangent and the
// outlet is horizontal at the physics model's release point.
const start = new T.Vector3(0, 1.18, 0.335);
const lip = new T.Vector3(0, start.y, 0.205);
const bend = new T.Vector3(0, 0.57, -0.16);
export const rampPath = new T.CurvePath();
rampPath.add(new T.LineCurve3(start, lip));
rampPath.add(new T.CubicBezierCurve3(lip, new T.Vector3(0, start.y, -0.02),
  new T.Vector3(0, 0.81, -0.075), bend));
rampPath.add(new T.CubicBezierCurve3(bend, new T.Vector3(0, 0.33, -0.245),
  new T.Vector3(0, RADIUS, -0.42), new T.Vector3(0, RADIUS, -RAMP)));
const rampLength = rampPath.getLength();
const pushDistance = rampPath.curves[0].getLength();

function buildRamp() {
  const ramp = new T.Group();
  const graphite = new T.MeshStandardMaterial({ color: 0x152b43, roughness: 0.55 });
  const steel = new T.MeshStandardMaterial({ color: 0xcbd9df, roughness: 0.34, metalness: 0.28 });
  // Transparent polycarbonate between the two rails keeps the moving ball in sight.
  const bed = new T.MeshBasicMaterial({ color: 0x28668a, opacity: 0.35, transparent: true, depthWrite: false });
  const stripe = new T.MeshBasicMaterial({ color: lime });
  const back = start.z + 0.115;
  const sections = [h => new T.Vector2(-back, start.y - RADIUS + h)];
  for (let i = 0; i <= 56; i++) {
    const t = (pushDistance + (rampLength - pushDistance) * i / 56) / rampLength;
    const p = rampPath.getPoint(t), tangent = rampPath.getTangent(t);
    // Offset along the surface normal, not straight down the vertical axis.
    sections.push(h => new T.Vector2(-p.z - (h - RADIUS) * tangent.y, p.y - (h - RADIUS) * tangent.z));
  }
  function rail(x, width, base, top, material) {
    const profile = new T.Shape([
      ...sections.map(at => at(top)), ...sections.map(at => at(base)).reverse()
    ]);
    const geometry = new T.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
    geometry.rotateY(Math.PI / 2);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.x = x - width / 2;
    ramp.add(mesh);
  }
  rail(0, 0.204, -0.012, 0, bed);
  for (const side of [-1, 1]) {
    rail(side * 0.119, 0.048, -0.049, -0.008, graphite);
    rail(side * 0.121, 0.046, -0.008, 0.028, steel);
    rail(side * 0.126, 0.026, 0.028, 0.033, graphite);
    rail(side * 0.144, 0.004, -0.035, -0.022, stripe);
    rail(side * 0.119, 0.012, -0.051, -0.049, stripe);
  }

  function part(x, y, z, w, h, depth, material) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, depth), material);
    mesh.position.set(x, y, z);
    ramp.add(mesh);
    return mesh;
  }
  // A solid, level support under the transparent starting tray.
  part(0, start.y - RADIUS - 0.026, (back + lip.z) / 2, 0.205, 0.029, back - lip.z, graphite);
  part(0, start.y - RADIUS, back - 0.009, 0.204, 0.032, 0.018, steel);
  // Telescopic support and cross-foot under the chute.
  part(0, 0.047, 0.27, 0.62, 0.055, 0.12, steel);
  part(0, 0.22, 0.27, 0.095, 0.38, 0.095, graphite);
  part(0, 0.51, 0.27, 0.064, 0.23, 0.064, steel);
  part(0, 0.405, 0.27, 0.1, 0.025, 0.1, stripe);
  part(0, 0.61, 0.27, 0.28, 0.047, 0.08, graphite);
  for (const side of [-1, 1]) {
    part(side * 0.28, 0.041, 0.27, 0.094, 0.082, 0.28, graphite);
    part(side * 0.119, 0.672, 0.27, 0.042, 0.13, 0.064, graphite);
    part(side * 0.119, 0.87, 0.218, 0.032, 0.36, 0.043, steel).rotation.x = -0.19;
    const hinge = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, 0.066, 24), steel);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * 0.12, 0.702, 0.25);
    const pin = new T.Mesh(new T.CylinderGeometry(0.021, 0.021, 0.07, 16), graphite);
    pin.position.copy(hinge.position);
    pin.rotation.copy(hinge.rotation);
    ramp.add(hinge, pin);
  }
  const base = shadow(1.3);
  base.scale.y = 0.58;
  base.position.set(0, 0.006, 0.27);
  const cast = shadow(1.9);
  cast.scale.x = 0.43;
  cast.position.set(0.07, 0.005, -0.17);
  ramp.add(base, cast);
  return ramp;
}

function buildGuide(scene) {
  const guide = new T.Group();
  const dots = new T.InstancedMesh(new T.CircleGeometry(0.034, 12),
    new T.MeshBasicMaterial({ color: 0xffffff }), 50);
  const end = ring(0.29, 0.043, lime);
  const fill = ring(0.25, 0.25, lime, 0.27);
  const centre = ring(0.055, 0.055, lime);
  end.add(fill, centre);
  fill.rotation.x = centre.rotation.x = 0;
  guide.add(dots, end);
  scene.add(guide);
  const matrix = new T.Matrix4().makeRotationX(-Math.PI / 2);
  return function updateGuide(visible, aim, contact) {
    guide.visible = visible;
    if (!visible) return;
    const point = target(aim);
    end.position.set(point.x, 0.015, -point.z);
    dots.count = 0;
    const lineEnd = contact || point;
    const length = Math.hypot(lineEnd.x, lineEnd.z + RAMP);
    for (let d = length - (contact ? 0.1 : 0.45); d > RAMP; d -= 0.23) {
      const p = position(aim.angle, d);
      dots.setMatrixAt(dots.count++, matrix.setPosition(p.x, 0.012, -p.z));
    }
    dots.instanceMatrix.needsUpdate = true;
    dots.frustumCulled = false;
  };
}

// Clip the scoring circle to the playing surface. Redraw its texture only
// once per turn, even while the helper moves the mouse.
function buildTactics(scene, sphere) {
  const layer = new T.Group();
  scene.add(layer);
  const map = texture(600, 1000, () => {});
  const zone = new T.Mesh(new T.PlaneGeometry(6, 10),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  zone.rotation.x = -Math.PI / 2;
  zone.position.set(0, 0.005, -5);
  zone.renderOrder = -1;
  layer.add(zone);
  const ctx = map.image.getContext('2d');
  let lastAim;
  function markZone(end) {
    const radius = scoringRadius(end);
    zone.visible = radius !== null;
    if (!zone.visible) return;
    ctx.clearRect(0, 0, 600, 1000);
    ctx.beginPath();
    ctx.arc((3 + end.jack.x) * 100, (10 - end.jack.z) * 100, radius * 100, 0, Math.PI * 2);
    ctx.fillStyle = '#dcff5533';
    ctx.fill();
    ctx.strokeStyle = '#e3ff77';
    ctx.setLineDash([11, 6]);
    ctx.lineWidth = 4;
    ctx.stroke();
    map.needsUpdate = true;
  }

  // Reuse the same meshes for all previews. Solid balls are the real ones,
  // translucent balls show where the shot and any displaced balls would stop.
  const ghosts = [];
  function showGhost(index, to, from, out) {
    if (!ghosts[index]) {
      const ball = flat(sphere, 0xffffff, 0.58);
      ball.material.side = T.FrontSide;
      const outline = ring(0.13, 0.024, 0xffffff, 0.95);
      const line = flat(new T.BoxGeometry(0.035, 0.003, 1), 0xffffff, 0.85);
      layer.add(ball, outline, line);
      ghosts.push({ ball, outline, line });
    }
    const { ball, outline, line } = ghosts[index];
    ball.visible = !out;
    ball.material.color.set(colors[to.team]);
    ball.position.set(to.x, RADIUS, -to.z);
    outline.visible = true;
    outline.material.color.set(out ? 0xff7659 : 0xffffff);
    outline.position.set(to.x, 0.024, -to.z);
    line.visible = !!from;
    if (from) {
      const dx = to.x - from.x, dz = to.z - from.z;
      line.position.set(from.x + dx / 2, 0.02, -from.z - dz / 2);
      line.scale.z = Math.hypot(dx, dz);
      line.rotation.y = Math.atan2(dx, -dz);
    }
  }

  return function updateTactics(end, aim) {
    layer.visible = !!aim;
    if (!aim) return;
    if (lastAim !== aim) markZone(end);
    lastAim = aim;
    for (const { ball, outline, line } of ghosts) ball.visible = outline.visible = line.visible = false;
    if (!aim.power) return { zone: zone.visible };
    const { contact, stop, moved } = previewShot(end, aim);
    let count = 0;
    if (stop) showGhost(count++, stop, contact, false);
    for (const { from, to, out } of moved) showGhost(count++, to, from, out);
    return { zone: zone.visible, contact };
  };
}

export function createView(canvas, marker) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x12253c);
  const scene = new T.Scene();
  const { flags } = buildArena(scene);
  const main = new T.PerspectiveCamera(55, 1, 0.03, 60);
  const rampEye = new T.Vector3(), followEye = new T.Vector3();
  const rampPitch = 0.446;
  let followPitch;
  const overhead = new T.OrthographicCamera(-4, 4, 6, -6, 0.1, 50);
  overhead.position.set(0, 6, -4.6);
  overhead.up.set(0, 0, -1);
  overhead.lookAt(0, 0, -4.6);
  const sun = new T.DirectionalLight(0xfff8f0, 2.08);
  sun.position.set(-4, 7, 2);
  const rim = new T.DirectionalLight(0xddfaff, 1.5);
  rim.position.set(1, 4, -5);
  scene.add(sun, rim, new T.HemisphereLight(0xe7f9ff, 0x667c92, 1.54));

  const sphere = new T.SphereGeometry(RADIUS, 64, 40);
  const materials = {};
  for (const [team, color] of Object.entries(colors)) materials[team] = ballMaterial(color);
  const ball = new T.Mesh(sphere, materials.red);
  ball.rotation.set(0.48, -0.23, 0.24);
  const pivot = new T.Group();
  pivot.position.z = RAMP;
  const ramp = buildRamp();
  const contact = shadow(0.29);
  contact.material.opacity = 0.66;
  ramp.add(contact);
  pivot.add(ramp, ball);
  const hand = buildHand();
  pivot.add(hand);
  scene.add(pivot);
  const halo = ring(0.52, 0.028, 0xffffff, 0.78);
  const pool = ring(0.5, 0.5, 0xffffff, 0.12);
  const updateGuide = buildGuide(scene);
  let updateTactics;
  scene.add(halo, pool);
  const objects = new Map();
  const shade = shadow(RADIUS * 4.3);
  const spectators = buildSpectators(shade.material);
  scene.add(spectators);
  const axis = new T.Vector3();
  const pointer = new T.Vector2();
  const ray = new T.Raycaster();
  const floor = new T.Plane(up, 0);
  const world = new T.Vector3();

  // A second camera frames the same court and leather materials for the menu.
  const closeup = new T.PerspectiveCamera(39, 1, 0.02, 50);
  const display = new T.Group();
  display.position.set(-0.45, 0, -2.67);
  display.rotation.y = 0.3;
  display.add(closeup);
  scene.add(display);
  function displayBall(team, x, z, scale, spin) {
    const mesh = new T.Mesh(sphere, materials[team]);
    mesh.position.set(x, RADIUS * scale, z);
    mesh.rotation.set(0.3, spin, 0.6);
    mesh.scale.setScalar(scale);
    const base = shade.clone();
    base.position.set(x + 0.012, 0.001, z);
    base.scale.setScalar(0.88 * scale);
    const cast = shade.clone();
    cast.material = shade.material.clone();
    cast.material.opacity = 0.48;
    cast.position.set(x + scale * 0.085, 0.0005, z - 0.014);
    cast.scale.set(scale * 1.54, scale * 0.94, scale);
    display.add(mesh, cast, base);
  }
  displayBall('blue', 0.114, -0.165, 1, 0.3);
  displayBall('red', -0.116, 0, 1, -0.48);
  displayBall('white', 0.056, 0.112, 0.73, 1.85);

  function drawMenu() {
    flags.visible = spectators.visible = false;
    pivot.visible = halo.visible = pool.visible = false;
    updateGuide(false);
    updateTactics?.();
    syncBalls([]);
    display.visible = true;
    renderer.render(scene, closeup);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(2600000 / (w * h))));
    renderer.setSize(w, h, false);
    const ratio = w / h;
    if (canvas.closest('.menu-open')) {
      const offset = Math.max(0, 0.68 / ratio - 0.63);
      closeup.position.set(0, 0.245 + offset * 0.14, 0.82 + offset);
      closeup.rotation.x = -0.156;
      closeup.aspect = ratio;
      closeup.updateProjectionMatrix();
      return;
    }
    // Reserve the actual HUD height at each end of the overhead court.
    const upper = document.querySelector('.scoreboard').getBoundingClientRect().bottom + 12;
    const lower = document.getElementById('status').getBoundingClientRect().top - 12;
    const pixels = Math.max(1, lower - upper);
    const depth = Math.max(5.38 * h / pixels, 3.45 / ratio);
    overhead.position.z = -5 + (h - lower - upper) * depth / h;
    overhead.left = -depth * ratio;
    overhead.right = depth * ratio;
    overhead.top = depth;
    overhead.bottom = -depth;
    overhead.updateProjectionMatrix();
    overhead.updateMatrixWorld();

    // Move farther to the left as the screen widens, leaving room for the full sweep.
    const wide = T.MathUtils.smoothstep(ratio, 0.78, 16 / 9);
    // Shift the spectators towards the far corners on narrow screens.
    const sidelineSpace = T.MathUtils.smoothstep(ratio, 0.8, 1.66);
    spectators.position.z = -5.8 * (1 - sidelineSpace);
    flags.scale.x = 0.62 + 0.38 * sidelineSpace;
    const narrow = Math.max(0, 0.8 - ratio);
    rampEye.set(-0.30 - 0.30 * wide, 1.96 - 0.19 * wide, 2.48 - 0.42 * wide);
    followEye.set(rampEye.x, 4.05 + narrow * 1.95, 3.25);
    followPitch = 0.617 + narrow * 0.36;
    const portraitFov = T.MathUtils.radToDeg(2 * Math.atan(0.46 / ratio));
    main.fov = Math.max(portraitFov, 56 + Math.max(0, 0.69 - pixels / h) * 78);
    // Shift the lens to centre the 5 m cross. Keeping the heading parallel
    // to the sidelines makes the transverse lines level throughout the shot.
    const focal = h / (2 * Math.tan(T.MathUtils.degToRad(main.fov) / 2));
    const crossDepth = (rampEye.z + 5) * Math.cos(rampPitch) + rampEye.y * Math.sin(rampPitch);
    main.setViewOffset(w, h, -rampEye.x * focal / crossDepth, 0, w, h);
  }
  resize();

  function aimPoint(x, y, top) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(2 * (x - rect.left) / rect.width - 1, 1 - 2 * (y - rect.top) / rect.height);
    ray.setFromCamera(pointer, top ? overhead : main);
    // A tap on a visible ball should aim at its centre, not at the more
    // distant patch of floor behind it along the same camera ray.
    for (const [b, { mesh }] of objects) {
      if (ray.ray.distanceToPoint(mesh.position) < RADIUS) return { x: b.x, z: b.z };
    }
    const hit = ray.ray.intersectPlane(floor, world);
    if (!hit || hit.z > 0.3 || hit.z < -11 || Math.abs(hit.x) > 4.5) return null;
    return { x: hit.x, z: -hit.z };
  }

  function syncBalls(balls) {
    for (const [b, object] of objects) {
      if (balls.includes(b)) continue;
      scene.remove(object.mesh, object.shadow);
      objects.delete(b);
    }
    for (const b of balls) {
      let item = objects.get(b);
      if (!item) {
        const mesh = new T.Mesh(sphere, materials[b.team]);
        const shadow = shade.clone();
        scene.add(mesh, shadow);
        item = { mesh, shadow };
        objects.set(b, item);
      } else {
        const dx = b.x - item.mesh.position.x;
        const dz = b.z + item.mesh.position.z;
        const length = Math.hypot(dx, dz);
        if (length) item.mesh.rotateOnWorldAxis(axis.set(-dz, 0, -dx).normalize(), length / RADIUS);
      }
      item.mesh.position.set(b.x, RADIUS, -b.z);
      item.shadow.position.set(b.x + 0.02, 0.008, -b.z + 0.014);
    }
  }

  function draw({ end, aim, top, ready, launch, follow, reach }) {
    flags.visible = !top;
    spectators.visible = true;
    display.visible = false;
    const camera = top ? overhead : main;
    const lift = follow * follow * (3 - 2 * follow);
    main.position.lerpVectors(rampEye, followEye, lift);
    main.rotation.x = -T.MathUtils.lerp(rampPitch, followPitch, lift);
    main.updateMatrixWorld();
    syncBalls(end.balls);
    pivot.rotation.y = -aim.angle * Math.PI / 180;
    pivot.visible = !top;
    ball.visible = contact.visible = launch < 1;
    ball.material = materials[end.turn];
    rampPath.getPoint(launch, ball.position);
    ball.rotation.x = 0.48 - launch * rampLength / RADIUS;
    const tangent = rampPath.getTangent(launch, axis);
    contact.position.copy(ball.position);
    contact.position.y += tangent.z * (RADIUS - 0.003);
    contact.position.z -= tangent.y * (RADIUS - 0.003);
    contact.rotation.x = -Math.PI / 2 + Math.atan2(tangent.y, -tangent.z);
    hand.pose(start, pushDistance, reach, launch * rampLength, pivot.rotation.y, end.turn);
    const assisted = ready && aim.mode === 'assisted';
    if (assisted) updateTactics ??= buildTactics(scene, sphere);
    const tactics = updateTactics?.(end, assisted ? aim : null);
    halo.visible = pool.visible = !tactics?.zone;
    updateGuide(ready && aim.power > 0, aim, tactics?.contact);
    const jack = end.jack;
    halo.position.set(jack.x, 0.013, -jack.z);
    pool.position.set(jack.x, 0.011, -jack.z);
    renderer.render(scene, camera);
    world.set(jack.x, RADIUS * 2, -jack.z).project(camera);
    marker.hidden = top;
    marker.style.left = (world.x + 1) * 50 + '%';
    marker.style.top = (1 - world.y) * 50 + '%';
  }

  return { resize, draw, drawMenu, aimPoint, rampLength };
}
