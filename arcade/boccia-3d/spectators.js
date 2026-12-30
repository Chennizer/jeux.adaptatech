import * as T from '../../pedagogique/developpement-cerebral/vendor/three.module.min.js';

const ink = 0x13233d, steel = 0xabc7dc, white = 0xfffbef, gold = 0xffc438;
const red = 0xff334e, blue = 0x206fff, mint = 0x38e2c2;

// Pose the figures in local coordinates, then batch by shape so the
// number of draw calls stays independent of the number of details.
export function buildSpectators(shade) {
  const root = new T.Group();
  const batches = new Map();
  const sphere = new T.SphereGeometry(1, 14, 10);
  const box = new T.BoxGeometry();
  const tube = new T.CylinderGeometry(1, 1, 1, 12);
  const hoop = new T.TorusGeometry(1, 0.106, 8, 32);
  const smile = new T.TorusGeometry(1, 0.19, 6, 14, Math.PI);
  const shadow = new T.PlaneGeometry();
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI * (0.5 + i / 5), radius = i % 2 ? 0.48 : 1;
    const x = radius * Math.cos(angle), y = radius * Math.sin(angle);
    if (i) star.lineTo(x, y);
    else star.moveTo(x, y);
  }
  const badge = new T.ShapeGeometry(star);

  function group(parent, x, y, z, yaw = 0) {
    const obj = new T.Group();
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    parent.add(obj);
    return obj;
  }
  function part(parent, shape, color, x, y, z, w, h = w, d = w) {
    const obj = group(parent, x, y, z);
    obj.scale.set(w, h, d);
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push({ obj, color });
    return obj;
  }
  function rod(parent, color, r, from, to) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const middle = a.clone().lerp(b, 0.5);
    const obj = part(parent, tube, color, ...middle, r, a.distanceTo(b), r);
    obj.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, b.sub(a).normalize());
  }
  function floorShade(parent, x, z, width, depth) {
    part(parent, shadow, white, x, 0.003, z, width, depth, 1).rotation.x = -Math.PI / 2;
  }
  function eyes(parent, x, y, z) {
    for (const side of [-1, 1]) {
      part(parent, sphere, ink, x * side, y, z, 0.03, 0.043, 0.023);
      part(parent, sphere, white, x * side - 0.009, y + 0.015, z + 0.019, 0.009);
    }
  }

  function chair(base, team, accent) {
    floorShade(base, 0, 0.1, 1.7, 2.18);
    part(base, box, team, 0, 0.46, 0.06, 0.65, 0.11, 0.61);
    part(base, box, ink, 0, 0.53, 0.08, 0.63, 0.08, 0.59);
    part(base, box, ink, 0, 0.76, -0.24, 0.62, 0.52, 0.09).rotation.x = -0.12;
    part(base, box, ink, 0, 0.11, 0.52, 0.51, 0.05, 0.26);
    for (const side of [-1, 1]) {
      const x = side * 0.29;
      rod(base, steel, 0.03, [x, 0.5, -0.21], [x, 1.05, -0.29]);
      rod(base, team, 0.035, [x, 0.47, 0.25], [x * 0.82, 0.12, 0.53]);
      rod(base, steel, 0.026, [x, 0.27, -0.02], [x, 0.17, 0.47]);
      const caster = group(base, x, 0.102, 0.47, side * Math.PI / 2);
      part(caster, tube, ink, 0, 0, 0, 0.102, 0.065).rotation.x = Math.PI / 2;
      part(caster, tube, accent, 0, 0, 0, 0.055, 0.07).rotation.x = Math.PI / 2;
      floorShade(base, x, 0.47, 0.23, 0.41);
      // Canted wheels with push rims and star-pattern spoke guards.
      const wheel = group(base, side * 0.407, 0.39, -0.064, side * Math.PI / 2);
      wheel.rotation.order = 'ZXY';
      wheel.rotation.z = 0.14 * side;
      part(wheel, hoop, ink, 0, 0, 0, 0.356);
      part(wheel, tube, team, 0, 0, 0, 0.339, 0.04).rotation.x = Math.PI / 2;
      part(wheel, hoop, white, 0, 0, 0.045, 0.293);
      part(wheel, tube, ink, 0, 0, 0.02, 0.24, 0.025).rotation.x = Math.PI / 2;
      part(wheel, badge, accent, 0, 0, 0.037, 0.2);
      part(wheel, sphere, white, 0, 0, 0.048, 0.047);
      floorShade(base, side * 0.457, -0.064, 0.31, 0.95);
    }
  }

  function supporter(side, x, z) {
    const left = side < 0;
    const team = left ? red : blue, accent = left ? gold : mint;
    const skin = left ? 0xb96540 : 0xffbf8c;
    const hair = left ? 0x301e35 : 0x9e3923;
    const base = group(root, x, 0, z, -side * 1.29);
    chair(base, team, accent);
    for (const s of [-1, 1]) {
      const leg = group(base, s * 0.128, 0, 0);
      part(leg, sphere, ink, 0, 0.625, 0.196, 0.125, 0.123, 0.295);
      rod(leg, ink, 0.096, [0, 0.62, 0.39], [0, 0.21, 0.49]);
      part(leg, sphere, white, 0, 0.212, 0.56, 0.115, 0.08, 0.179);
      part(leg, sphere, team, 0, 0.247, 0.529, 0.11, 0.09, 0.137);
    }
    const body = group(base, 0, 0.863, 0, side * 0.21);
    part(body, sphere, team, 0, 0, 0, 0.282, 0.326, 0.207);
    part(body, badge, white, 0, 0.016, 0.207, 0.11);
    part(body, sphere, accent, 0, 0.218, -0.02, 0.273, 0.115, 0.224);
    for (const s of [-1, 1]) {
      const waving = s === side;
      const end = waving ? [s * 0.599, 0.43, -0.113] : [s * 0.324, -0.064, 0.33];
      const elbow = waving ? [s * 0.47, 0.18, -0.025] : [s * 0.333, -0.074, 0.105];
      rod(body, team, 0.105, [s * 0.19, 0.108, 0], elbow);
      part(body, sphere, team, ...elbow, 0.105);
      rod(body, skin, 0.078, elbow, end);
      part(body, sphere, skin, ...end, 0.099, waving ? 0.119 : 0.096, 0.081);
      if (waving) {
        const palm = group(body, ...end, s * 0.56);
        palm.rotation.z = -s * 0.31;
        part(palm, sphere, skin, -s * 0.088, 0, 0.04, 0.047, 0.071, 0.04);
        for (const i of [-1, 0, 1]) {
          part(palm, sphere, skin, i * 0.066, 0.093 - i * i * 0.015, 0, 0.033, 0.084, 0.033).rotation.z = -i * 0.27;
        }
      }
    }
    const head = group(body, 0, 0.502, 0.04, side * 0.4);
    head.rotation.z = side * 0.1;
    part(head, sphere, skin, 0, 0, 0, 0.31, 0.296, 0.286);
    eyes(head, 0.116, 0.008, 0.266);
    part(head, smile, ink, 0, -0.057, 0.273, 0.074, 0.057, 0.07).rotation.z = Math.PI;
    for (const s of [-1, 1]) {
      part(head, sphere, skin, s * 0.287, 0, 0, 0.062, 0.085, 0.069);
      part(head, sphere, left ? 0xd76749 : 0xff876c, s * 0.187, -0.05, 0.221, 0.05, 0.023, 0.015);
    }
    part(head, sphere, hair, 0, 0.109, -0.064, 0.341, 0.276, 0.317);
    if (left) {
      for (const s of [-1, 1]) {
        part(head, sphere, hair, s * 0.265, 0.259, -0.1, 0.169);
        part(head, sphere, gold, s * 0.199, 0.214, -0.077, 0.134);
      }
      for (let i = -2; i <= 2; i++) {
        part(head, sphere, hair, i * 0.109, 0.271 - i * i * 0.02, 0.122, 0.126);
      }
      part(head, tube, gold, 0, 0.154, 0, 0.316, 0.071, 0.301);
    } else {
      for (const s of [-1, 1]) {
        part(head, hoop, ink, s * 0.119, 0.008, 0.286, 0.103, 0.093, 0.125);
        part(head, sphere, mint, s * 0.318, 0.01, -0.008, 0.082, 0.141, 0.132);
      }
      part(head, box, ink, 0, 0.016, 0.293, 0.06, 0.022, 0.022);
      part(head, sphere, hair, -0.086, 0.226, 0.161, 0.25, 0.101, 0.134).rotation.z = 0.37;
      part(head, sphere, hair, 0.188, 0.196, 0.134, 0.166, 0.09, 0.105).rotation.z = -0.58;
      part(head, hoop, mint, 0, 0.04, -0.055, 0.34, 0.355, 0.29);
      // A communication display on an adjustable arm, showing a pixel heart.
      rod(base, ink, 0.023, [-0.28, 0.61, 0.32], [-0.29, 0.91, 0.58]);
      const tablet = group(base, -0.245, 0.947, 0.565, 0.87);
      part(tablet, box, ink, 0, 0, 0, 0.36, 0.273, 0.043);
      part(tablet, box, mint, 0, 0, 0.023, 0.31, 0.224, 0.01);
      for (const s of [-1, 1]) part(tablet, box, red, s * 0.048, 0.059, 0.031, 0.062, 0.03, 0.01);
      for (let i = 0; i < 4; i++) part(tablet, box, red, 0, 0.029 - i * 0.03, 0.031, 0.21 - i * 0.06, 0.031, 0.01);
    }
  }

  function assistanceDog() {
    const dog = group(root, -4.55, 0, -3.72, 1.08);
    const fur = 0xf4a943, cream = 0xffedbe, ear = 0xb35a20;
    floorShade(dog, 0, 0, 0.97, 1.45);
    part(dog, sphere, fur, 0, 0.155, -0.1, 0.212, 0.151, 0.252);
    part(dog, sphere, fur, 0, 0.16, -0.382, 0.063, 0.075, 0.22).rotation.x = 0.44;
    for (const s of [-1, 1]) {
      part(dog, sphere, fur, s * 0.102, 0.165, 0.162, 0.076, 0.161, 0.066);
      part(dog, sphere, cream, s * 0.102, 0.055, 0.198, 0.085, 0.055, 0.111);
    }
    // Contrasting vest, reflective trim and a handle above the dog's back.
    part(dog, sphere, blue, 0, 0.337, 0, 0.21, 0.24, 0.264);
    part(dog, sphere, gold, 0, 0.336, 0.121, 0.187, 0.183, 0.166);
    part(dog, hoop, ink, 0, 0.525, -0.161, 0.125, 0.163, 0.147).rotation.y = Math.PI / 2;
    const patch = group(dog, -0.205, 0.355, -0.02, -Math.PI / 2);
    part(patch, badge, white, 0, 0, 0, 0.093);
    const head = group(dog, 0, 0.672, 0.166, -0.42);
    head.rotation.z = 0.14;
    part(head, sphere, fur, 0, 0, 0, 0.227, 0.209, 0.209);
    for (const s of [-1, 1]) {
      part(head, sphere, ear, s * 0.211, -0.024, -0.015, 0.082, 0.171, 0.117).rotation.z = s * 0.24;
    }
    eyes(head, 0.092, 0.03, 0.19);
    part(head, sphere, ink, 0, -0.106, 0.189, 0.079, 0.062, 0.07);
    part(head, sphere, 0xff6879, 0, -0.15, 0.238, 0.046, 0.059, 0.026);
    part(head, sphere, cream, 0, -0.052, 0.2, 0.133, 0.084, 0.086);
    part(head, sphere, ink, 0, -0.02, 0.286, 0.055, 0.039, 0.029);
  }

  supporter(-1, -4.56, -7.55);
  supporter(1, 4.69, -6.6);
  assistanceDog();

  const result = new T.Group();
  const paint = new T.MeshStandardMaterial({ roughness: 0.84 });
  root.updateMatrixWorld();
  for (const [shape, parts] of batches) {
    const batch = new T.InstancedMesh(shape, shape === shadow ? shade : paint, parts.length);
    parts.forEach(({ obj, color }, i) => {
      batch.setMatrixAt(i, obj.matrixWorld);
      batch.setColorAt(i, new T.Color(color).multiplyScalar(1.28));
    });
    result.add(batch);
  }
  return result;
}
