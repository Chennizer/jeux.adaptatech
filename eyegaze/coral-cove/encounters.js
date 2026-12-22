// A visit temporarily takes the place of all three ordinary targets. Each
// scene returns one gaze region, even when a whole family or shoal appears.
function makeEncounters(ctx, painter, turtle, shore, glow, glint) {
  const { sin, cos, min, max, PI } = Math;
  const tau = 2 * PI;
  function ease(t) {
    const x = min(1, max(0, t));
    return x * x * (3 - 2*x);
  }
  const tile = document.createElement('canvas');
  tile.width = tile.height = 800;
  const brush = tile.getContext('2d');
  brush.setTransform(2, 0, 0, 2, 400, 400);

  function mammal(f, p, w, h, unit, still, exit) {
    const whale = f.id === 'whale';
    const turn = whale || still ? 0 : ease((p - .205) / .59);
    const spin = tau * turn;
    const depth = sin(PI * p);
    const loop = min(.147 * h, .175 * w);
    const size = min((whale ? 1.34 : .68) * h, (whale ? .92 : .68) * w)
      * (.68 + .32 * depth + f.show * .055) * (1 - exit*.47);
    const travel = whale ? .5 - p : .5 - .5 * (ease(p / .32) + ease((p - .68) / .32));
    // Carry the dolphin along the tangent of the loop on departure, even
    // if a dwell finishes when it is upside down.
    const x = w * (.5 + travel * 1.04 - exit*.22*cos(spin)) - loop * sin(spin);
    const y = (whale ? h * (.49 - .10 * depth + .025 * sin(4 * PI * p)) :
      .46 * h + loop * cos(spin) - .12 * h * (1 - depth)) - h*exit*(whale ? .12 : .16*sin(spin));
    const phase = p * tau * (whale ? 2.6 : 5.3);
    const bank = spin + .09 * cos(phase - .8) + (whale ? .085 : .13 * sin(p*tau));
    glow(x, y, .64*size, '#82efff', f.opacity * (.16 + .39 * f.active));
    painter.draw({ id:f.id, x, y, size, dir:-1, phase, bank, active:f.active,
      yaw:.18 * cos(p*tau) + f.show*.09, roll:.14*sin(phase+.46),
      bend:-1.17*sin(turn*PI) ** .66, opacity:f.opacity });
    // The wake follows the loop instead of revolving with the animal.
    if (!whale) {
      for (let i=1; i<=7; i++) {
        const q = turn - i * .031;
        if (q < 0) continue;
        const r = loop * (1.18 + .07*cos(14*i));
        const light = f.opacity * sin(PI*turn) * (1-i/8);
        glint(.5*w - r*sin(q*tau), .46*h + r*cos(q*tau),
          (7 + i%3 * 2)*unit, '#e7ffff', light);
      }
    }
    if (f.active > .02) {
      for (let i = 0; i < 5; i++) {
        const u = ((p * 3 + i * .2) % 1);
        const px = x - (.27 + .052 * sin(i)) * size * cos(bank);
        const py = y - .27 * size * sin(bank);
        shore.pearlBubble(px + size * .07 * u, py - size * (.08 + u*.24),
          (7 + i % 3 * 4) * unit, sin(PI * u) * f.active * f.opacity);
      }
    }
    return whale ? [x, y, size, size * .34] : [x, y, size * .95, max(loop * 2.1, size*.53)];
  }

  function family(f, p, w, h, exit) {
    const large = min(.43 * w, .71 * h);
    const x = w * (.79 - p * .88), y = h * .45;
    const lift = min(.193*h, .26*w);
    for (const i of [-1, 1, 0]) {
      const phase = p * tau * (i ? 4 : 2.1) + i * 1.02;
      // The younger turtles follow a little later. Their flipper cadence
      // stays the same as they coast away into the blue.
      const glide = i ? ease((exit - .12) / .88) : exit;
      const px = x + large * (i ? .765 - i * .074 + .044 * cos(phase) : 0) - w * .22*glide;
      const py = y + lift * i + sin(phase - 1)*large*.067 - h * .09*glide;
      const size = large * (i === 0 ? 1 : i === -1 ? .44 : .50) * (1 + f.show * .09 - glide*.31);
      glow(px,py,size*.68,'#c1ffe5',f.show*.33*f.opacity);
      brush.clearRect(-200,-200,400,400);
      drawTurtle(brush, turtle, phase, f.active, f.t, f.bonus, f.variant);
      ctx.save();
      ctx.globalAlpha = f.opacity;
      ctx.translate(px,py);
      ctx.rotate(.1*cos(phase) + .04);
      ctx.scale(size/300,size/300);
      ctx.drawImage(tile,-200,-200,400,400);
      ctx.restore();
    }
    return [x + large*.25, y, large*1.56, lift*2.72];
  }

  function spiral(f, p, w, h, exit) {
    const r = min(w*.369, h*.344);
    const cx = w*(.5 - .17*exit), cy = h*(.48 - .11*exit);
    const wind = ease(p*3.05) * ease((1-p)*3.05);
    glow(cx,cy,1.5*r,'#0561b8',.49*f.opacity);
    glow(cx,cy,.65*r,'#73ffd7',(.31+f.show*.46)*f.opacity);
    for (let i=0; i<30; i++) {
      const u = i / 30;
      const a = u * tau * 1.79 + p*tau*1.06;
      const d = r * (.19 + u*.9 + f.bonus*.08) * (1 - .32*exit);
      const x = cx + cos(a)*d + (1-wind) * w * (p<.5 ? 1 : -1) * (.5 + .64*u);
      const y = cy + sin(a)*d;
      const size = r*(.113+.094*u) * (1 - .32*exit);
      const color = i%4 === 0 ? '#ffd891' : '#75fff5';
      glow(x,y,size*1.15,color, f.opacity * (.47 + .31*f.active));
      ctx.save();
      ctx.globalAlpha = f.opacity;
      ctx.translate(x,y);
      ctx.rotate(a+1.46);
      ctx.scale(size,size);
      const tail = .64+.08*cos(i+p*tau*8);
      const wash = ctx.createLinearGradient(-.3,.25,.27,-.19);
      wash.addColorStop(0, '#0cada9');
      wash.addColorStop(.51,color);
      wash.addColorStop(1, '#ffffeb');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.moveTo(.52,0);
      ctx.quadraticCurveTo(.19,-.35,-.34,-.037);
      ctx.lineTo(-tail,-.221);
      ctx.lineTo(-.54,0);
      ctx.lineTo(-tail,.221);
      ctx.lineTo(-.34,.037);
      ctx.quadraticCurveTo(.18,.31,.52,0);
      ctx.fill();
      ctx.fillStyle = '#15698d';
      ctx.beginPath();
      ctx.arc(.31,-.026,.033,0,tau);
      ctx.fill();
      ctx.restore();
    }
    glint(cx,cy,r*(.048+.071*f.show),'#ccffff',f.opacity);
    return [cx, cy, r*2.11, r*2.11];
  }

  function luminous(f, p, w, h, unit, night) {
    const bloom = ease(p * 3) * ease((1-p)*5);
    const floor = .84*h;
    shore.ledge(w,h,floor,unit,night,f.opacity);
    const radius = min(w*.003, h*.005);
    // Points of light grow outwards from the centre of the reef.
    for (const side of [-1,1]) {
      for (let i = 0; i<47; i++) {
        const u = (i+.5)/47;
        const x = w * (.50 + side * (u*.51 + .028*sin(i*37)));
        const y = h * (.854 - .321 * u**3 + .074 * sin(i*17) + .059*cos(i*5.65));
        const pulse = .59 + .4 * cos(13*p - u*7 + i*.12);
        const color = i % 3 ? '#61ffdf' : '#ffa8ed';
        const a = ease(1.8*bloom-u) * pulse * .78 * f.opacity;
        glow(x,y, radius*(5+3*f.active), color, a*.58);
        glint(x,y, radius*(1.1 + pulse),color,a);
      }
    }
    const width = min(w*.38, h*.62);
    glow(w/2, floor-.23*width, width,'#26efe8',bloom*f.opacity*.52);
    shore.luminousFan(w*.5,floor,width/300,ease(p*2.5)+f.show*.36, f.opacity, f.bonus);
    for (let i=0; i<17; i++) {
      const u = (p * 1.55 + i * .319) % 1;
      const x = w*.5 + width * (.52*sin(i*14.4) + .12*sin(u*5+i));
      const y = floor - width * (.42 + .68*u);
      glint(x,y,unit*(5 + 6*f.show),'#84fff0',sin(PI*u)*f.opacity*bloom);
    }
    return [w*.5, floor-width*.37, width*1.2, width];
  }

  return (f,p,w,h,unit,night,still,exit) => {
    switch (f.id) {
      case 'whale':
      case 'dolphin': return mammal(f, p, w, h, unit, still, exit);
      case 'family': return family(f, p, w, h, exit);
      case 'spiral': return spiral(f, p, w, h, exit);
      case 'bloom': return luminous(f, p, w, h, unit, night);
    }
  };
}
