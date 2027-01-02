import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aimAt, distance, measure, newEnd, previewShot, RADIUS, target } from './match.js';
import { isScanning, legSeconds, newShot, place, press, sweep, sweepSeconds } from './controls.js';

test('the helper fixes a line, the switch chooses one of three strengths then releases at leisure', () => {
  const shot = newShot('tactical');
  assert.equal(shot.stage, 'place');
  press(shot);
  assert.equal(shot.stage, 'place');
  assert.equal(place(shot, { x: -0.8, z: 4 }, false), true);
  assert.ok(shot.angle < 0);
  assert.equal(shot.stage, 'place');
  const point = { x: 0.35, z: 6 };
  place(shot, point);
  assert.equal(shot.stage, 'power');
  assert.ok(distance(point, target(shot)) < 1e-6);
  assert.equal(place(shot, { x: -1.2, z: 4 }, false), false);
  const angle = shot.angle;
  for (const speed of [0, 50, 100]) {
    const duration = sweepSeconds(speed);
    for (let i = 0; i < 5; i++) {
      sweep(shot, (i + 0.1) * legSeconds('tactical', duration), duration);
      assert.equal(shot.choice, i % 3);
      assert.equal(shot.power, shot.powers[i % 3]);
      assert.equal(shot.angle, angle);
    }
  }
  press(shot);
  assert.equal(shot.stage, 'throw');
  assert.ok(!isScanning(shot));
  const locked = structuredClone(shot);
  sweep(shot, 120, 5);
  assert.deepEqual(shot, locked);
  press(shot);
  assert.equal(shot.stage, 'launch');
  assert.equal(place(shot, point), false);
});

test('direct selection and retargeting work without spending a ball', () => {
  const shot = newShot('tactical');
  place(shot, { x: 2, z: 7 });
  press(shot, 2);
  assert.equal(shot.power, shot.powers[2]);
  assert.equal(shot.stage, 'throw');
  assert.equal(place(shot, { x: -3.2, z: 8 }), false);
  assert.equal(shot.stage, 'throw');
  place(shot, { x: -1, z: 5 });
  assert.equal(shot.stage, 'power');
  assert.equal(shot.choice, 0);
  assert.ok(shot.angle < 0);
});

test('the three rolls stay ordered and clear of exterior lines, including the corners', () => {
  for (const x of [-3, -2.9, -1, 0, 1.3, 2.65, 3]) {
    for (const z of [0, 0.1, 2, 4, 6, 8.75, 9.5, 10]) {
      const shot = newShot('tactical');
      place(shot, { x, z });
      const [low, mid, high] = shot.powers;
      assert.ok(low > 0 && low < mid && mid < high);
      for (const power of shot.powers) {
        const stop = target({ angle: shot.angle, power });
        assert.ok(Math.abs(stop.x) < 3 - RADIUS);
        assert.ok(stop.z > RADIUS && stop.z < 10 - RADIUS);
      }
    }
  }
});

test('same-line choices move the jack short, between two reds or past them into two blues', () => {
  const end = newEnd(1);
  Object.assign(end.jack, { x: 0, z: 6 });
  end.left = { red: 1, blue: 0 };
  for (const [team, x, z] of [['blue', 0.24, 6], ['red', 0.22, 6.8], ['red', -0.22, 6.8],
    ['blue', 0.1, 7.7], ['blue', -0.17, 7.7]]) end.balls.push({ team, x, z, vx: 0, vz: 0 });
  const shot = newShot('tactical');
  place(shot, end.jack);
  const results = shot.powers.map(power => {
    const { simulation } = previewShot(end, { angle: shot.angle, power });
    const { red, blue } = measure(simulation);
    return [red, blue];
  });
  assert.deepEqual(results, [[0, 1], [2, 0], [0, 2]]);
  assert.equal(shot.powers[0], aimAt(0, 6).power);
  assert.equal(end.left.red, 1);
});
