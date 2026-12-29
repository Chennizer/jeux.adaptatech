import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RADIUS, RAMP } from './match.js';
import { rampPath } from './scene.js';
import { buildHand } from './hand.js';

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

test('the hand follows the ball across the tray and clears it on the descent', () => {
  const hand = buildHand();
  const vertex = start.clone();
  function gap(travel, degrees) {
    const centre = rampPath.getPoint(travel / length);
    hand.pose(start, tray, 1, travel, degrees * Math.PI / 180, 'red');
    assert.ok(hand.visible);
    hand.updateMatrixWorld();
    let nearest = Infinity;
    hand.traverse(mesh => {
      if (!mesh.isMesh) return;
      const points = mesh.geometry.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        vertex.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld);
        nearest = Math.min(nearest, vertex.distanceTo(centre));
      }
    });
    return nearest - RADIUS;
  }
  for (const angle of [-72, -21, 0, 21, 72]) {
    for (const travel of [0, tray / 2, tray]) assert.ok(Math.abs(gap(travel, angle)) < 0.001);
    assert.ok(gap(tray + 0.15, angle) > 0.05);
  }
  hand.pose(start, tray, 1, length, 0, 'red');
  assert.equal(hand.visible, false);
});
