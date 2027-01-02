// Run with node --test arcade/boccia-3d/match.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newShot, isScanning, sweep, sweepSeconds, place, press, turnShortcut } from './controls.js';
import {
  BALLS, ENDS, MAX_ANGLE, MIN_POWER, RADIUS, aimAt, distance, measure, newEnd,
  nextTeam, previewShot, release, scoringRadius, step, target, validJack
} from './match.js';

function roll(end, aim) {
  const shot = release(end, aim);
  for (let i = 0; i < 1000; i++) {
    if (!step(end).moving) return shot;
  }
  assert.fail('The balls did not come to rest');
}

// Keep the jack clear of scripted paths in tests that rely on exact collisions.
function fixedEnd() {
  const end = newEnd(1);
  Object.assign(end.jack, { x: 0.78, z: 7.6 });
  return end;
}

test('Quick varies the opening across replays and keeps every jack reachable', t => {
  let seed = 814;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const recent = [];
  const firstStarts = [];
  for (let i = 0; i < 300; i++) {
    const end = newEnd(i % ENDS + 1, false, undefined, recent);
    const { jack } = end;
    assert.equal(end.balls[0], jack);
    assert.ok(validJack(jack));
    assert.ok(recent.every(previous => distance(previous, jack) >= 1.5));
    const aim = aimAt(jack.x, jack.z);
    assert.ok(distance(jack, target(aim)) < 1e-6);
    assert.ok(Math.abs(aim.angle) < newShot('single', jack).arc);
    if (end.number === 1) firstStarts.push(jack);
    recent.unshift(jack);
    if (recent.length > ENDS) recent.pop();
  }
  assert.ok(firstStarts.some(jack => jack.x < -1 && jack.z < 6));
  assert.ok(firstStarts.some(jack => jack.x > 1 && jack.z > 7));
});

test('repeated random values still give Quick a fresh opening', t => {
  t.mock.method(Math, 'random', () => 0);
  const recent = [];
  for (let i = 0; i <= ENDS; i++) {
    const { jack } = newEnd(i % ENDS + 1, false, undefined, recent);
    assert.ok(validJack(jack));
    assert.ok(recent.every(previous => distance(previous, jack) >= 1.5));
    recent.push(jack);
  }
});

test('the guide and the ball agree on clear shots at several angles and powers', () => {
  for (const aim of [{ angle: -MAX_ANGLE, power: MIN_POWER }, { angle: 0, power: 52 }, { angle: 14, power: 87 }]) {
    const end = fixedEnd();
    const point = target(aim);
    assert.ok(distance(point, roll(end, aim)) < 0.001);
    assert.ok(distance(point, target(aimAt(point.x, point.z))) < 0.001);
  }
});

test('a direct hit moves the jack and leaves the two balls separate', () => {
  const end = newEnd(1);
  const before = { ...end.jack };
  const shot = roll(end, aimAt(before.x, before.z));
  assert.ok(distance(before, end.jack) > 0.05);
  assert.ok(distance(shot, end.jack) >= 2 * RADIUS - 0.0001);
});

test('a miss costs a ball and cannot score, even when both players miss', () => {
  const end = newEnd(1);
  for (let i = 0; i < 2 * BALLS; i++) {
    const shot = roll(end, { angle: MAX_ANGLE, power: 100 });
    assert.ok(!end.balls.includes(shot));
    end.turn = nextTeam(end);
  }
  assert.deepEqual(end.left, { red: 0, blue: 0 });
  assert.equal(end.turn, null);
  assert.equal(measure(end).red, 0);
  assert.equal(measure(end).blue, 0);
});

test('an out-of-bounds jack is replaced without overlapping a ball on the cross', () => {
  const end = fixedEnd();
  const cross = roll(end, aimAt(0, 5));
  Object.assign(end.jack, { x: 3.1, vx: 1 });
  step(end);
  assert.equal(end.jack.x, 0);
  assert.equal(end.jack.vx, 0);
  assert.ok(distance(cross, end.jack) >= 2 * RADIUS);
});

