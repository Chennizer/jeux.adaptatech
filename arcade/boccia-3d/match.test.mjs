// Run with node --test arcade/boccia-3d/match.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BALLS, ENDS, RADIUS, aimAt, distance, measure, newEnd, nextTeam, release, step, target
} from './match.js';

function roll(end, aim) {
  const shot = release(end, aim);
  for (let i = 0; i < 1000; i++) {
    if (!step(end).moving) return shot;
  }
  assert.fail('The balls did not come to rest');
}

test('the guide and the ball agree on clear shots at several angles and powers', () => {
  for (const aim of [{ angle: -26, power: 15 }, { angle: 0, power: 52 }, { angle: 14, power: 87 }]) {
    const end = newEnd(1);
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
    const shot = roll(end, { angle: 26, power: 100 });
    assert.ok(!end.balls.includes(shot));
    end.turn = nextTeam(end);
  }
  assert.deepEqual(end.left, { red: 0, blue: 0 });
  assert.equal(end.turn, null);
  assert.equal(measure(end).red, 0);
  assert.equal(measure(end).blue, 0);
});

test('an out-of-bounds jack is replaced without overlapping a ball on the cross', () => {
  const end = newEnd(1);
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
