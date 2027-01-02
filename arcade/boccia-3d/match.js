// Court coordinates are metres, with +z pointing towards the far end.
// Quick play uses three balls per player and a randomly placed jack. Both formats
// use slightly larger balls for visibility.
export const RADIUS = 0.092;
export const RAMP = 0.84;
export const BALLS = 3;
export const ENDS = 3;
export const COMPETITION_BALLS = 6;
export const COMPETITION_ENDS = 4;
export const MAX_ANGLE = 21;
export const MIN_POWER = 15;
export const STEP = 1 / 120;
// Power measures rolling distance from the ramp outlet, in metres.
const MAX_ROLL = 10.5;
const FRICTION = 2.2;
const REBOUND = 0.46;
const EPSILON = 0.0001;
// Ignore floating-point drift when the planned stop is tangent to a line.
const LINE_CLEARANCE = RADIUS + 1e-9;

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

const opponent = team => team === 'red' ? 'blue' : 'red';
// One-press mode needs a nominal distance even before there is a real jack.
const jackTarget = () => ball('white', 0, 6);

function quickJack(recent) {
  // This area stays beyond the V and within the full and one-press sweeps,
  // including the extra half metre of variation on a one-press shot.
  const side = 1.8, near = 4.5, far = 9;
  const clear = point => recent.every(other => distance(point, other) >= 1.5);
  for (let i = 0; i < 12; i++) {
    const point = ball('white', (2 * Math.random() - 1) * side, near + Math.random() * (far - near));
    if (clear(point)) return point;
  }
  // Three previous starts cannot cover all four corners of the placement area.
  const corners = [-side, side].flatMap(x => [near, far].map(z => ball('white', x, z)));
  return corners.find(clear);
}

export function newEnd(number, competitive = false, tieStarter = 'red', recentJacks = []) {
  const count = competitive ? COMPETITION_BALLS : BALLS;
  const tiebreak = competitive && number > COMPETITION_ENDS;
  const throwingJack = competitive && !tiebreak;
  let turn = number % 2 ? 'red' : 'blue';
  let jack;
  if (tiebreak) {
    // The first tiebreak starter is chosen once. Alternate on subsequent ties.
    turn = (number - COMPETITION_ENDS) % 2 ? tieStarter : opponent(tieStarter);
    jack = ball('white', 0, 5);
  } else if (throwingJack) {
    jack = jackTarget();
  } else {
    jack = quickJack(recentJacks);
  }
  return {
    number, competitive, throwingJack, tiebreak, turn,
    jack, balls: throwingJack ? [] : [jack],
    left: { red: count, blue: count }
  };
}

export function releaseSpeed(aim) {
  return Math.sqrt(2 * FRICTION * rollDistance(aim.power));
}

export function release(end, aim) {
  const start = position(aim.angle, RAMP);
  const heading = aim.angle * Math.PI / 180;
  const speed = releaseSpeed(aim);
  const shot = ball(end.throwingJack ? 'white' : end.turn, start.x, start.z);
  shot.vx = Math.sin(heading) * speed;
  shot.vz = Math.cos(heading) * speed;
  end.balls.push(shot);
  if (end.throwingJack) end.jack = shot;
  else end.left[end.turn]--;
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

// The white ball must clear the V from (0,3) to (±3,1.5) completely.
// Project onto the nearer arm, clamping at the tip for central throws.
export function validJack({ x, z }) {
  const side = Math.abs(x);
  if (side >= 3 - LINE_CLEARANCE || z >= 10 - LINE_CLEARANCE || z <= 3 - side / 2) return false;
  const along = Math.max(0, (side - (z - 3) / 2) / 1.25);
  return Math.hypot(side - along, z - 3 + along / 2) > LINE_CLEARANCE;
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
    // Allow the outgoing ball to enter, then enforce line contact in competition.
    const out = end.competitive
      ? Math.abs(b.x) >= 3 - LINE_CLEARANCE || b.z >= 10 - LINE_CLEARANCE || (b.z <= LINE_CLEARANCE && b.vz <= 0)
      : Math.abs(b.x) > 3 || b.z > 10 || (b.z < 0 && b.vz <= 0);
    const invalidJack = end.competitive && b === end.jack &&
      (!end.throwingJack || (!b.vx && !b.vz)) && !validJack(b);
    if (out || invalidJack) {
      if (b === end.jack && !end.throwingJack) replaceJack(end);
      else balls.splice(i, 1);
    }
  }
  return { moving: balls.some(b => b.vx || b.vz), impact };
}