test('the farther side throws again and only balls beating the opponent score', () => {
  const end = newEnd(1);
  Object.assign(end.jack, { x: 0, z: 6 });
  roll(end, aimAt(0.4, 6));
  end.turn = nextTeam(end);
  assert.equal(end.turn, 'blue');
  roll(end, aimAt(-1, 6));
  assert.equal(nextTeam(end), 'blue');
  end.turn = 'red';
  roll(end, aimAt(0.8, 6));
  roll(end, aimAt(1.2, 6));
  assert.equal(measure(end).red, 2);
  assert.equal(measure(end).blue, 0);
  assert.equal(nextTeam(end), 'blue');
});

test('equally close sides both score, and the opening side alternates', () => {
  for (let i = 1; i <= ENDS; i++) {
    const end = newEnd(i);
    assert.equal(end.turn, i % 2 ? 'red' : 'blue');
    Object.assign(end.jack, { x: 0, z: 6 });
    roll(end, aimAt(-0.5, 6));
    end.turn = nextTeam(end);
    roll(end, aimAt(0.5, 6));
    assert.equal(measure(end).red, 1);
    assert.equal(measure(end).blue, 1);
  }
});

test('the slider controls aim and power together and keeps one press at half speed', () => {
  assert.equal(sweepSeconds(0), 18);
  assert.equal(sweepSeconds(50), 5);
  assert.ok(sweepSeconds(100) < sweepSeconds(50));
  const { jack } = newEnd(1);
  for (const value of [0, 50, 100]) {
    const seconds = sweepSeconds(value);
    const full = newShot('full', jack);
    sweep(full, seconds, seconds);
    assert.equal(full.angle, full.arc);
    press(full);
    sweep(full, seconds, seconds);
    assert.equal(full.power, 100);
    const single = newShot('single', jack);
    sweep(single, seconds, seconds);
    assert.equal(single.angle, 0);
  }
});

test('full control scans immediately, locks angle, locks power and waits for a third press', () => {
  const aim = newShot('full', newEnd(1).jack);
  assert.equal(aim.angle, -MAX_ANGLE);
  assert.ok(isScanning(aim));
  sweep(aim, 5, 5);
  assert.equal(aim.angle, MAX_ANGLE);
  sweep(aim, 6.25, 5);
  assert.equal(aim.angle, MAX_ANGLE / 2);
  press(aim);
  assert.equal(aim.stage, 'power');
  assert.equal(aim.power, MIN_POWER);
  sweep(aim, 2, 5);
  assert.equal(aim.angle, MAX_ANGLE / 2);
  assert.equal(aim.power, 49);
  press(aim);
  assert.equal(aim.stage, 'throw');
  assert.ok(!isScanning(aim));
  const frozen = { ...aim };
  sweep(aim, 17, 5);
  assert.deepEqual(aim, frozen);
  press(aim);
  assert.equal(aim.stage, 'launch');
});

test('one press sweeps at half speed and releases immediately with bounded power variation', t => {
  const end = newEnd(1);
  const random = t.mock.method(Math, 'random', () => 0.25);
  const nominal = aimAt(end.jack.x, end.jack.z).power;
  for (const offset of [-2.5, 2.5]) {
    const aim = newShot('single', end.jack);
    sweep(aim, 5, 5);
    assert.equal(aim.angle, 0);
    press(aim);
    assert.equal(aim.stage, 'launch');
    assert.equal(aim.power, nominal + offset);
    assert.equal(aim.angle, 0);
    random.mock.mockImplementation(() => 0.75);
  }
});

test('a helper can replace a target without throwing, and the next turn needs a new target', () => {
  const end = newEnd(1);
  const aim = newShot('assisted', end.jack);
  place(aim, null);
  place(aim, { x: 4, z: 8 });
  press(aim);
  assert.equal(aim.stage, 'place');
  place(aim, { x: 0, z: 5 });
  assert.equal(aim.stage, 'throw');
  const point = { x: -2.4, z: 1.8 };
  place(aim, point);
  sweep(aim, 8, 5);
  assert.equal(aim.stage, 'throw');
  assert.ok(distance(point, target(aim)) < 0.001);
  press(aim);
  assert.equal(aim.stage, 'launch');
  assert.ok(distance(point, roll(end, aim)) < 0.001);
  assert.equal(newShot('assisted', end.jack).stage, 'place');
});

test('power measures the roll from the end of the ramp, including the far half of the court', () => {
  for (const power of [25, 50, 75, 94]) {
    const end = fixedEnd();
    const aim = { angle: 0, power };
    const point = target(aim);
    assert.ok(Math.abs(point.z - power * 0.105) < 0.001);
    assert.ok(distance(point, roll(end, aim)) < 0.001);
  }
});

