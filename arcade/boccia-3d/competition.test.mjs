import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPETITION_BALLS, COMPETITION_ENDS, RADIUS, aimAt, distance, measure, newEnd,
  nextTeam, previewShot, release, scoreEnd, scoringBalls, step, validJack
} from './match.js';

function play(end, x, z) {
  const shot = release(end, aimAt(x, z, true));
  for (let i = 0; i < 1000; i++) {
    if (!step(end).moving) {
      end.turn = nextTeam(end);
      return shot;
    }
  }
  assert.fail('The balls did not come to rest');
}

test('four competition ends alternate jack throws without spending coloured balls', () => {
  assert.equal(COMPETITION_ENDS, 4);
  assert.equal(COMPETITION_BALLS, 6);
  for (let number = 1; number <= 4; number++) {
    const end = newEnd(number, true);
    const starter = number % 2 ? 'red' : 'blue';
    assert.equal(end.turn, starter);
    assert.ok(end.throwingJack);
    assert.deepEqual(end.balls, []);
    const before = structuredClone(end);
    const preview = previewShot(end, aimAt(-1.2, 7));
    assert.deepEqual(end, before);
    const jack = play(end, -1.2, 7);
    assert.equal(jack.team, 'white');
    assert.equal(jack, end.jack);
    assert.deepEqual(jack, preview.stop);
    assert.equal(end.throwingJack, false);
    assert.equal(end.turn, starter);
    assert.deepEqual(end.left, { red: 6, blue: 6 });
    assert.equal(play(end, -0.7, 7).team, starter);
    assert.equal(end.left[starter], 5);
    assert.notEqual(end.turn, starter);
  }
});

test('a jack must clear both V arms, the tip and outer lines by its full radius', () => {
  for (const [x, z] of [[0, 3 + RADIUS], [-1, 2.5 + RADIUS * Math.sqrt(1.25)],
    [1, 2.5 + RADIUS * Math.sqrt(1.25)], [3 - RADIUS, 7], [0, 10 - RADIUS]]) {
    assert.equal(validJack({ x, z }), false);
    assert.equal(previewShot(newEnd(1, true), aimAt(x, z, true)).stop, null);
  }
  for (const [x, z] of [[0, 3.1], [2, 2.11], [-2, 2.11], [2.9, 9.9]]) {
    assert.ok(validJack({ x, z }));
    assert.ok(previewShot(newEnd(1, true), aimAt(x, z, true)).stop);
  }
});

test('fouled jacks pass between sides, then a missed first colour costs a ball and repeats', () => {
  const end = newEnd(1, true);
  for (const [x, z, next] of [[0, 2, 'blue'], [0, 10.2, 'red'], [-3.2, 8, 'blue']]) {
    play(end, x, z);
    assert.ok(end.throwingJack);
    assert.equal(end.turn, next);
    assert.equal(end.balls.length, 0);
    assert.ok(validJack(end.jack));
    assert.deepEqual(end.left, { red: 6, blue: 6 });
  }
  play(end, 0, 6);
  assert.equal(end.turn, 'blue');
  for (let left = 5; left >= 0; left--) {
    play(end, 3 - RADIUS, 8);
    assert.equal(end.left.blue, left);
    assert.deepEqual(end.balls, [end.jack]);
    assert.equal(end.turn, left ? 'blue' : 'red');
  }
});

test('knocking the jack across the V moves it in front of an occupied cross', () => {
  const end = newEnd(1, true);
  play(end, 0, 7);
  const onCross = play(end, 0, 5);
  Object.assign(end.jack, { x: 0, z: 3.1, vz: -2 });
  step(end);
  assert.equal(end.jack.x, 0);
  assert.equal(end.jack.vz, 0);
  assert.ok(end.jack.z < 5);
  assert.ok(distance(end.jack, onCross) >= RADIUS * 2);
  assert.ok(distance(end.jack, onCross) < RADIUS * 2 + 0.01);
});

test('the visual count lists actual scoring balls nearest first and honours ties', () => {
  const end = newEnd(5, true);
  const far = play(end, -1.3, 5);
  play(end, 1.5, 5);
  const near = play(end, 0.6, 5);
  assert.deepEqual(scoringBalls(end), [near]);
  assert.equal(scoringBalls(end)[0], near);
  assert.equal(near.team, 'blue');
  assert.equal(far.team, 'red');
  const tied = play(end, -0.6, 5);
  assert.deepEqual(new Set(scoringBalls(end)), new Set([tied, near]));
  assert.equal(end.turn, 'red'); // Last thrower repeats, then alternate while tied.
  play(end, -0.8, 4.5);
  assert.equal(end.turn, 'blue');
  play(end, 1.2, 4);
  assert.equal(end.turn, 'red');
  play(end, 0, 4.4);
  assert.equal(end.turn, 'blue');
  assert.equal(measure(end).red, 2);
  assert.equal(measure(end).blue, 1);
  assert.equal(scoringBalls(end).length, 3);
});

test('scoring order is independent of the order in which the balls were thrown', () => {
  const end = newEnd(5, true);
  const first = play(end, -0.7, 5);
  // The opposing side plays all six wide, leaving red free to add points.
  for (let i = 0; i < 6; i++) play(end, 1.5, 4 + i * 0.3);
  const second = play(end, 0.4, 5);
  assert.equal(end.turn, 'red');
  assert.deepEqual(scoringBalls(end), [second, first]);
  assert.equal(measure(end).red, 2);
});

test('full competition ties lead to alternating extra ends that never inflate the score', () => {
  let totals = { red: 0, blue: 0 };
  for (let n = 1; n <= 7; n++) {
    const end = newEnd(n, true, 'blue');
    if (n <= 4) {
      play(end, 0, 5);
    } else {
      assert.ok(end.tiebreak);
      assert.equal(end.throwingJack, false);
      assert.equal(end.turn, n % 2 ? 'blue' : 'red');
      assert.deepEqual([end.jack.x, end.jack.z], [0, 5]);
    }
    // Equal nearest balls through regulation and the first two tiebreaks.
    play(end, -0.5, 5);
    play(end, n === 7 ? 0.3 : 0.5, 5);
    for (let i = 0; i < 10; i++) play(end, 2, 3.5 + i * 0.4);
    assert.equal(end.turn, null);
    assert.deepEqual(end.left, { red: 0, blue: 0 });
    const { final, winner, scores } = scoreEnd(end, Object.freeze(totals));
    assert.equal(final, n === 7);
    assert.equal(winner, n === 7 ? 'red' : null);
    assert.deepEqual(scores, { red: Math.min(n, 4), blue: Math.min(n, 4) });
    totals = scores;
  }
});

test('a regulation win ends competition immediately, while quick games may still draw', () => {
  const end = newEnd(4, true);
  play(end, 0, 6);
  play(end, 0.4, 6);
  const won = scoreEnd(end, { red: 2, blue: 2 });
  assert.ok(won.final);
  assert.equal(won.winner, 'blue');
  assert.deepEqual(won.scores, { red: 2, blue: 3 });
  const draw = scoreEnd(newEnd(3), { red: 3, blue: 3 });
  assert.ok(draw.final);
  assert.equal(draw.winner, null);
});
