import { MAX_ANGLE, MIN_POWER, RADIUS, RAMP, aimAt, computerAim, distance, measure, previewShot, target } from './match.js';

function scatter(point, error) {
  const angle = Math.random() * Math.PI * 2;
  return aimAt(point.x + error * Math.cos(angle), point.z + error * Math.sin(angle));
}

function planShot(end) {
  const { jack, turn } = end;
  const other = turn === 'red' ? 'blue' : 'red';
  const diameter = 2 * RADIUS;
  let best, bestValue = -Infinity;

  // Extend the line from the ramp through a ball to play with more force.
  // Bounded to ten previews regardless of how crowded the court becomes.
  function consider(ball, beyond, sideways = 0) {
    const heading = Math.atan2(ball.x, ball.z + RAMP);
    const x = Math.sin(heading), z = Math.cos(heading);
    const aim = aimAt(ball.x + beyond * x + sideways * z, ball.z + beyond * z - sideways * x);
    const score = measure(previewShot(end, aim).simulation);
    // Prioritise the points won, then keep our closest ball tight to the jack.
    const value = score[turn] - score[other] - 0.5 * Math.min(1, score.nearest[turn])
      + 0.1 * Math.min(1, score.nearest[other]);
    if (value > bestValue) {
      best = aim;
      bestValue = value;
    }
  }

  // Place in front or to either side. Try a direct or glancing jack push.
  consider(jack, -diameter);
  for (const side of [-1, 1]) {
    consider(jack, 0, side * diameter);
    consider(jack, 1.2, side * RADIUS);
  }
  consider(jack, 1.2);

  const closest = {};
  for (const ball of end.balls) {
    if (ball === jack) continue;
    const near = closest[ball.team];
    if (!near || distance(ball, jack) < distance(near, jack)) closest[ball.team] = ball;
  }
  // Clear the opponent's best ball, or promote a short friendly ball.
  if (closest[other]) {
    consider(closest[other], 0.65);
    consider(closest[other], 2.5);
  }
  const own = closest[turn];
  if (own && own.z < jack.z) {
    consider(own, 2 * (distance(own, jack) - diameter) - diameter);
    consider(own, 1.5);
  }
  return best;
}

export function chooseAim(end, level = 'intermediate') {
  if (end.throwingJack) {
    // Leave enough space beyond the V and inside both sidelines.
    const depth = level === 'expert' ? 7 : level === 'beginner' ? 4 : 5.5;
    return aimAt(3 * Math.random() - 1.5, depth + 2 * Math.random());
  }
  if (level === 'beginner') {
    // Pick both controls independently across the full sweep, ignoring the jack.
    return {
      angle: MAX_ANGLE * (2 * Math.random() - 1),
      power: MIN_POWER + (100 - MIN_POWER) * Math.random()
    };
  }
  if (level === 'expert') {
    // The choice is tactical but execution still varies, with occasional misses.
    return scatter(target(planShot(end)), 0.02 + 0.34 * Math.random() ** 2);
  }
  return computerAim(end);
}
