function drawTurtle(ctx, image, phase, active) {
  // The atlas contains a torso and two independent front flippers. The
  // turtle is facing left at a slight angle toward the camera.
  const arc = phase + 0.12 * Math.sin(phase);
  const lift = 0.33 - (0.49 + 0.15 * active) * Math.cos(arc);
  const sweep = 0.29 - (0.25 + 0.10 * active) * Math.sin(arc);
  const pitch = 0.71 * Math.cos(arc - 0.1);
  function forelimb(side) {
    const near = side === 1;
    // Orthographic projection of the rotated shoulder-to-tip vector.
    const x = Math.sin(sweep + side * 0.70) * Math.cos(lift);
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
  forelimb(1);
  ctx.restore();
}
// Phase is one jet of the bell, in radians. All motion trails the bell by depth.
function drawJelly(ctx, phase, active) {
  const { sin, cos, PI } = Math;
  const squeeze = (.5 + .5 * sin(phase + .34 * sin(phase))) ** 1.35;
  const width = 1 - .195 * squeeze;
  const height = 1 + .1 * squeeze;
  const rim = -53 + 4 * squeeze;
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
        const lag = phase - t * 4.9;
        const bend = 12 * sin(lag + .7) + 10 * sin(2 * lag + seed)
          + 3 * cos(3 * lag - 12 * t + 1.7 * seed);
        const x = u * ((lip - 1) * width + t * (15 * squeeze - 17 + 15 * cos(seed)))
          + t * bend + 5 * sin(t * PI) * sin(lag + seed);
        const y = rim + (front ? 10 : -9) * v + length * t + 5 * t * cos(lag + seed);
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
      const x = i * (13 - 2 * squeeze + 5 * sin(4 * t)) + t * (12 * sin(lag + .7)
        + 13 * sin(2 * lag - t + i * 1.8) + 3 * sin(roll));
      const y = rim - 20 + t * length + 7 * t * cos(lag + i);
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
// Seen from below the left shoulder. Each fin bends along the span,
// with the trailing edge following the leading edge through the stroke.
function drawManta(ctx, phase, active = 0) {
  ctx.save();
  ctx.translate(-20, 0);
  const {sin,cos} = Math;
  const roll = .60 + .08 * sin(phase-.6);
  const c = cos(roll), s = sin(roll);
  const project = (x,y,z) => [.835*x + .48*(c*y-s*z), s*y+c*z];
  const gradient = (p, q, ...colors) => {
    const g = ctx.createLinearGradient(...p,...q);
    colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  };
  const fill = (d,color) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  };

  function wing(side) {
    let frontY = 24*side, frontZ = 0;
    const amplitude = .88 + active*.19;
    const sections = [];
    for (let i=0; i<=24; i++) {
      const u = i/24;
      if (i) {
        const angle = amplitude*(.22+.89*u);
        const lead = angle*sin(phase - 1.36*u);
        frontY += side*5.75*cos(lead);
        frontZ += 5.75*sin(lead);
      }
      const a = project(-78 + (63+54*u)*u, frontY, frontZ);
      const edge = project(34 - 64*u*(1-u) + 5*u, frontY - side*18*(1-u)**2,
        frontZ+(1-u)*(1-19*u*cos(phase-1.36*u)));
      sections.push({a, b:edge, y:(a[1]+edge[1])*.5});
    }
    function ribbon(start, end) {
      const dy = side*(sections[end].y-sections[start].y);
      const light = Math.min(1, Math.max(0, dy / ((end-start)*4.1)));
      const color = (r,g,b) => `rgb(${3+r*light},${26+g*light},${53+b*light})`;
      const paint = ctx.createRadialGradient(-22,6,6,-22,6,144);
      paint.addColorStop(0, '#528fa5');
      paint.addColorStop(.18, color(70,115,111));
      paint.addColorStop(.4, color(30,77,87));
      paint.addColorStop(.8, '#032543');
      paint.addColorStop(1, '#031a32');
      ctx.beginPath();
      for (let i=start; i<=end; i++) ctx.lineTo(...sections[i].a);
      for (let i=end; i>=start; i--) ctx.lineTo(...sections[i].b);
      ctx.closePath();
      ctx.fillStyle=paint;
      ctx.fill();
      ctx.beginPath();
      for (let i=start; i<=end; i++) ctx.lineTo(...sections[i].a);
      for (let i=end; i>=start; i--) {
        const {a,b}=sections[i], t=.1*(1-i/24);
        ctx.lineTo(a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]));
      }
      ctx.fillStyle='rgba(2,19,42,.55)';
      ctx.fill();
    }
    // Split where a fin folds away from the camera. Paint the far surface first.
    const breaks=[0];
    for (let i=1; i<24; i++) {
      const d=sections[i].y;
      if ((d-sections[i-1].y)*(sections[i+1].y-d)<0) breaks.push(i);
    }
    breaks.push(24);
    for (let k=0; k<breaks.length-1; k++) {
      const j=side<0 ? breaks.length-2-k : k;
      ribbon(breaks[j], breaks[j+1]);
    }
  }

  // Tapered whip tail and small dorsal fin.
  const wave = 5*sin(phase-1.9), tip=7*cos(phase-2.7);
  fill(`M28 -3 Q64 0 103 ${wave} Q142 ${wave*2} 170 ${tip} Q142 ${wave*2+1} 103 ${wave+1} Q73 2 29 3Z`, '#041d38');
  fill('M11 -6Q24 -8 40 -19Q34 -11 40 -2L16 2Z','#021631');
  wing(-1);
  fill('M-65 -15Q-94 -15 -101 -21C-100 -13 -97 -8 -88 -7L-75 -2Z','#082a46');
  fill('M-101 -21Q-97 -17 -80 -14Q-94 -13 -101 -21','#367d90');

  // Cranial disc, belly and pelvic fins.
  fill('M-76 -13 C-59 -22 -4 -10 32 -6Q47 -5 52 -1L39 0L48 6Q37 6 30 5C-4 14 -34 24 -59 17C-74 13 -82 4 -76 -13Z',
    gradient([-38,-15],[-35,22],'#124466','#225d7d','#347693','#4d8b9c','#255d80'));
  fill('M-73 -12Q-38 -4 -12 -7Q6 -8 22 -5Q5 -2 1 2Q6 4 25 4L-11 8Q-40 11 -54 14Q-66 5 -73 -12',
    gradient([-66,-4],[24,8],'#326c82','#73b0bb','#477d99','#144262'));
  for (let i=0; i<5; i++) {
    const x=-57+i*6.3;
    fill(`M${x} -9 q-1 3 4 6 q-9 -2 -4 -6`, '#0a3851');
  }
  fill('M-77 -12Q-68 -12 -53 9Q-75 5 -77 -12Z', '#021325');
  fill('M-78 -12Q-73 3 -56 8Q-74 7 -78 -12', '#4c8798');
  wing(1);
  for (let i=0; i<5; i++) {
    const x=-48+i*6.3;
    fill(`M${x} 5 q-2 4 3 10 q-8 -5 -3 -10`, '#0c3955');
  }
  fill('M-57 6C-71 12 -76 12 -87 7Q-85 16 -68 18L-45 15Z',
    gradient([-70,5],[-70,15],'#061931','#0c3653','#407d8e'));
  fill('M-87 7Q-80 13 -68 15Q-84 14 -87 7','#75a7ab');
  fill('M-63 7Q-58 4 -55 7Q-60 10 -63 7','#03152b');
  // Scattered pigmentation on the ventral surface.
  ctx.fillStyle = 'rgba(1,28,53,.65)';
  ctx.beginPath();
  for (const [x,y,r] of [[-19,1,1.1],[-16,-1,.8],[-12,2,1.4],[-8,8,1.1],[-7,5,.6],[-4,4,.8],[4,1,.6],[3,-2,1.1],[6,-3,.6]]) {
    ctx.moveTo(x+r,y);
    ctx.arc(x,y,r,0,2*Math.PI);
  }
  ctx.fill();
  ctx.restore();
}
