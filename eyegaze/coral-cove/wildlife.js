function drawTurtle(ctx, image, phase, active, response = 0, wave = 0, variant = 0) {
  // The atlas contains a torso and two independent front flippers. The
  // turtle is facing left at a slight angle toward the camera.
  // A broad downstroke carries the turtle into a glide. The shoulders
  // recover slightly out of phase and the blades feather on the way up.
  const arc = phase + .2 * Math.sin(phase - 1);
  function forelimb(side) {
    const near = side === 1;
    const beat = arc + .065 * side;
    const salute = near ? wave * (.45 + .085 * Math.sin(beat)) : 0;
    const lift = .38 - (.43 + .065 * active) * Math.cos(beat) - salute;
    const sweep = .21 - (.19 + .05 * active) * Math.sin(beat - .22);
    const pitch = .18 + .48 * Math.cos(beat - .6);
    // Orthographic projection of the rotated shoulder-to-tip vector.
    const x = Math.sin(sweep + side * .81) * Math.cos(lift);
    const y = Math.sin(lift);
    const length = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    ctx.save();
    ctx.translate(near ? 613 : 421, near ? 344 : 338);
    ctx.rotate(angle);
    ctx.scale(length * (near ? 0.99 : 0.94), (near ? 1 : 0.92) * Math.cos(pitch));
    ctx.rotate(near ? -0.56 : -2.58);
    if (near) ctx.drawImage(image, 0, 504, 785, 520, -118, -96, 785, 520);
    else ctx.drawImage(image, 785, 504, 751, 520, -626, -107, 751, 520);
    ctx.restore();
  }
  ctx.save();
  ctx.scale(0.2, 0.2);
  ctx.translate(-768, -341);
  forelimb(-1);
  ctx.drawImage(image, 0, 0, 1536, 504, 0, 0, 1536, 504);
  // A soft blink acknowledges the visitor at a different point on each greeting.
  const lidPhase = Math.abs(response - (variant ? 1.35 : .86)) * 8;
  const blink = lidPhase < Math.PI/2 ? active * Math.cos(lidPhase) ** 2 : 0;
  if (blink > 0) {
    const lid = ctx.createLinearGradient(157, 111, 201, 164);
    lid.addColorStop(0, '#ffea9e');
    lid.addColorStop(.35, '#ecc577');
    lid.addColorStop(.76, '#73955e');
    lid.addColorStop(1, '#345945');
    const x1 = 153 - 5 * blink, y1 = 123 + 44 * blink;
    const x2 = 181 + 37 * blink, y2 = 96 + 80 * blink;
    ctx.beginPath();
    ctx.moveTo(143, 174);
    ctx.bezierCurveTo(146, 128, 185, 98, 218, 109);
    ctx.lineTo(218, 114);
    ctx.bezierCurveTo(x2, y2, x1, y1, 143, 174);
    ctx.fillStyle = lid;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(143, 174);
    ctx.bezierCurveTo(x1, y1, x2, y2, 218, 114);
    ctx.lineTo(225, 110);
    ctx.strokeStyle = '#261f21';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  forelimb(1);
  ctx.restore();
}

// Phase is one jet of the bell, in radians. All motion trails the bell by depth.
function drawJelly(ctx, phase, active) {
  const { sin, cos, PI } = Math;
  // Water ejected on contraction lifts the bell. Inertia carries it
  // upward a little further while the rim begins to open again.
  const squeeze = (.5 + .5 * sin(phase + .32 * sin(phase))) ** 1.25;
  const width = 1 - .148 * squeeze;
  const height = 1 + .11 * squeeze;
  const rim = -53 - 6 * sin(phase - .42);
  const rollIn = 7 * squeeze;
  const lip = 68 - rollIn;
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.lineJoin = ctx.lineCap = 'round';

  function paint(fill, opacity, line = 0) {
    ctx.globalAlpha = opacity * alpha;
    if (line) {
      ctx.strokeStyle = fill;
      ctx.lineWidth = line;
      ctx.stroke();
    } else {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  function gradient(g, ...stops) {
    for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
    return g;
  }
  function oval(x, y, rx, ry, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, 2 * PI);
  }
  function light(x, y, radius, color, opacity) {
    const glow = gradient(ctx.createRadialGradient(x, y, 0, x, y, radius),
      0, color, 1, color + '00');
    oval(x, y, radius, radius);
    paint(glow, opacity);
  }

  light(0, rim - 24, 107 + 30 * active, '#6dfcff', .19 + (.51 + .17 * squeeze) * active);
  light(0, rim + 11, 76, '#e99dff', .22 + .45 * active);
  if (active > .01) light(0, rim + 65, 118, '#7deeff', .3 * active);

  // Flexible strands attach to opposite sides of the moving aperture.
  function strands(front) {
    for (let i = 0; i < 14; i++) {
      const a = PI * (i + .3 + .21 * sin(i * 3.6)) / 14;
      const u = cos(a), v = sin(a);
      const seed = i * 7.45 + (front ? 3 : 0);
      const length = 82 + 71 * (.5 + .5 * sin(seed * 3.4)) + 18 * sin(seed * 4);
      ctx.beginPath();
      for (let n = 0; n <= 36; n++) {
        const t = n / 36;
        const lag = phase - t * 3.8;
        const bend = 14 * sin(lag + .7) + 6 * sin(2 * lag + seed)
          + 2 * cos(2 * lag - 9 * t + 1.7 * seed);
        const x = u * ((lip - 1) * width + t * (15 * squeeze - 17 + 15 * cos(seed)))
          + t * bend + 5 * sin(t * PI) * sin(lag + seed);
        const y = rim + (front ? 10 : -9) * v + length * t
          + t * (5 * cos(lag + seed) + 7 * cos(phase - t * 1.6));
        ctx.lineTo(x, y);
      }
      const silk = gradient(ctx.createLinearGradient(0, rim - 5, 0, rim + length + 11),
        0, '#dedfff', .23, '#ffd3e6', .53, '#d4dcff', .84, '#9feaffbf', 1, '#85d4fe17');
      paint(silk, (front ? .5 : .27) + .12 * cos(seed) + .19 * active, .49 + .38 * sin(seed) ** 2);
    }
  }

  strands(false);
  oval(0, rim - 3, (lip - 1) * width, 12 * height);
  paint('#a88eea', .46);
  paint('#badbff', .56, .79);

  // Each oral arm is a translucent folded ribbon. Its two fluted edges undulate
  // independently, briefly crossing to show the underside as the arm twists.
  for (const i of [-1.5, 1.5, -.5, .5]) {
    const rear = Math.abs(i) > 1;
    const length = rear ? 105 + 8 * i : 136 - 22 * i;
    const tint = gradient(ctx.createLinearGradient(0, rim - 12, 0, rim + length),
      0, '#ab79c1', .18, '#ffa4bd', .42, '#ffd4d5', .74, '#d1cafb', 1, '#abdcff55');
    const segments = 96;
    const left = [], right = [];
    for (let n = 0; n <= segments; n++) {
      const t = n / segments;
      const lag = phase - 4 * t;
      const roll = i * 2.1 + 9 * PI * t - .8 * sin(lag);
      const x = i * (13 - 2 * squeeze + 5 * sin(4 * t)) + t * (13 * sin(lag + .7)
        + 7 * sin(2 * lag - t + i * 1.8) + 2 * sin(roll));
      const y = rim - 20 + t * length + t * (5 * cos(lag + i) + 6 * cos(phase - t * 1.6));
      const spread = (rear ? 12 : 15) * (1 - t ** 1.4) * (.7 + .21 * sin(t * 20 + i));
      const frill = .24 * sin(4.1 * roll + 1.3 * t) + .2 * cos(7.1 * roll);
      left.push([x - spread * (.64 + .68 * cos(roll) + frill), y + spread * .6 * sin(roll)]);
      right.push([x + spread * (.84 + .48 * cos(roll + 1) - frill), y - spread * .6 * sin(roll)]);
    }
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    const ribbon = left.concat(right.slice().reverse());
    for (let n = 1; n < ribbon.length; n++) {
      const a = ribbon[n - 1], b = ribbon[n];
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    paint(tint, rear ? .35 : .65);
    paint('#ffe8ff', (rear ? .31 : .69) + .14 * active, .9);
    for (let n = 1; n < segments; n += 8) {
      ctx.beginPath();
      const a = left[n], b = right[n], c = left[n + 5], d = right[n + 7];
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(c[0], c[1], d[0], d[1]);
      ctx.quadraticCurveTo(b[0], b[1], a[0], a[1]);
      paint(sin(.24 * n + i * 2.1) > 0 ? '#fff7de' : '#a477e1', .28);
      paint('#ffe6e4', .3, .7);
    }
  }
  strands(true);

  // A glassy bell, with a ring of scalloped lappets and radial canals.
  ctx.save();
  ctx.translate(0, rim);
  ctx.scale(width, height);
  function scallop(x) {
    return 11.5 * Math.sqrt(Math.max(0, 1 - x * x));
  }
  function edge() {
    ctx.moveTo(lip, 0);
    for (let i = 1; i <= 16; i++) {
      const u = cos(PI * i / 16), w = cos(PI * (i - .5) / 16);
      const y = scallop(u) + .9 * sin(2.7 * i + phase) * sin(PI * i / 16);
      ctx.quadraticCurveTo(lip * w, scallop(w) + (3 + sin(4 * i)) * sin(PI * (i - .5) / 16), lip * u, y);
    }
  }
  ctx.beginPath();
  edge();
  ctx.bezierCurveTo(-74, -11 - rollIn, -59, -61, 0, -61);
  ctx.bezierCurveTo(59, -61, 74, -11 - rollIn, lip, 0);
  ctx.closePath();
  const glass = gradient(ctx.createRadialGradient(-8, 4, 7, 0, 5, 72),
    0, '#fbb8df88', .43, '#c194ff66', .72, '#afaaffad', .88, '#d8ebfff7', 1, '#78dcffde');
  paint(glass, .88);
  paint('#bdfdff', .78, 1.2);
  ctx.clip();
  light(-19, -51, 56, '#dffbff', .78);
  light(27, -33, 39, '#ffa7f6', .49);
  light(-6, 1, 34, '#ff89c0', .6);

  for (let i = 0; i < 16; i++) {
    const a = (i + .5) * PI / 16;
    const u = cos(a), v = sin(a);
    ctx.beginPath();
    ctx.moveTo(u * 8, -59);
    ctx.bezierCurveTo(u * 46, -61 + v * 14, u * 71, -34 + v * 21, u * lip, scallop(u) + 1);
    paint(i % 2 ? '#835acd' : '#fff2ff', .13 + active * .1, 2 + v * 4);
    paint(i % 2 ? '#ffd0ea' : '#d4ffff', .38, .63);
  }
  // Pigment on the bell is fixed in place. Only the tissue beneath it deforms.
  if (!drawJelly.spots) {
    const spots = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 195; i++) {
      const a = 1.5 * sin(i * 2.817 + .79 * cos(i));
      const t = .12 + .87 * (.5 + .5 * sin(6.13 * i)) ** .63;
      const x = sin(a) * 68 * sin(t * 1.56);
      const y = -60 + t * (58 + 11 * cos(a));
      const r = .17 + 1.37 * (.5 + .5 * cos(i * 1.6)) ** 2;
      const spot = spots[i % 3];
      spot.moveTo(x, y);
      spot.ellipse(x, y, r * (.52 + .46 * cos(a)), r, -a * (1 - t), 0, 2 * PI);
    }
    drawJelly.spots = spots;
  }
  ctx.save();
  ctx.scale(lip / 68, 1);
  ctx.fillStyle = '#efffff';
  drawJelly.spots.forEach((spot, i) => {
    ctx.globalAlpha = alpha * (.23 + .23 * i + .25 * active);
    ctx.fill(spot);
  });
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-60, -18);
  ctx.bezierCurveTo(-49, -56, -2, -64, 22, -54);
  ctx.bezierCurveTo(-10, -56, -38, -47, -60, -18);
  paint('#ffffff', .52);
  ctx.beginPath();
  edge();
  paint('#edc0ff', .55, 8);
  paint('#ffeff9', .94, 3);
  ctx.restore();
  ctx.restore();
}

// Look up at the left shoulder. The trailing edge lags behind the leading
// edge. Each marking travels with its own section of the flexible fin.
function drawManta(ctx, phase, active = 0) {
  ctx.save();
  ctx.translate(-20, 0);
  ctx.lineJoin = 'round';
  const { sin, cos, PI } = Math;
  const roll = .68 + .05 * sin(phase - .6);
  const c = cos(roll), s = sin(roll);
  const project = (x, y, z) => [.835 * x + .48 * (c * y - s * z), s * y + c * z];
  const ink = '#0a1b48';
  const gradient = (p, q, ...colors) => {
    const g = ctx.createLinearGradient(...p, ...q);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  function fill(d, color, outline = 0) {
    const path = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    if (outline) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = outline;
      ctx.stroke(path);
    }
  }
  function spot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * PI);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function wing(side) {
    const sections = [];
    let span = 24 * side, lift = 0;
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const beat = phase - 1.57 * u - .075 * side;
      if (i) {
        const pitch = (.78 + active * .12) * (.22 + .83 * u) * sin(beat);
        span += side * 5.75 * cos(pitch);
        lift += 5.75 * sin(pitch);
      }
      const a = project(-78 + (63 + 54 * u) * u, span, lift);
      const b = project(34 - 64 * u * (1 - u) + 5 * u, span - side * 18 * (1 - u) ** 2,
        lift + (1 - u) * (1 - 19 * u * cos(beat)));
      sections.push({ a, b, y: (a[1] + b[1]) * .5 });
    }
    // Interpolate along the chord to keep the cel shadows and spots attached.
    function point(i, t) {
      const { a, b } = sections[i];
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    function ribbon(start, end) {
      const dy = side * (sections[end].y - sections[start].y);
      const facing = dy > 0;
      const wash = ctx.createRadialGradient(-28, 0, 4, -28, 0, 142);
      wash.addColorStop(0, facing ? '#c5f4f5' : '#3160a8');
      wash.addColorStop(.32, facing ? '#4bb5d6' : '#244a97');
      wash.addColorStop(.55, '#325aaf');
      wash.addColorStop(.83, '#203678');
      wash.addColorStop(1, '#1c204f');

      function band(left, right, color) {
        ctx.beginPath();
        for (let i = start; i <= end; i++) ctx.lineTo(...point(i, left(i / 24)));
        for (let i = end; i >= start; i--) ctx.lineTo(...point(i, right(i / 24)));
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.save();
      band(() => 0, () => 1, wash);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.65;
      ctx.stroke();
      ctx.clip();
      const sweep = u => .115 + .35 * u + .08 * sin(6 * u);
      band(() => 0, sweep, '#152862');
      band(() => .018, u => .053 + .15 * u, '#4491e0');
      band(() => .012, () => .046, '#a2fffe');
      band(() => .018, u => .018 + .019 * (1 + cos(14 * u)), '#fff1b5');
      band(u => .91 - .3 * u - .04 * cos(8 * u), () => 1, '#1b295a99');
      band(u => .96 - .04 * sin(4 * u), () => 1, '#698fe6');
      // Short translucent brush strokes following the trailing edge.
      for (let i = start + 1; i < end; i++) {
        const from = point(i - 1, .95);
        const to = point(i, .69 + .11 * sin(4.2 * i));
        ctx.beginPath();
        ctx.moveTo(...from);
        ctx.lineTo(...to);
        ctx.lineTo(...point(i, .96));
        ctx.fillStyle = i % 2 ? '#b9cfff35' : '#6874e330';
        ctx.fill();
      }
      if (facing) {
        band(u => sweep(u) + .025, u => sweep(u) + .32 * (1 - u) ** 3, '#fff6cd8f');
        band(u => .66 - .15 * sin(6 * u), u => .78 - .17 * sin(6 * u), '#a1faff3d');
      }

      // A tide of light runs from the shoulders to the tips with each stroke.
      const light = u => active * (.5 + .5 * cos(phase - 4.8 * u + .4)) ** 3;
      for (let i = Math.max(start, 2); i < Math.min(end, 23); i++) {
        const u = i / 24;
        const tide = light(u);
        const [x, y] = point(i, sweep(u) + .12);
        if (tide > .04) {
          const r = 24 - 12 * u;
          const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
          halo.addColorStop(0, 'rgba(25,255,248,' + tide * .48 + ')');
          halo.addColorStop(1, '#03dffc00');
          spot(x, y, r, halo);
        }
      }
      for (let i = Math.max(start, 2); i < Math.min(end, 23); i++) {
        const u = i / 24;
        const tide = light(u);
        const t = i % 2 ? sweep(u) + .11 : .61 + .08 * cos(i);
        const [x, y] = point(i, t);
        const depth = Math.min(1, Math.abs(sections[i + 1].y - sections[i - 1].y) * .19);
        const size = (1.28 + .49 * sin(i * 5.2)) * (1.2 - .75 * u) * depth;
        spot(x, y, size * (1 + .89 * tide), 'rgb(' + (159 + 96 * tide) + ',246,248)');
        if (i % 2) spot(...point(i, .158), size * .68 + tide * depth, '#7ef7ff');
        if (tide > .08 && i % 6 === 3) {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(tide * depth, tide * depth);
          fill('M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10', '#ffffe7');
          ctx.restore();
        }
      }
      ctx.restore();
    }
    // Split on folds to paint the far side of the wing first.
    const breaks = [0];
    for (let i = 1; i < 24; i++) {
      const d = sections[i].y;
      if ((d - sections[i - 1].y) * (sections[i + 1].y - d) < 0) breaks.push(i);
    }
    breaks.push(24);
    for (let k = 0; k < breaks.length - 1; k++) {
      const j = side < 0 ? breaks.length - 2 - k : k;
      ribbon(breaks[j], breaks[j + 1]);
    }
    // Return the projected tip in body coordinates for the wake.
    const [x, y] = sections[24].a;
    return [x - 20, y];
  }

  // Whip tail and dorsal fin.
  const wave = 5 * sin(phase - 1.9), tip = 10 * sin(phase - 3.2);
  fill(`M28 -4 Q64 0 103 ${wave} Q142 ${wave*2} 170 ${tip} Q142 ${wave*2+1} 103 ${wave+1.5} Q73 2 29 4Z`, ink);
  fill(`M30 -3 Q64 0 103 ${wave} Q73 1 30 0Z`, '#89ddff');
  fill('M11-6Q24-8 40-21Q34-11 40-2L16 2Z', '#284592', 1.5);
  fill('M16-7Q29-12 39-20Q33-12 16-7Z', '#60b4e6');
  const far = wing(-1);
  fill('M-65-15Q-94-15-103-24C-102-12-97-8-88-7L-75-2Z', '#1d3675', 1.3);
  fill('M-102-23Q-97-17-80-14Q-94-13-102-23', '#78ebf5');

  // A pale countershaded belly framed by the darker mantle.
  fill('M-79-14C-57-23-4-10 32-6Q47-5 52-1L39 0L48 6Q37 6 30 5C-4 14-34 26-59 19C-74 15-85 4-79-14Z',
    gradient([-38,-17], [-35,22], '#64c8e8','#83dfef','#b4f2f6','#4e9ed6'));
  fill('M-79-14Q-64-22-42-15Q-70-18-79-11Z', ink);
  fill('M9-8Q46-7 53-1L41 1L49 6Q33 6 16 9L41 4L33 0L47-1Z', ink);
  fill('M-73-12Q-38-4-12-7Q6-8 32-5Q5-2 1 2Q6 4 25 4L-11 8Q-40 11-54 14Q-66 5-73-12',
    gradient([-66,-4], [24,8], '#83d6ea','#ffffde','#b8f4ea','#77c6e7'));
  for (let i = 0; i < 5; i++) {
    const x = -55 + i * 6.3;
    fill(`M${x}-9q-1 3 4 6q-9-2-4-6`, '#294f85');
  }
  fill('M-79-14Q-85-1-75 9Q-83-4-78-14Z', ink);
  fill('M-80-13Q-69-11-54 10Q-79 5-80-13Z', ink);
  fill('M-80-12Q-75 3-56 9Q-78 7-80-12', '#8eeaff');
  const near = wing(1);
  fill('M-55 12Q-30 7-16 7Q5 4 24 4L2 9Q-13 19-51 18Z',
    gradient([-24,7], [-22,18], '#c3f4ee','#bff5f3','#92e3eb'));
  fill('M-56 10Q-15 6 22 4Q-9 15-56 10', '#f8ffe584');
  for (let i = 0; i < 5; i++) {
    const x = -46 + i * 6.3;
    fill(`M${x} 5q-2 4 3 10q-8-5-3-10`, '#264475');
  }
  fill('M-53 5C-69 12-78 12-93 4Q-88 19-68 21Q-59 21-46 16Q-51 14-53 5Z', '#283b83', 1.3);
  fill('M-90 6Q-80 13-68 15Q-84 14-90 6', '#78eafd');
  fill('M-90 8Q-81 19-60 17Q-81 23-90 8', '#b0f9ff');
  fill('M-69 10Q-61 0-54 9Q-64 7-69 10', ink);
  fill('M-67 16Q-56 17-54 10Q-54 17-67 16', '#66b3ee');
  spot(-62, 9, 6.1, ink);
  spot(-62, 9, 4.7, '#ffce66');
  spot(-63, 8.5, 4.0, ink);
  spot(-64.2, 7.4, 1.55, '#ffffff');
  spot(-60.5, 10.8, .65, '#a8faff');
  for (const [x,y,r] of [[-19,1,1.1],[-16,-1,.8],[-12,2,1.4],[-8,8,1.1],[-7,5,.6],[-4,4,.8],[4,1,.6],[3,-2,1.1],[6,-3,.6]]) {
    spot(x, y, r, '#2b4784');
  }
  ctx.restore();
  return [far, near];
}
