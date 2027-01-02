import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RADIUS, RAMP, newEnd, release } from './match.js';
import { rampPath } from './scene.js';

const start = rampPath.getPoint(0);
const length = rampPath.getLength();
const tray = rampPath.curves[0].getLength();

test('the ball starts level, follows a smooth slope and exits at court height', () => {
  assert.ok(tray >= RADIUS);
  for (const fraction of [0, 0.5, 1]) {
    const point = rampPath.getPoint(fraction * tray / length);
    assert.equal(point.y, start.y);
    assert.ok(Math.abs(start.z - point.z - fraction * tray) < 1e-6);
  }
  const curves = rampPath.curves;
  for (let i = 1; i < curves.length; i++) {
    const a = curves[i - 1], b = curves[i];
    assert.ok(a.getPoint(1).distanceTo(b.getPoint(0)) < 1e-6);
    assert.ok(a.getTangent(1).dot(b.getTangent(0)) > 0.9999);
  }
  assert.deepEqual(rampPath.getPoint(1).toArray(), [0, RADIUS, -RAMP]);
  assert.ok(rampPath.getTangent(1).z < -0.9999);
});

test('the rolling ball starts at the ramp outlet and continues along its tangent', () => {
  const up = start.clone().set(0, 1, 0);
  for (const angle of [-72, -21, 0, 21, 72]) {
    const rotation = -angle * Math.PI / 180;
    const outlet = rampPath.getPoint(1).applyAxisAngle(up, rotation);
    const tangent = rampPath.getTangent(1).applyAxisAngle(up, rotation);
    const shot = release(newEnd(1), { angle, power: 60 });
    // The ramp pivot is behind the throwing line. Court depth is negative world Z.
    assert.ok(Math.abs(shot.x - outlet.x) < 1e-6);
    assert.ok(Math.abs(shot.z + outlet.z + RAMP) < 1e-6);
    const speed = Math.hypot(shot.vx, shot.vz);
    assert.ok((shot.vx * tangent.x - shot.vz * tangent.z) / speed > 0.9999);
  }
});