function countPoints(end) {
  const nearest = { red: Infinity, blue: Infinity };
  const coloured = end.balls.filter(b => b !== end.jack);
  for (const b of coloured) nearest[b.team] = Math.min(nearest[b.team], distance(b, end.jack));
  const tied = Math.abs(nearest.red - nearest.blue) < EPSILON;
  const scoring = coloured.filter(b => {
    const d = distance(b, end.jack), other = nearest[opponent(b.team)];
    return tied ? d <= other + EPSILON : d < other;
  });
  return { nearest, scoring };
}

export function scoringBalls(end) {
  return countPoints(end).scoring.sort((a, b) => distance(a, end.jack) - distance(b, end.jack));
}

export function measure(end) {
  const { nearest, scoring } = countPoints(end);
  const result = { nearest, red: 0, blue: 0 };
  for (const b of scoring) result[b.team]++;
  return result;
}

// A tiebreak decides the winner without contributing to the match tally.
export function scoreEnd(end, previous) {
  const result = measure(end);
  const scores = end.tiebreak ? { ...previous } : {
    red: previous.red + result.red, blue: previous.blue + result.blue
  };
  const tally = end.tiebreak ? result : scores;
  const tied = tally.red === tally.blue;
  const final = end.competitive ? end.number >= COMPETITION_ENDS && !tied : end.number === ENDS;
  const winner = !final || tied ? null : (tally.red > tally.blue ? 'red' : 'blue');
  return { scores, result, final, winner };
}

// The scoring zone extends to the closest opposing ball, if any.
export function scoringRadius(end) {
  const radius = measure(end).nearest[opponent(end.turn)];
  return Number.isFinite(radius) ? radius : null;
}

// Preview the same collisions and out-of-bounds rules on a private copy.
// Keep the original order even if step() removes a ball from the court.
export function previewShot(end, aim) {
  const copies = end.balls.map(b => ({ ...b }));
  const simulation = {
    ...end, left: { ...end.left }, balls: copies.slice(),
    jack: copies[end.balls.indexOf(end.jack)] ?? { ...end.jack }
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
  return { contact, stop: simulation.balls.includes(shot) ? shot : null, moved, simulation };
}

// Call once after the balls settle. The player currently on screen remains
// end.turn until the caller is ready to begin the next turn.
export function nextTeam(end) {
  const other = opponent(end.turn);
  if (end.throwingJack) {
    if (!end.balls.includes(end.jack)) {
      end.jack = jackTarget();
      return other;
    }
    end.throwingJack = false;
    return end.turn;
  }
  if (!end.left[end.turn]) return end.left[other] ? other : null;
  if (!end.left[other]) return end.turn;
  const result = measure(end);
  if (!end.competitive) {
    // In quick play, alternate if both sides are level (including two misses).
    return result.nearest[end.turn] > result.nearest[other] + EPSILON ? end.turn : other;
  }
  // Repeat after a failed opening or if no coloured balls remain. On an
  // equal scoring tie the last thrower goes again, then play alternates.
  const wasTied = end.equidistant;
  end.equidistant = result.red > 0 && result.red === result.blue;
  if (end.equidistant) return wasTied ? other : end.turn;
  return result[end.turn] <= result[other] ? end.turn : other;
}

export function computerAim(end) {
  const { x, z } = end.jack;
  const offset = Math.random() * Math.PI * 2;
  const error = 0.16 + Math.random() * 0.63;
  return aimAt(x + error * Math.cos(offset), z + error * Math.sin(offset));
}
