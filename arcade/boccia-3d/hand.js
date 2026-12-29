import * as T from '../../pedagogique/developpement-cerebral/vendor/three.module.min.js';

// Oval cross sections from fingertip towards elbow. Dimensions are in
// centimetres at the same enlarged scale as the arcade ball.
function form(parent, material, rings) {
  const vertices = [], indices = [];
  const sides = 20;
  for (const [z, x, y, width, height] of rings) {
    const base = vertices.length / 3;
    for (let i = 0; i < sides; i++) {
      const angle = i * 2 * Math.PI / sides;
      vertices.push(x + width * Math.cos(angle), y + height * Math.sin(angle), z);
      if (!base) continue;
      const a = base + i, b = base + (i + 1) % sides;
      indices.push(a - sides, b - sides, a, a, b - sides, b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  parent.add(new T.Mesh(geometry, material));
}

export function buildHand() {
  const hand = new T.Group();
  hand.scale.setScalar(0.01);
  hand.rotation.order = 'YXZ';
  const skin = new T.MeshStandardMaterial({ color: 0xe7a273, roughness: 0.84 });
  const nail = new T.MeshStandardMaterial({ color: 0xf6c19e });
  const navy = new T.MeshStandardMaterial({ color: 0x142b47 });
  const jersey = new T.MeshStandardMaterial();
  const trim = new T.MeshStandardMaterial({ color: 0xf2f4ec });
  const oval = new T.SphereGeometry(1, 20, 12);
  const fingers = [];

  // The index and middle fingertips meet the ball together. The outer
  // fingers are successively shorter and curve inwards.
  function finger(x, length, radius, splay, curl) {
    const joint = new T.Group();
    joint.position.set(x, 3.3, 14);
    joint.rotation.order = 'YXZ';
    joint.rotation.y = splay;
    joint.scale.set(radius, radius, length);
    hand.add(joint);
    fingers.push(joint);
    form(joint, skin, [
      [-1, 0, -curl, 0, 0], [-0.98, 0, -curl, 0.58, 0.54],
      [-0.94, 0, -curl + 0.1, 0.85, 0.78], [-0.88, 0, -curl + 0.25, 0.94, 0.88],
      [-0.77, 0, -curl * 0.66, 0.92, 0.89], [-0.67, 0, -curl * 0.45, 0.95, 0.94],
      [-0.50, 0, -curl * 0.17, 0.94, 0.96], [-0.43, 0, 0, 1.02, 1.04],
      [-0.34, 0, 0.03, 1, 0.99], [-0.14, 0, 0.06, 1.06, 1.07],
      [0, 0, 0, 1.12, 1.12], [0.12, 0, 0, 0.9, 0.84], [0.16, 0, 0, 0, 0]
    ]);
    const tip = new T.Mesh(oval, nail);
    tip.position.set(0, 0.99 - curl, -0.88);
    tip.scale.set(0.67, 0.15, 0.083);
    tip.rotation.x = -0.09;
    joint.add(tip);
  }
  finger(-2.05, 14.17, 1.84, 0.01, 1.78);
  finger(1.74, 14.1, 1.91, -0.01, 1.72);
  finger(5.36, 12.45, 1.71, -0.045, 2.65);
  finger(8.43, 9.5, 1.51, -0.09, 3.5);

  form(hand, skin, [
    [11.3, 2.7, 2.6, 0, 0], [12.1, 2.85, 2.6, 5.6, 1.8],
    [13.3, 3.0, 2.55, 6.98, 2.55], [15.1, 3.08, 2.4, 7.48, 2.98],
    [18.5, 3, 2.15, 7.32, 3.35], [22, 2, 2, 7, 3.63],
    [26, 1.35, 2.15, 6.2, 3.33], [29, 1.2, 2.05, 5.65, 3.19],
    [33, 1, 2, 5.86, 3.46]
  ]);
  const thumb = new T.Group();
  thumb.position.set(-1, 1.1, 22);
  thumb.rotation.y = 0.58;
  hand.add(thumb);
  form(thumb, skin, [
    [-14, 0, -2, 0, 0], [-13.4, 0, -2, 1.45, 1.42], [-12, 0, -2, 1.98, 1.81],
    [-10.4, 0, -1.83, 1.96, 1.96], [-8.4, 0, -1.4, 1.87, 1.93],
    [-5.3, 0, -0.8, 2.1, 2.16], [-2.1, 0, -0.14, 2.99, 2.57],
    [1, 0, 0, 3.22, 2.64], [4, 0, 0, 2.2, 1.93], [5, 0, 0, 0, 0]
  ]);
  const thumbnail = new T.Mesh(oval, nail);
  thumbnail.position.set(-1.59, -1.23, -11.85);
  thumbnail.scale.set(0.27, 1.14, 1.4);
  thumbnail.rotation.z = -0.42;
  thumb.add(thumbnail);

  // The sleeve continues below the frame even in portrait orientation.
  form(hand, navy, [[29, 1, 2, 5.72, 3.3], [29.4, 1, 2, 6.45, 4.08],
    [30.2, 1, 2, 6.53, 4.12], [36, 1, 1.9, 6.9, 4.59],
    [37, 1, 1.8, 7.53, 5.46], [54, 1, -0.5, 9.2, 7.24], [120, 1, -19, 11.9, 10]]);
  form(hand, jersey, [[30, 1, 2, 6.6, 4.16], [35, 1, 1.95, 6.9, 4.6]]);
  form(hand, trim, [[31, 1, 2, 6.71, 4.3], [31.65, 1, 2, 6.76, 4.36]]);

  hand.pose = (start, pushDistance, reach, travel, turn, team) => {
    hand.visible = reach > 0 && travel < 1;
    if (!hand.visible) return;
    // Distance grows quadratically with time. Track the ball along the
    // tray, then lift the fingertips clear as gravity takes over.
    const retreat = T.MathUtils.inverseLerp(Math.sqrt(pushDistance), 1, Math.sqrt(travel));
    const away = (1 - reach) ** 3 + Math.max(0, retreat) ** 2.5;
    const press = Math.min(travel, pushDistance);
    const extension = press / pushDistance;
    // Rotate around the ball's centre so the finger pads stay on its
    // surface even when aiming towards a sideline.
    const yaw = T.MathUtils.clamp(-0.23 - 0.75 * turn, -0.68, 0.48);
    const pad = 0.087 - 0.001 * extension;
    const side = 0.38 * away, back = 1.12 * away;
    hand.position.copy(start);
    hand.position.x += pad * Math.sin(yaw) + side * Math.cos(turn) - back * Math.sin(turn);
    hand.position.z += pad * Math.cos(yaw) - press + side * Math.sin(turn) + back * Math.cos(turn);
    hand.position.y += 0.034 + 0.35 * away - 1.6 * away * away;
    hand.rotation.y = yaw;
    hand.rotation.x = 0.12 + 0.22 * away - 0.10 * extension;
    const curl = Math.sqrt(away);
    for (let i = 0; i < fingers.length; i++) fingers[i].rotation.x = -(0.22 + 0.08 * i) * curl;
    thumb.rotation.y = 0.57 + 0.19 * curl;
    jersey.color.set(team === 'red' ? 0xe7203c : 0x186bfe);
  };
  return hand;
}
