// Court coordinates are metres, with +z pointing towards the far end.
// The demo uses three balls per player, a preset jack and larger, easier to see balls.
export const RADIUS = 0.092;
export const RAMP = 0.84;
export const BALLS = 3;
export const ENDS = 3;
export const MAX_ANGLE = 21;
export const MIN_POWER = 15;
export const STEP = 1 / 120;
// Power measures rolling distance from the ramp outlet, in metres.
const MAX_ROLL = 10.5;
const FRICTION = 2.2;
const REBOUND = 0.46;
const EPSILON = 0.0001;

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function position(angle, length) {
  const radians = angle * Math.PI / 180;
  return { x: Math.sin(radians) * length, z: Math.cos(radians) * length - RAMP };
}

export function rollDistance(power) {
  return MAX_ROLL * power / 100;
}

export function aimAt(x, z, assisted = false) {
  const angle = Math.atan2(x, z + RAMP) * 180 / Math.PI;
  const power = (Math.hypot(x, z + RAMP) - RAMP) * 100 / MAX_ROLL;
  // A helper may choose a close or wide target outside the automatic sweep.
  return assisted ? { angle, power } : {
    angle: clamp(angle, -MAX_ANGLE, MAX_ANGLE),
    power: clamp(power, MIN_POWER, 100)
  };
}

export function target({ angle, power }) {
  return position(angle, RAMP + rollDistance(power));
}

function ball(team, x, z) {
  return { team, x, z, vx: 0, vz: 0 };
}

export function newEnd(number) {
  const jack = ball('white', [0.78, -1.15, 0.48][number - 1], [7.6, 6.25, 8.7][number - 1]);
  return {
    number, jack, balls: [jack],
    turn: number === 2 ? 'blue' : 'red',
    left: { red: BALLS, blue: BALLS }
  };
}

export function releaseSpeed(aim) {
  return Math.sqrt(2 * FRICTION * rollDistance(aim.power));
}

export function release(end, aim) {
  const start = position(aim.angle, RAMP);
  const heading = aim.angle * Math.PI / 180;
  const speed = releaseSpeed(aim);
  const shot = ball(end.turn, start.x, start.z);
  shot.vx = Math.sin(heading) * speed;
  shot.vz = Math.cos(heading) * speed;
  end.balls.push(shot);
  end.left[end.turn]--;
  return shot;
}

// Equal masses with an inelastic normal impulse. Tangential motion is preserved.
function collide(a, b) {
  const gap = distance(a, b);
  if (gap >= 2 * RADIUS) return 0;
  const nx = gap ? (b.x - a.x) / gap : 1;
  const nz = gap ? (b.z - a.z) / gap : 0;
  const offset = (2 * RADIUS - gap) / 2;
  a.x -= offset * nx;
  a.z -= offset * nz;
  b.x += offset * nx;
  b.z += offset * nz;
  const closingSpeed = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closingSpeed <= 0) return 0;
  const impulse = closingSpeed * (1 + REBOUND) / 2;
  a.vx -= impulse * nx;
  a.vz -= impulse * nz;
  b.vx += impulse * nx;
  b.vz += impulse * nz;
  return closingSpeed;
}

// If the jack leaves the court, replace it on the cross or the nearest
// unoccupied spot along the centre line, towards the thrower first.
function replaceJack(end) {
  for (let i = 0; ; i++) {
    const point = { x: 0, z: 5 - i * 0.01 };
    if (end.balls.every(b => b === end.jack || distance(b, point) >= 2 * RADIUS)) {
      Object.assign(end.jack, point, { vx: 0, vz: 0 });
      return;
    }
  }
}

export function step(end) {
  const { balls } = end;
  for (const b of balls) {
    const speed = Math.hypot(b.vx, b.vz);
    if (!speed) continue;
    const slowdown = Math.max(0, 1 - FRICTION * STEP / speed);
    // A slow ball can stop partway through the final physics step.
    const travelTime = Math.min(STEP, speed / FRICTION);
    b.x += b.vx * travelTime * (1 + slowdown) / 2;
    b.z += b.vz * travelTime * (1 + slowdown) / 2;
    b.vx *= slowdown;
    b.vz *= slowdown;
  }
  let impact = 0;
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      impact = Math.max(impact, collide(balls[i], balls[j]));
    }
  }
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    // The ramp outlet sits just behind the throwing line when turned.
    if (Math.abs(b.x) > 3 || b.z > 10 || (b.z < 0 && b.vz <= 0)) {
      if (b === end.jack) replaceJack(end);
      else balls.splice(i, 1);
    }
  }
  return { moving: balls.some(b => b.vx || b.vz), impact };
}

export function measure(end) {
  const red = [], blue = [];
  for (const b of end.balls) {
    if (b !== end.jack) (b.team === 'red' ? red : blue).push(distance(b, end.jack));
  }
  const nearest = { red: Math.min(...red), blue: Math.min(...blue) };
  const tied = Math.abs(nearest.red - nearest.blue) < EPSILON;
  const points = (own, other) => own.filter(d => tied ? d <= other + EPSILON : d < other).length;
  return { nearest, red: points(red, nearest.blue), blue: points(blue, nearest.red) };
}

// The scoring zone extends to the closest opposing ball, if any.
export function scoringRadius(end) {
  const opponent = end.turn === 'red' ? 'blue' : 'red';
  const radius = measure(end).nearest[opponent];
  return Number.isFinite(radius) ? radius : null;
}

// Preview the same collisions and out-of-bounds rules on a private copy.
// Keep the original order even if step() removes a ball from the court.
export function previewShot(end, aim) {
  const copies = end.balls.map(b => ({ ...b }));
  const simulation = {
    ...end, left: { ...end.left }, balls: copies.slice(),
    jack: copies[end.balls.indexOf(end.jack)]
  };
  const shot = release(simulation, aim);
  let contact = null;
  // Bound the work per frame. A maximum-power shot rolls for about three seconds.
  for (let i = 0; i < 6 / STEP; i++) {
    const { moving, impact } = step(simulation);
    if (impact && !contact) contact = { x: shot.x, z: shot.z };
    if (!moving) break;
  }
  const moved = [];
  copies.forEach((to, i) => {
    const from = end.balls[i];
    const out = !simulation.balls.includes(to);
    if (out || distance(from, to) >= RADIUS / 2) moved.push({ from, to, out });
  });
  return { contact, stop: simulation.balls.includes(shot) ? shot : null, moved };
}

export function nextTeam(end) {
  const other = end.turn === 'red' ? 'blue' : 'red';
  if (!end.left[end.turn]) return end.left[other] ? other : null;
  if (!end.left[other]) return end.turn;
  const { nearest } = measure(end);
  // Play again while behind. Alternate if both sides are level (including two misses).
  return nearest[end.turn] > nearest[other] + EPSILON ? end.turn : other;
}

export function computerAim(end) {
  const { x, z } = end.jack;
  const offset = Math.random() * Math.PI * 2;
  const error = 0.16 + Math.random() * 0.63;
  return aimAt(x + error * Math.cos(offset), z + error * Math.sin(offset));
}
