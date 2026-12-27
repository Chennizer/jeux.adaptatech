import { MAX_ANGLE, MIN_POWER, RAMP, RADIUS, aimAt, clamp, rollDistance } from './match.js';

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

// One leg of the sweep takes the configured duration, in seconds.
export function sweep(shot, seconds, duration) {
  const leg = shot.mode === 'single' ? duration * 2 : duration;
  const fraction = 1 - Math.abs(1 - (seconds / leg) % 2);
  if (shot.stage === 'aim') shot.angle = shot.arc * (2 * fraction - 1);
  if (shot.stage === 'power') shot.power = MIN_POWER + (100 - MIN_POWER) * fraction;
}

// Let the helper point anywhere on the court, including outside the scanning
// arc. Changing the target never advances to launch by itself.
export function place(shot, point) {
  if (!point || shot.mode !== 'assisted' || shot.stage === 'launch') return;
  if (Math.abs(point.x) > 3 || point.z < 0 || point.z > 10) return;
  const x = clamp(point.x, -3 + RADIUS, 3 - RADIUS);
  const z = clamp(point.z, RADIUS, 10 - RADIUS);
  Object.assign(shot, aimAt(x, z, true));
  shot.stage = 'throw';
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