test('one-press sweeps cover the jack and keep maximum random throws inside the sidelines', t => {
  t.mock.method(Math, 'random', () => 0.99999);
  for (let number = 1; number <= ENDS; number++) {
    const end = newEnd(number);
    for (const seconds of [0, 10]) {
      const aim = newShot('single', end.jack);
      assert.ok(Math.abs(aimAt(end.jack.x, end.jack.z).angle) < aim.arc);
      sweep(aim, seconds, 5);
      press(aim);
      const shot = roll(end, aim);
      assert.ok(end.balls.includes(shot));
      assert.ok(Math.abs(shot.x) + RADIUS <= 3);
    }
  }
});

test('switches follow the team, including consecutive turns and blue opening the second end', () => {
  const end = fixedEnd();
  assert.equal(turnShortcut('local', end.turn), 'Space');
  assert.equal(turnShortcut('cpu', end.turn), 'Space Enter');
  roll(end, aimAt(0.5, 7.6));
  end.turn = nextTeam(end);
  assert.equal(turnShortcut('local', end.turn), 'Enter');
  roll(end, aimAt(-1, 6));
  assert.equal(turnShortcut('local', nextTeam(end)), 'Enter');
  assert.equal(turnShortcut('local', newEnd(2).turn), 'Enter');
});

test('hover steers without arming, then a click locks the shot for the player', () => {
  const aim = newShot('assisted', newEnd(1).jack);
  place(aim, { x: -1, z: 6 }, false);
  assert.ok(aim.angle < 0);
  place(aim, { x: 1, z: 7 }, false);
  assert.ok(aim.angle > 0);
  press(aim);
  assert.equal(aim.stage, 'place');
  place(aim, { x: 1, z: 7 });
  const locked = { ...aim };
  place(aim, { x: 0, z: 1 }, false);
  assert.deepEqual(aim, locked);
  place(aim, { x: -2, z: 4 });
  assert.ok(aim.angle < 0);
  press(aim);
  assert.equal(aim.stage, 'launch');
});

test('scoring zone uses the nearest opposing ball even if a friendly ball is closer', () => {
  const end = newEnd(1);
  Object.assign(end.jack, { x: 0, z: 6 });
  assert.equal(scoringRadius(end), null);
  roll(end, aimAt(0.3, 6));
  assert.equal(scoringRadius(end), null);
  end.turn = 'blue';
  assert.ok(Math.abs(scoringRadius(end) - 0.3) < 0.001);
  roll(end, aimAt(-0.9, 6));
  roll(end, aimAt(-0.5, 6));
  end.turn = 'red';
  assert.ok(Math.abs(scoringRadius(end) - 0.5) < 0.001);
});

test('assisted preview predicts the shot, the pushed ball and the jack without taking a turn', () => {
  const end = newEnd(1);
  Object.assign(end.jack, { x: 0, z: 6 });
  const red = roll(end, aimAt(0, 5.5));
  end.turn = 'blue';
  const before = JSON.stringify(end);
  const aim = aimAt(0, 8, true);
  const prediction = previewShot(end, aim);
  assert.equal(JSON.stringify(end), before);
  assert.ok(prediction.contact.z < red.z);
  assert.equal(prediction.moved.length, 2);
  const shot = roll(end, aim);
  assert.ok(distance(prediction.stop, shot) < 0.001);
  for (const { from, to, out } of prediction.moved) {
    assert.equal(out, false);
    assert.ok(distance(from, to) < 0.001);
  }
});

test('assisted preview distinguishes a clear placement from a ball pushed out of bounds', () => {
  const end = fixedEnd();
  const setup = aimAt(0, 9.8, true);
  const clear = previewShot(end, setup);
  assert.equal(clear.contact, null);
  assert.equal(clear.moved.length, 0);
  assert.ok(distance(target(setup), clear.stop) < 0.001);
  const red = roll(end, setup);
  red.z = 9.97; // A previous push has left the ball straddling the baseline.
  end.turn = 'blue';
  const shot = aimAt(0, 9.905, true);
  const prediction = previewShot(end, shot);
  assert.equal(prediction.moved[0].from, red);
  assert.equal(prediction.moved[0].out, true);
  roll(end, shot);
  assert.ok(!end.balls.includes(red));
});
