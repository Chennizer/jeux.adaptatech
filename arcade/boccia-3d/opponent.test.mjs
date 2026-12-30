import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computerAim, measure, newEnd, nextTeam, previewShot, target, validJack } from './match.js';
import { chooseAim } from './opponent.js';

const levels = ['beginner', 'intermediate', 'expert'];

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
  let seed;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  for (const [weaker, stronger] of [['beginner', 'intermediate'], ['intermediate', 'expert']]) {
    seed = 9618;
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
