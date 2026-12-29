import { MAX_ANGLE, MIN_POWER, RAMP, RADIUS, aimAt, clamp, rollDistance } from './match.js';

// A player can have consecutive turns. Bind the switch to the team, not the shot number.
export function turnShortcut(opponent, team) {
  if (opponent !== 'local') return 'Space Enter';
  return team === 'red' ? 'Space' : 'Enter';
}

// Each turn starts immediately. No switch press is spent starting a scan.
export function newShot(mode, jack) {
  if (mode === 'assisted') return { mode, stage: 'place', angle: 0, power: 0 };
  const { power } = aimAt(jack.x, jack.z);
  // Even the longest random throw should stay inside the sidelines.
  const longest = RAMP + rollDistance(Math.min(power + 5, 100));
  const safeAngle = Math.asin(Math.min(1, (3 - RADIUS) / longest)) * 180 / Math.PI;
  const arc = mode === 'single' ? Math.min(MAX_ANGLE, safeAngle) : MAX_ANGLE;
  return { mode, stage: 'aim', angle: -arc, power, arc };
}

export function isScanning(shot) {
  return shot.stage === 'aim' || shot.stage === 'power';
}

// The centre of the slider keeps the original five-second sweep. Equal
// changes on the track produce the same relative change in speed.
export function sweepSeconds(value) {
  return 5 * (18 / 5) ** (1 - value / 50);
}

export function legSeconds(mode, duration) {
  return mode === 'single' ? duration * 2 : duration;
}

export function sweep(shot, seconds, duration) {
  const leg = legSeconds(shot.mode, duration);
  const fraction = 1 - Math.abs(1 - (seconds / leg) % 2);
  if (shot.stage === 'aim') shot.angle = shot.arc * (2 * fraction - 1);
  if (shot.stage === 'power') shot.power = MIN_POWER + (100 - MIN_POWER) * fraction;
}

// Hover previews the line without arming the switch. A click, drag or dwell
// locks it so moving the pointer to the launch button cannot spoil the shot.
export function place(shot, point, lock = true) {
  if (!point || shot.mode !== 'assisted' || shot.stage === 'launch') return false;
  if (!lock && shot.stage === 'throw') return false;
  if (Math.abs(point.x) > 3 || point.z < 0 || point.z > 10) return false;
  const x = clamp(point.x, -3 + RADIUS, 3 - RADIUS);
  const z = clamp(point.z, RADIUS, 10 - RADIUS);
  Object.assign(shot, aimAt(x, z, true));
  if (lock) shot.stage = 'throw';
  return true;
}

export function press(shot) {
  if (shot.stage === 'aim' && shot.mode === 'single') {
    // Vary the nominal stop by up to roughly half a metre around jack range.
    shot.power = clamp(shot.power + Math.random() * 10 - 5, MIN_POWER, 100);
    shot.stage = 'launch';
  } else if (shot.stage === 'aim') {
    shot.stage = 'power';
    shot.power = MIN_POWER;
  } else if (shot.stage === 'power') {
    shot.stage = 'throw';
  } else if (shot.stage === 'throw') {
    shot.stage = 'launch';
  }
}
