import { MAX_ANGLE, MIN_POWER, RAMP, RADIUS, aimAt, clamp, rollDistance } from './match.js';

// A player can have consecutive turns. Bind the switch to the team, not the shot number.
export function turnShortcut(opponent, team) {
  if (opponent !== 'local') return 'Space Enter';
  return team === 'red' ? 'Space' : 'Enter';
}

// Each turn starts immediately. No switch press is spent starting a scan.
export function newShot(mode, jack) {
  if (usesPointer(mode)) return { mode, stage: 'place', angle: 0, power: 0 };
  const { power } = aimAt(jack.x, jack.z);
  // Even the longest random throw should stay inside the sidelines.
  const longest = RAMP + rollDistance(Math.min(power + 5, 100));
  const safeAngle = Math.asin(Math.min(1, (3 - RADIUS) / longest)) * 180 / Math.PI;
  const arc = mode === 'single' ? Math.min(MAX_ANGLE, safeAngle) : MAX_ANGLE;
  return { mode, stage: 'aim', angle: -arc, power, arc };
}

export function usesPointer(mode) {
  return mode === 'assisted' || mode === 'tactical';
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
  if (mode === 'tactical') return duration / 3;
  return mode === 'single' ? duration * 2 : duration;
}

export function sweep(shot, seconds, duration) {
  const leg = legSeconds(shot.mode, duration);
  if (shot.mode === 'tactical') {
    if (shot.stage === 'power') {
      shot.choice = Math.floor(seconds / leg) % 3;
      shot.power = shot.powers[shot.choice];
    }
    return;
  }
  const fraction = 1 - Math.abs(1 - (seconds / leg) % 2);
  if (shot.stage === 'aim') shot.angle = shot.arc * (2 * fraction - 1);
  if (shot.stage === 'power') shot.power = MIN_POWER + (100 - MIN_POWER) * fraction;
}

// Normally the first shot stops at the selected point and the next two
// play through it. Near an edge, offer shorter rolls along the same line.
function tacticalPowers(shot) {
  const angle = shot.angle * Math.PI / 180;
  const edge = RADIUS + 0.001;
  const far = Math.min((RAMP + 10 - edge) / Math.cos(angle), (3 - edge) / Math.abs(Math.sin(angle)));
  const near = (RAMP + edge) / Math.cos(angle);
  const length = RAMP + rollDistance(shot.power);
  const ahead = Math.max(0, far - length);
  const behind = Math.max(0, length - near);
  let offsets;
  if (ahead >= 1.5 || ahead >= behind) {
    offsets = [0, Math.min(1.2, ahead * 0.4), Math.min(3, ahead)];
  } else if (ahead >= 0.45) {
    offsets = [-Math.min(1.2, behind), 0, ahead];
  } else {
    offsets = [-Math.min(2.4, behind), -Math.min(1.2, behind / 2), 0];
  }
  return offsets.map(offset => shot.power + offset / rollDistance(1));
}

// Hover previews the line without arming the switch. A click, drag or dwell
// locks it so moving the pointer to the launch button cannot spoil the shot.
export function place(shot, point, lock = true) {
  if (!point || !usesPointer(shot.mode) || shot.stage === 'launch') return false;
  if (!lock && shot.stage !== 'place') return false;
  if (Math.abs(point.x) > 3 || point.z < 0 || point.z > 10) return false;
  // Keep a centimetre clear of the lines, including on a competition court.
  const margin = RADIUS + 0.01;
  const x = clamp(point.x, -3 + margin, 3 - margin);
  const z = clamp(point.z, margin, 10 - margin);
  Object.assign(shot, aimAt(x, z, true));
  if (lock && shot.mode === 'tactical') {
    shot.powers = tacticalPowers(shot);
    shot.stage = 'power';
    shot.choice = 0;
    shot.power = shot.powers[0];
  } else if (lock) shot.stage = 'throw';
  return true;
}

export function press(shot, choice = shot.choice) {
  if (shot.stage === 'aim' && shot.mode === 'single') {
    // Vary the nominal stop by up to roughly half a metre around jack range.
    shot.power = clamp(shot.power + Math.random() * 10 - 5, MIN_POWER, 100);
    shot.stage = 'launch';
  } else if (shot.stage === 'aim') {
    shot.stage = 'power';
    shot.power = MIN_POWER;
  } else if (shot.stage === 'power') {
    if (shot.mode === 'tactical') {
      shot.choice = choice;
      shot.power = shot.powers[choice];
    }
    shot.stage = 'throw';
  } else if (shot.stage === 'throw') {
    shot.stage = 'launch';
  }
}
