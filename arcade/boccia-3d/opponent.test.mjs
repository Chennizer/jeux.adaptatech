import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ANGLE, MIN_POWER, computerAim, distance, measure, newEnd, nextTeam, previewShot, target, validJack } from './match.js';
import { chooseAim } from './opponent.js';

const levels = ['beginner', 'intermediate', 'expert'];

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('beginner rolls direction and power independently of the jack position', t => {
  const random = t.mock.method(Math, 'random');
  for (const end of [newEnd(1), newEnd(2), newEnd(5, true)]) {
    const rolls = [0, 0.99, 0.99, 0];
    random.mock.mockImplementation(() => rolls.shift());
    const longLeft = chooseAim(end, 'beginner');
    const shortRight = chooseAim(end, 'beginner');
    assert.equal(longLeft.angle, -MAX_ANGLE);
    assert.ok(longLeft.power > 98 && longLeft.power <= 100);
    assert.ok(shortRight.angle > MAX_ANGLE - 1 && shortRight.angle <= MAX_ANGLE);
    assert.equal(shortRight.power, MIN_POWER);
  }
});

test('beginner rarely lands within half a metre but keeps most shots on the court', t => {
  t.mock.method(Math, 'random', seededRandom(326));
  const throws = 300;
  let inPlay = 0, close = 0;
  for (let i = 0; i < throws; i++) {
    const end = newEnd(i % 3 + 1);
    const { stop, simulation } = previewShot(end, chooseAim(end, 'beginner'));
    if (!stop) continue;
    inPlay++;
    if (distance(stop, simulation.jack) <= 0.5) close++;
  }
  assert.ok(inPlay >= throws * 0.85);
  assert.ok(close > 0 && close <= throws * 0.05);
});

test('intermediate and the default reproduce the original computer aim', t => {
  const random = t.mock.method(Math, 'random');
  const end = newEnd(2);
  for (const value of [0, 0.33, 0.999]) {
    random.mock.mockImplementation(() => value);
    assert.deepEqual(chooseAim(end), computerAim(end));
    assert.deepEqual(chooseAim(end, 'intermediate'), computerAim(end));
  }
});

test('all three levels open competition with a valid jack and retain the first colour', t => {
  const random = t.mock.method(Math, 'random');
  for (const level of levels) {
    for (const value of [0, 0.5, 0.999]) {
      random.mock.mockImplementation(() => value);
      const end = newEnd(2, true);
      const { simulation } = previewShot(end, chooseAim(end, level));
      assert.ok(validJack(simulation.jack));
      assert.equal(nextTeam(simulation), 'blue');
      assert.equal(simulation.throwingJack, false);
      assert.equal(simulation.left.blue, 6);
    }
  }
});

test('the expert can move the jack to a scoring pair without changing the live game', t => {
  t.mock.method(Math, 'random', () => 0);
  const end = newEnd(2);
  Object.assign(end.jack, { x: 0, z: 6 });
  for (const [team, x, z] of [['red', 0.21, 6], ['blue', 0.22, 6.8], ['blue', -0.22, 6.8]]) {
    end.balls.push({ team, x, z, vx: 0, vz: 0 });
  }
  end.left = { red: 0, blue: 1 };
  assert.equal(measure(end).red, 1);
  const before = structuredClone(end);
  const aim = chooseAim(end, 'expert');
  assert.deepEqual(end, before);
  assert.ok(target(aim).z > 6.8);
  const { simulation } = previewShot(end, aim);
  assert.ok(simulation.jack.z > 6.5);
  assert.equal(measure(simulation).blue, 2);
});

test('each higher level wins more ends head-to-head with both colours and all three jacks', t => {
  const random = t.mock.method(Math, 'random');
  for (const [weaker, stronger] of [['beginner', 'intermediate'], ['intermediate', 'expert']]) {
    random.mock.mockImplementation(seededRandom(9618));
    let wins = 0;
    const rounds = 36;
    for (let i = 0; i < rounds; i++) {
      let end = newEnd(i % 3 + 1);
      const side = i % 2 ? 'blue' : 'red';
      while (end.turn) {
        const aim = chooseAim(end, end.turn === side ? stronger : weaker);
        end = previewShot(end, aim).simulation;
        end.turn = nextTeam(end);
      }
      const result = measure(end);
      if (result[side] > result[side === 'red' ? 'blue' : 'red']) wins++;
    }
    assert.ok(wins > rounds / 2, stronger + ' won ' + wins + ' out of ' + rounds);
  }
});
