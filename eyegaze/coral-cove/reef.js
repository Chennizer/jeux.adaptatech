// The reef sits on its own painted shelf. All the foreground pieces share a
// local stage 300 units wide, with the surface of the rock at y = 0.
function reefArtist(ctx, rocks, atlases, sunlight) {
  const { PI, cos, sin, abs, min, max } = Math;
  const tau = 2 * PI;
  const clip = n => min(1, max(0, n));
  const ease = n => clip(n) ** 2 * (3 - 2 * clip(n));
  const tile = document.createElement('canvas');
  tile.width = 1040;
  tile.height = 840;
  const brush = tile.getContext('2d');
  brush.setTransform(2, 0, 0, 2, 520, 710);
  let c = brush;

  function shade(g, ...colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const line = (x, y, u, v, ...colors) => shade(c.createLinearGradient(x, y, u, v), ...colors);
  const sphere = (x, y, r, ...colors) => shade(c.createRadialGradient(x, y, 0, x, y, r), ...colors);
  function paint(fill, edge, width = 1.6) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
  }
  function oval(x, y, rx, ry, color, edge, width, tilt = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, tilt, 0, tau);
    paint(color, edge, width);
  }
  function ink(d, color, edge, width) {
    const path = new Path2D(d);
    if (color) { c.fillStyle = color; c.fill(path); }
    if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(path); }
  }
  function halo(x, y, r, color) {
    oval(x, y, r, r, sphere(x, y, r, color, color.slice(0, 7) + '00'));
  }
  function star(x, y, r, color) {
    if (r < .1) return;
    halo(x, y, r * 2, color + '9a');
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    ink('M0-1 Q.05-.09.78 0 Q.05.09 0 1 Q-.05.09-.78 0 Q-.05-.09 0-1', '#fffcef');
    c.restore();
  }

  function ledge(w, h, floor, unit, night, opacity) {
    // Divide at the front lip so the stone reaches the lower edge even on a
    // narrow screen without stretching the coral on either side.
    const width = min(max(w * .81, 1060 * unit), 1480 * unit);
    const x = .5 * (w - width);
    const scale = width / 1536;
    const seam = floor + 50 * scale;
    ctx.save();
    ctx.globalAlpha = opacity * (.94 - night * .56);
    ctx.drawImage(rocks, 0, 0, 1536, 320, x, seam - 320 * scale, width, 320 * scale);
    sunlight.stone(w / 2, floor, scale);
    const drop = h - seam;
    const base = min(drop * 1.5, scale * 184);
    ctx.drawImage(rocks, 0, 320, 1536, 116, x, seam - .6, width, base);
    if (base < drop * 1.5) {
      const shadow = ctx.createLinearGradient(0,seam,0,seam+base*.64);
      shadow.addColorStop(0, '#091b4200');
      shadow.addColorStop(1, '#091b42');
      ctx.fillStyle = shadow;
      ctx.fillRect(0,seam,w,drop);
    }
    ctx.restore();
  }

  function glass(x, y, r, opacity, hue = 0) {
    if (r < .2 || opacity <= 0) return;
    c.save();
    c.globalAlpha *= opacity;
    c.translate(x, y);
    c.scale(r, r);
    c.rotate(.14 * sin(hue));
    const inside = c.createRadialGradient(0, -.1, .15, 0, 0, 1);
    inside.addColorStop(0, '#98fffa07');
    inside.addColorStop(.64, '#c490ff29');
    inside.addColorStop(.85, '#31c6ec40');
    inside.addColorStop(.96, '#f9fff999');
    inside.addColorStop(1, '#ffffffdd');
    const rim = line(-1, -.5, 1, .8, '#7cfff9','#fffbd6','#ffacf7','#a983ff','#6efcfa','#fff6cf');
    oval(0, 0, 1, 1, inside, rim, .034);
    ink('M-.95-.1 C-.89-.78-.27-1.09.33-.86 C-.18-.88-.55-.7-.95-.1', rim);
    ink('M-.45.83 Q.52 1.13.87-.34 Q.95.35.43.76 Q-.06 1.04-.45.83', rim);
    oval(-.49,-.59,.238,.075,'#ffffffed',null,0,-.64);
    oval(-.22,-.77,.064,.041,'#fffde6');
    oval(.49,.62,.124,.034,'#ffffffdb',null,0,-.72);
    star(.71, -.68, .205, '#ffabe9');
    c.restore();
  }
  function pearlBubble(x, y, r, alpha) {
    c = ctx;
    glass(x, y, r, alpha);
    c = brush;
  }

  function bubbles(f) {
    const { t, active, bonus, variant } = f;
    // Each pop has a brief expanding rim, then a handful of tiny droplets.
    const p = clip((t - .12) / .93);
    const q = clip((t - 3.2) / 1.48);
    const size = 124 * (1 - active * ease(p * 5) + active * ease((t - 1) / 1.42));
    const cy = -168;
    glass(0, cy, size * (1 - .86 * bonus * ease(6 * q)) * (1 + .078 * sin(PI * p)), 1, f.phase);
    if (active < .01) return;
    for (const [r, alpha, n] of [[p, active, 9], [q, bonus, 6]]) {
      if (!alpha || !r || r === 1) continue;
      const rad = 120 + 66 * ease(r);
      oval(0, cy, rad, rad, null, 'rgba(218,255,251,' + (.88 * alpha * (1 - r) ** 3) + ')', 4);
      for (let i = 0; i < n; i++) {
        const angle = (i + .25 * variant) * tau / n;
        const x = cos(angle) * rad;
        const y = cy + sin(angle) * rad * .78 - 28 * r;
        const k = sin(PI * r) * alpha;
        if (i % 2 === variant) glass(x, y, (15 + 8 * cos(i)) * k, k);
        else star(x, y, 17 * k, '#a9fff9');
      }
    }
    if (bonus > 0) {
      for (let i = 0; i < 3; i++) {
        const a = i * tau / 3 + t * .98;
        glass(76 * cos(a), cy + 72 * sin(a), 46 * bonus, bonus);
      }
    }
  }

  function clam(f) {
    const { active, approach, show, bonus, rest, variant, phase } = f;
    const open = .095 + .016 * cos(phase) + .8 * approach - .39 * rest;
    // The hinge is tucked behind the base. Project the lid's reach as it
    // pivots upwards, then draw the near scallops in front of the pearl.
    const height = 42 + 143 * sin(open * PI * .5);
    const top = -65 - height;
    c.drawImage(rocks, 32, 464, 704, 526, -131, top, 262, height);
    c.drawImage(rocks, 763, 678, 750, 314, -139, -106, 278, 116);
    const y = -37 - 88 * approach - 52 * bonus + 23 * rest + 3 * sin(phase);
    const r = 20 + 25 * approach + 8 * bonus;
    const color = variant ? '#65fff4' : '#fff399';
    halo(0,y,r * 2.45,color + 'cf');
    if (show > .01) {
      for (let i = 0; i < 7; i++) {
        const a = -2.9 + .44 * i + .08 * cos(phase);
        const len = 78 + 48 * bonus + 16 * cos(i * 1.76);
        c.save();
        c.translate(0, y);
        c.rotate(a);
        c.globalAlpha = show * .46;
        c.beginPath();
        c.moveTo(5, 0);
        c.lineTo(len, -10);
        c.lineTo(len, 10);
        paint(line(0, 0, len, 0, color, color + '00'));
        c.restore();
      }
    }
    oval(0,y,r,r,sphere(-.33*r, y-.4*r, 1.53*r, '#ffffff','#fffbea',
      variant ? '#c0f9ed' : '#ffdbc9','#caafe2','#a0ddff','#ffffff'),'#fffddd',2);
    oval(-.37*r, y-.48*r, .24*r, .125*r, '#ffffff',null,0,-.74);
    star(.57*r, y-.72*r, 7 + 12 * active, color);
    c.save();
    const lip = new Path2D('M-140-75Q-128-61-92-59C-77-61-79-49-52-54Q-29-60-16-49Q0-41 16-49Q30-61 53-54Q75-49 91-60Q126-60 139-75V15H-140Z');
    c.clip(lip);
    c.drawImage(rocks, 763, 678, 750, 314, -139, -106, 278, 116);
    c.restore();
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5 + f.t * .9;
      star(94 * cos(a), y + 82 * sin(a), bonus * (10 + 6 * sin(a)), color);
    }
  }

  function anemone(f) {
    const { phase, show, approach, variant, bonus } = f;
    const side = variant ? -1 : 1;
    for (let j = 0; j < 3; j++) {
      if (j === 2) {
        // A clownfish rises between the rear and front rows of tentacles.
        const fishSize = 105 + 48 * approach;
        const x = side * (16 + 32 * sin(phase) * show);
        c.save();
        c.translate(x, -52 - 75 * approach - 60 * bonus);
        c.rotate(.18 * sin(phase) - side * .16 * bonus);
        c.scale(side * fishSize / 494, fishSize / 494);
        c.drawImage(atlases.scales, 12, 128, 494, 315, -247, -157, 494, 315);
        c.restore();
      }
      for (let i = 0; i < 15; i++) {
        const u = (i - 7) / 7;
        const seed = i * 6.67 + j * 1.65;
        const wave = phase - u * 2.3 + .25 * sin(seed);
        const x = u * (108 - j * 6);
        const base = -34 + j * 14 - 14 * u * u;
        const h = (j === 2 ? 76 - 22 * approach : 122 - j * 18) + 17 * cos(seed);
        const tx = x * 1.22 + (14 + 21 * show) * sin(wave) + 11 * cos(seed * 4);
        const ty = base - h + 12 * sin(seed + phase);
        const tentacle = () => {
          c.beginPath();
          c.moveTo(x,base);
          c.bezierCurveTo(x + 23 * sin(wave + 2), base - h * .57, tx - 17 * sin(wave), ty + 33, tx, ty);
        };
        tentacle();
        paint(null, '#69285b', 21);
        paint(null, line(x,base,tx,ty,'#481d5c','#b73177',j === 2 ? '#ff788c' : '#ff998b','#ffc2a9'),18);
        paint(null, line(x,base,tx,ty,'#ffa69a00','#ffecc89c'),5);
        oval(tx,ty,11,13,sphere(tx-4,ty-5,18,'#fff9cf','#ffac9c','#ba488c'),'#ffb8ad',1);
        if (bonus > 0) halo(tx,ty,21,'#ffd0ac' + Math.floor(136*bonus).toString(16).padStart(2,'0'));
      }
    }
  }

  // Branches are generated once. Their distance from the base determines
  // when the wave of bioluminescence reaches each tip.
  const branches = [];
  function branch(x, y, angle, length, depth, seed, distance) {
    const tx = x + sin(angle) * length, ty = y - cos(angle) * length;
    branches.push({ x, y, tx, ty, depth, distance, seed });
    if (!depth) return;
    for (const sign of [-1, 1]) {
      const next = angle * .68 + sign * (.42 + .2 * sin(seed * 1.93 + sign));
      branch(tx,ty,next,length * (.77 + .13 * cos(seed * 5 + sign)),depth - 1,
        seed * 2.18 + sign, distance + length);
    }
  }
  for (let i = -1; i <= 1; i++) branch(i*14,-6,i*1.09,48,5,i+5,0);
  function fan(x, y, scale, progress, light, second) {
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    for (const b of branches) {
      const d = b.depth;
      const wave = ease((progress * 235 - b.distance) / 43);
      const flash = light * wave;
      c.beginPath();
      c.moveTo(b.x,b.y);
      c.quadraticCurveTo((b.x+b.tx)/2 + sin(b.seed)*4, (b.y+b.ty)/2, b.tx,b.ty);
      paint(null, '#78244f', d * 3.4 + 6);
      paint(null, line(b.x,b.y,b.tx,b.ty, d >= 3 ? '#b83559' : '#fa665c', d ? '#ff806c' : '#ffd697'), d * 3.4 + 4);
      paint(null, '#ffc58a', d * .89 + 1.3);
      if (flash > 0) {
        c.globalAlpha = flash;
        paint(null, line(b.x,b.y,b.tx,b.ty,
          second ? '#087eac' : '#ec6f51', second ? '#66ffe2' : '#ffed95'), 4.6 + d * 2.8);
        if (d < 2) halo(b.tx,b.ty,14,second ? '#67fff3c9' : '#ffcc6fd9');
        c.globalAlpha = 1;
      }
      if (!d) oval(b.tx,b.ty,3,3, flash > .5 ? '#fffff6' : '#ffe6b6');
    }
    c.restore();
  }

  function starfish(f) {
    const { phase, show, bonus, active, variant } = f;
    c.save();
    c.translate(0, -62 - 32 * show - 35 * bonus);
    c.scale(1,.57 + .28 * show + .15 * bonus);
    c.rotate((variant ? -1 : 1) * (.18 + .32 * show + 1.25 * bonus));
    // A tapered arm sweeps around the disc. The tip lags behind the base.
    for (let i = 0; i < 5; i++) {
      c.save();
      c.rotate(i * tau / 5);
      const length = 106 + 27 * show + 5 * sin(phase + i);
      const curl = (1 - show) * .96 + .21 * sin(phase - i) + .41 * bonus;
      for (let j = 20; j >= 0; j--) {
        const u = j/20;
        const angle = curl * u ** 2 * .64;
        const x = sin(angle) * u * length, y = -cos(angle) * u * length;
        const r = 30 * (1 - u) ** .85 + 6;
        oval(x,y,r,r,sphere(x-r*.5,y,r*1.5,'#ffbe69','#ff663f','#a32354'));
        if (j%2 === 0 && j>4) {
          oval(x,y-r*.89,3.3,3.3,'#ffedaf');
          oval(x+r*.66,y-r*.58,2.4,2.4,'#ffbd90');
        }
      }
      star(sin(curl * .64)*length,-cos(curl*.64)*length,13*bonus,'#ffdf81');
      c.restore();
    }
    oval(0,0,46,46,sphere(-9,-10,53,'#ffb963','#ff844b','#f95c4200'));
    for (let i=0;i<16;i++) oval(26*cos(i*tau/16),26*sin(i*tau/16),3.3,3.3,'#ffe495');
    // Closed lids slowly open as the arms unfurl.
    for (const side of [-1,1]) {
      c.save();
      c.translate(side*12, -2);
      if (active > .05) {
        oval(0,0,5,6*active,'#472139');
        oval(1,-2,1.7,1.7*active,'#fffddb');
      } else ink('M-6-1 Q0 4 6-1',null,'#63234a',2.8);
      c.restore();
    }
    c.restore();
  }

  function eye(x,y,r,blink,squid = false) {
    c.save();
    c.translate(x,y);
    oval(0,0,r*1.15,r*1.05,sphere(-.38*r,-.37*r,1.45*r,'#fffaca','#ffd476','#ab5735'),'#703444',1.5);
    c.scale(1,1-.96*clip(blink));
    oval(0,0,r*.91,r*.9,sphere(0,.36*r,1.18*r,'#c9964e','#85462d','#2a1630'));
    oval(-.06*r,0,.76*r,(squid ? .46 : .78)*r,'#10142c');
    oval(-.27*r,-.36*r,r*.24,r*.20,'#fffdf1');
    oval(.3*r,-.06*r,r*.095,r*.095,'#9beaff');
    c.restore();
  }

  function octopus(f) {
    const { phase, show, approach, variant, bonus, rest } = f;
    c.save();
    // Push off from the den, drawing the arms in close on the way out.
    c.translate(141*f.exit, -211*f.exit);
    c.rotate(.53*f.exit);
    c.scale(1-.72*f.exit, 1-.51*f.exit);
    const lift = approach - rest * .23;
    const hue = 10 + (variant ? 124 : -103) * (bonus + .29 * show);
    const tone = (offset, l) => 'hsl(' + (hue + offset) + ', 79%, ' + l + '%)';
    const dark = tone(-30,25), mid = tone(-11,48), lit = tone(6,68);
    const sway = 7 * sin(phase) + 10 * sin(phase * 2) * show;
    const neck = -39 - 82 * lift;
    // Eight muscular arms, each composed of tapered segments. One arm
    // uncurls to wave, carrying two rows of suckers along its inner edge.
    function arm(i) {
      const sign = i%2 ? -1 : 1;
      const depth = Math.floor(i/2);
      const greeting = depth === 1 && sign === (variant ? -1 : 1) ? show : 0;
      const a = phase + 1.8 * i;
      const flex = sin(a) * 12;
      const y = neck + 14;
      const x = sway * sign;
      // Pairs recede from the viewer. Behind the eyes the two longest
      // arms curl out beside the rock, leaving room for the waving arm.
      const reach = [150, 117, 76, 41][depth] + flex;
      const dip = [72, 35, 95, 108][depth];
      const tip = min(-16, y + dip) - 49 * greeting;
      const curl = [36, -31, 24, 14][depth];
      const wrist = reach + 13 * cos(a) * greeting;
      const up = 85 * greeting;
      const nodes = [];
      function arc(p, q, r, s) {
        for (let j = nodes.length ? 1 : 0; j <= 16; j++) {
          const u=j/16, v=1-u;
          const axis = k => v*v*v*p[k] + 3*v*v*u*q[k] + 3*v*u*u*r[k] + u*u*u*s[k];
          nodes.push([axis(0),axis(1)]);
        }
      }
      const mid = [reach*.74, y+(tip-y)*.57];
      const end = [wrist + 15, tip - up*.64];
      arc([x+31-depth*10,y-14], [x+40,y-19], [mid[0] - 14, mid[1]-19],mid);
      arc(mid,[mid[0]+18,mid[1]+29],[wrist+3,tip+curl*.53-up*.45],end);
      arc(end,[wrist+41,tip-curl*.67-up*.95],
        [wrist+14+21*cos(a),tip-curl*1.52-up],
        [wrist+3+12*sin(a),tip-curl-up+7*cos(a)]);
      function point(j, offset) {
        const [px,py] = nodes[j];
        const p = nodes[max(0,j-1)], q = nodes[min(nodes.length-1,j+1)];
        const angle = Math.atan2(q[1]-p[1],q[0]-p[0]);
        const r = 1.6 + 17*(1 - j/(nodes.length-1))**1.3;
        return [sign*(px-offset*r*sin(angle)), py+offset*r*cos(angle), angle*sign, r];
      }
      function strip(left,right,color,edge) {
        c.beginPath();
        for(let j=0;j<nodes.length;j++) {
          const [x,y] = point(j,left);
          c.lineTo(x,y);
        }
        for(let j=nodes.length-1;j>=0;j--) {
          const [x,y] = point(j,right);
          c.lineTo(x,y);
        }
        c.closePath();
        paint(color,edge,1.7);
      }
      strip(-1,1,line(0,y-19,0,tip+11,tone(-11,48),lit,tone(-11,48)),dark);
      strip(.29,.89,tone(19,74));
      strip(-.71,-.46,'#fffddd73');
      for (let j=9; j<42; j+=3) {
        const [x,y,angle,r] = point(j,.67);
        oval(x,y,.26*r,.19*r,'#ffe4ac',dark,.6,angle);
      }
    }
    arm(0); arm(1); arm(2); arm(3);
    c.save();
    c.translate(sway, neck);
    c.rotate(.085*sin(phase)-.14*show);
    ink('M-43 19 C-48-9-61-39-58-75 C-56-147 56-150 62-76 Q65-42 43-4 L48 22 Q0 48-43 19Z',
      sphere(-18,-85,126,'#ffce89',lit,mid,dark),dark,2.3);
    ink('M-47-81 Q-36-125 10-120 Q-33-110-47-81','#fff5cfac');
    for (let j=0;j<23;j++) {
      const x=46*sin(j*2.83), y=-80+29*cos(j*1.7);
      oval(x,y,1.8+1.7*cos(j),2.4,'#ffebac83');
    }
    oval(0, -18, 53, 38,sphere(-7,-39,67,lit,mid,dark));
    const blink = ease(1-abs(f.t-1.04)*5.6);
    for (const side of [-1, 1]) {
      oval(side*36,-32,22,23,sphere(side*38,-48,35,lit,mid,dark));
      eye(side*37,-33,15,blink,true);
    }
    c.restore();
    arm(4); arm(5); arm(6); arm(7);
    c.restore();
    // An uneven outcrop in front of the den conceals the folded arms.
    for (const [x,y,r] of [[-74,-18,55],[61,-21,56],[0,-11,63],[-106,-4,31],[91,-2,34]]) {
      c.save();
      c.translate(x,y);
      c.scale(r/60,r/64);
      const stone = new Path2D('M-56 16L-53-13L-34-35L-8-42L26-38L47-19L59 9L35 24L-17 28Z');
      c.fillStyle = line(-30,-45,24,23,'#83c8c7','#4f669f','#282c69','#192044');
      c.fill(stone);
      c.clip(stone);
      c.drawImage(rocks,854+x,295,236,98,-60,-43,120,70);
      ink('M-57-11L-33-32L0-38L-20-28L-36-28Z','#b9ebe8bb');
      ink('M-39 28L-26-9L-19-13L-11-24L-18 5L6 31Z','#16255358');
      c.restore();
    }
    if (bonus > .04) {
      for (let i=0;i<5;i++) star(110*cos(i+f.t),neck-25+104*sin(i+f.t),bonus*8,'#ffcdb5');
    }
  }

  function shrimp(f) {
    const { phase, show, bonus, variant } = f;
    const hop = show * (.5 - .5*cos(f.t*5.1));
    c.save();
    c.translate((variant ? 1 : -1)*hop*29, -84 - 46*hop - 3*sin(phase));
    c.rotate(.075*sin(phase) + .23*hop);
    // The paired feelers fan out just before a spring from the hind legs.
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(-86,-41);
      c.quadraticCurveTo(-136,-102-32*show,-170,-70+25*side+17*sin(phase+.7*side));
      paint(null, line(-92,-41,-168,-84,'#ffc349','#ff6046','#ff154300'), 2);
    }
    c.drawImage(atlases.residents, 2, 765, 617, 403, -136,-90,272,178);
    for (let i=0; i<6; i++) {
      const shine = show * ease(1 - abs(f.t*6 - 3.5 - i)*.68);
      const x = -43 + 28*i, y = -35 + 3*i;
      star(x,y,shine*13,'#adfffc');
    }
    star(-98,-73,9*bonus,'#fff7d1');
    c.restore();
  }

  function crab(f) {
    const {phase, show, bonus, variant} = f;
    const edge = '#7a2639';
    const shell = line(0,-42,0,30,'#fff5a8','#ffad50','#f05137','#a02346');
    const step = phase * (f.leaving ? 4 : 1.5);
    c.save();
    c.translate(14*show*sin(step), -52 - 19*show + 3*sin(phase));
    for (const side of [-1,1]) {
      c.save();
      c.scale(side, 1);
      // Opposite legs alternate support as the crab steps sideways.
      for (let i=0; i<4; i++) {
        const gait = step + i*2.8 + side*1.57;
        const knee = 106 - i*10 + 5*cos(gait);
        const foot = knee + 43 - i*5 + (f.leaving ? 16 : 4)*cos(gait);
        const y = 45 + 19*show + 4*i - (f.leaving ? 22 : 7)*max(0,sin(gait));
        c.beginPath();
        c.moveTo(42, -21+i*9);
        c.lineTo(knee, -23 + i*10);
        c.quadraticCurveTo(foot, y-37, foot, y);
        c.quadraticCurveTo(foot-12,y-26,knee-4,-6+i*9);
        c.lineTo(40,5+i*8);
        paint(line(knee, -16, foot, y, '#ffc36a','#f75c37','#bb2847','#fff3a6'),edge,2);
        oval(knee-3,-15+i*10,8,7,shell,edge,1.7);
      }
      const wave = show * (side === (variant ? -1 : 1) ? 1 : .33);
      c.translate(53,-4);
      c.rotate(-wave*(.92 + .23*cos(phase*2)) + .06*cos(phase));
      ink('M-8-11 Q45-19 58-32 L64-8 Q21 24-10 12Z',shell,edge,2);
      c.translate(60,-24);
      c.rotate(-.47+.32*wave);
      c.save();
      c.rotate(-.44*wave*(.5+.5*cos(phase*3)));
      ink('M-12-12 Q-40-34-12-61 Q-14-40 14-22L16 0Z',
        line(0,-60,0,-9,'#fff8d0','#ffbf74','#e34936'),edge,2);
      c.restore();
      ink('M-21 9 C-32-18-10-25 9-30 Q25-36 23-57 C51-32 36 23 8 24 Q-13 24-21 9Z',
        sphere(7,-19,47,'#ffde84','#fa663b','#be2546'),edge,2);
      ink('M-11-12Q-2-26 15-24Q-3-19-11-12','#ffefbd');
      star(30,-31,10*bonus,'#ffe08b');
      c.restore();
    }
    ink('M-80-12 Q-72-40-40-34 Q0-45 40-34 Q72-40 80-12 L74-5 79 1 Q63 38 0 37 Q-63 38-79 1 L-74-5Z',
      shell,edge,2.8);
    ink('M-61 12Q0 34 61 12Q0 52-61 12','#ffc984');
    for (let j=0; j<25; j++) {
      oval(66*sin(j*2.4), -8+13*cos(j*5.29), 2.5, 1.8, '#ffe5a6b8');
    }
    for (const side of [-1,1]) {
      const x = side*37, y = -35 - 9*show + 2*sin(step*.4+side);
      oval(x,-25,12,20,shell,edge,2);
      eye(x,y,11,ease(1-abs(f.t-.72)*6));
    }
    c.restore();
  }

  function puffer(surface, f) {
    // The body expands around the stomach. Spines rotate with the surface
    // normals, while the eye, mouth, caudal peduncle and fins keep their size.
    c = surface;
    c.save();
    c.lineJoin = c.lineCap = 'round';
    const { phase, approach, show, variant, bonus, rest } = f;
    const inflate = show * (.88 + .08 * sin(phase)) + .12 * bonus;
    const rx = 105 + 26 * inflate, ry = 69 + 69 * inflate;
    const x = -29 + 12 * inflate, y = 8 * inflate;
    const edge = '#583440';
    // The caudal fin and two stabilizing fins trail the inflation.
    function fin(px, py, angle, length) {
      c.save();
      c.translate(px,py);
      c.rotate(angle);
      c.scale(length/72, length/72);
      ink('M0-10 Q27-10 56-36 Q80-8 63 31 Q32 12 0 12Z',
        line(0,0,70,0,'#8d4c28','#ffad3b','#fedc77','#ffc354'),edge,2.7);
      for (let i=-3;i<=3;i++) {
        c.beginPath();
        c.moveTo(3,2*i);
        c.quadraticCurveTo(34,i*5,60,i*9.2);
        paint(null,'#fff5b0bf',1.7);
      }
      c.restore();
    }
    fin(x+rx-16, y-3, .18*cos(phase), 88-17*inflate);
    fin(x+rx*.6, y-ry*.62, -.69+.11*sin(phase), 48);
    fin(x+rx*.62, y+ry*.54,.78+.16*sin(phase), 45);
    c.save();
    c.translate(x,y);
    for (let j=0;j<32;j++) {
      const a = j*tau/32;
      if (abs(sin(a)) < .26) continue;
      c.save();
      c.translate(rx*cos(a),ry*sin(a));
      c.rotate(Math.atan2(rx*sin(a),ry*cos(a)) + (1-inflate)*.82*(sin(a)>0 ? -1 : 1));
      const tip = 7 + 18*inflate + 3*sin(j*9);
      c.beginPath();
      c.moveTo(-9,-7);
      c.lineTo(tip,0);
      c.lineTo(-9,8);
      paint(line(0,0,tip,0,'#df882d','#ffefae','#fffdd9'),edge,1.65);
      c.restore();
    }
    oval(0,0,rx,ry,sphere(-.39*rx,-.58*ry,rx*1.84,'#ffef8c','#ffb426','#e67b26','#a14435'),edge,2.7);
    c.save();
    c.clip();
    for (let j=0;j<65;j++) {
      const sx=sin(j*2.35)*rx, sy=(-.94 + (j%13)*.1)*ry;
      const r=2.6 + 3*cos(3.8*j)**2;
      oval(sx,sy,r,r,'#6a3733b5','#ffd5629e',1.4);
    }
    c.scale(rx/100, ry/100);
    ink('M-103 4 C-78 0-62 13-42 22 Q-13 35 30 29 Q74 27 101 0 L100 102 H-103Z',
      line(0,8,0,98,'#fff6c1','#fff4d3','#e9b278'));
    ink('M-90-31 Q-48-115 27-89 Q-47-84-90-31','#fff9b490');
    c.restore();
    for (let j=0;j<27;j++) {
      const a = 2.4*j;
      const u = (j%5)*.094+.43;
      const px = rx*u*cos(a), py = ry*u*sin(a);
      if (px < -rx*.25 && py < 0) continue;
      c.save();
      c.translate(px,py);
      c.rotate(a);
      const len=4+inflate*(6+3*sin(j));
      c.beginPath();
      c.moveTo(-4,-3.8);
      c.lineTo(len,0);
      c.lineTo(-4,4.4);
      paint('#fff1a8','#c58346',1.2);
      c.restore();
    }
    const blink = ease(1-abs(f.t-(variant ? 1.76 : .7))*5.1);
    eye(-rx*.59,-ry*.25,20,blink);
    oval(-rx+2,2,8+5*approach,6+7*inflate,'#faab60',edge,2);
    oval(-rx+1,2,5,1.1+6*inflate,'#5b2d30');
    fin(-9,4,.19+.38*cos(phase*1.5),55);
    if (bonus > .015) {
      for(let i=0;i<8;i++) star((rx+8)*cos(i*.78),(ry+8)*sin(i*.78),bonus*(7+5*sin(phase+i)),'#fff189');
    }
    c.restore();
    c.restore();
    c = brush;
  }

  function draw(f, floor, night) {
    c = brush;
    c.clearRect(-260,-355,520,420);
    c.lineJoin = c.lineCap = 'round';
    if (f.id !== 'bubble') {
      oval(0,0,164,24,sphere(0,0,165,'#141047dc','#3925549e','#122f8000'));
      if (f.active) halo(0,-95,202,'#74ffff4b');
    }
    switch (f.id) {
      case 'clam': clam(f); break;
      case 'bubble': bubbles(f); break;
      case 'octopus': octopus(f); break;
      case 'shrimp': shrimp(f); break;
      case 'crab': crab(f); break;
      case 'starfish': starfish(f); break;
      case 'anemone': anemone(f); break;
      case 'coral':
        fan(0,0,1.13, ease((f.t-.12)/2.84),f.active-.4*f.rest, f.variant);
        if (f.bonus > .005) {
          for (let i=0;i<9;i++) {
            const p = (f.t*.44 + i*.283) % 1;
            star(sin(i*4.13)*122,-115-107*p,10*f.bonus*sin(PI*p),'#ffd8ae');
          }
        }
        break;
    }
    ctx.save();
    ctx.globalAlpha = f.opacity * (1 - night * .17 * (1 - f.active));
    ctx.translate(f.x,floor);
    const k = f.size / 300 * (1 + .12*f.show + .06*f.active) * (1 - .36*f.arriving);
    ctx.scale(k,k);
    const drift = f.exit - f.arriving;
    if (f.id === 'crab' || f.id === 'shrimp' || f.id === 'starfish') {
      ctx.translate((f.id === 'shrimp' ? -1 : 1) * 258 * drift, -18*f.exit);
      if (f.id === 'shrimp') ctx.translate(0,-79*f.exit);
    } else if (f.id === 'bubble') {
      ctx.translate(0,-238*drift);
    } else if (f.id !== 'octopus' && drift) {
      // Attached life folds back into the reef instead of floating away.
      ctx.beginPath();
      ctx.rect(-260,-355,520,369);
      ctx.clip();
      ctx.translate(0, 169*abs(drift));
    }
    ctx.drawImage(tile,-260,-355,520,420);
    ctx.restore();
  }

  function luminousFan(x, y, scale, progress, opacity, bonus) {
    brush.clearRect(-260,-355,520,420);
    fan(0,0,1,progress,1,true);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.globalAlpha = opacity;
    if (bonus > .01) ctx.filter = 'hue-rotate(' + bonus * 87 + 'deg)';
    ctx.drawImage(tile,-260,-355,520,420);
    ctx.restore();
  }

  return { ledge, draw, puffer, pearlBubble, luminousFan };
}
