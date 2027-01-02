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

  // A humpback leaves a ring suspended just above its back. The rising
  // ring widens and breaks into beads while the whale dives underneath.
  function bubbleRing(x, y, size, exit, opacity) {
    const radius = size*(.03 + .23*exit);
    const light = opacity*ease(exit/.16);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.08);
    ctx.globalAlpha = .76*light*(1-ease((exit-.47)/.43));
    ctx.strokeStyle = '#b3fbff';
    for (const r of [radius, .94*radius]) {
      ctx.lineWidth = max(.8, .012*r);
      ctx.beginPath();
      ctx.ellipse(0,0,r,.26*r,0,0,tau);
      ctx.stroke();
    }
    ctx.restore();
    for (let i=0;i<17;i++) {
      const a = tau*i/17 + exit*.48;
      const release = ease((exit-.37-.07*sin(i*2))/.64);
      const r = radius*(1+.12*release*cos(i*5));
      shore.pearlBubble(x + r*cos(a),y + .26*r*sin(a) - .08*r*cos(a) - release*r*(.36+.25*sin(i)),
        size*(.006+.003*cos(i*7))*(1+.55*release),light*.88);
    }
  }

  function mammal(f, p, w, h, unit, still, exit, launch) {
    const whale = f.id === 'whale';
    const turn = whale || still ? 0 : ease((p - .205) / .59);
    const spin = tau * turn;
    const loop = min(.147*h, .175*w);
    const size = min((whale ? 1.34 : .68)*h, (whale ? .92 : .68)*w)
      * (.68 + .32*sin(PI*p) + f.show*.055);
    const travel = whale ? .5 - p : .5 - .5*(ease(p/.32) + ease((p-.68)/.32));
    let x = w*(.5 + travel*1.04) - loop*sin(spin);
    let y = whale ? h*(.49 - .10*sin(PI*p) + .025*sin(4*PI*p)) :
      .46*h + loop*cos(spin) - .12*h*(1-sin(PI*p));
    const phase = p*tau*(whale ? 2.6 : 5.3) + exit*(whale ? 2.65 : 4.8);
    let bank = spin + .09*cos(phase-.8) + (whale ? .085 : .13*sin(p*tau));
    let bend = -1.17*sin(turn*PI)**.66;
    if (exit && whale) {
      // The head pitches down first, leaving the flukes above the spine.
      bubbleRing(x-.18*size, y-.13*size-exit*h*.29, size, exit, f.opacity);
      x -= size*.43*exit;
      y += (1.06*h+.57*size-y)*exit*(.13+.87*exit);
      bank -= 1.43*ease(exit/.83);
      bend = .87*sin(PI*exit);
    } else if (exit) {
      // Integrate a curved vault from the dolphin's heading at the instant
      // of departure, including if the player catches it mid-somersault.
      const heading = still ? 0 : tau*ease((launch-.205)/.59);
      const arc = (cos(heading)<0 ? -1 : 1)*1.14;
      const mid = heading + arc*.5;
      const span = min((.74*w+.52*size)/Math.abs(cos(mid)),(.73*h+.52*size)/Math.abs(sin(mid)));
      const distance = span*sin(arc*.5*exit)/sin(arc*.5);
      const angle = heading + arc*.5*exit;
      x -= distance*cos(angle);
      y -= distance*sin(angle);
      bank += (heading + arc*exit - bank)*ease(exit/.42);
      bend += (-.72*arc - bend)*ease(exit/.45);
    }
    glow(x,y,.64*size,'#82efff',f.opacity*(.16+.39*f.active));
    painter.draw({ id:f.id, x, y, size, dir:-1, phase, bank, active:f.active,
      yaw:.18*cos(p*tau) + f.show*.09, roll:.14*sin(phase+.46), bend, opacity:f.opacity });
    // The wake follows the loop instead of revolving with the animal.
    if (!whale) {
      for (let i=1; i<=7; i++) {
        const q = turn - i * .031;
        if (q < 0) continue;
        const r = loop * (1.18 + .07*cos(14*i));
        const light = f.opacity * sin(PI*turn) * (1-i/8) * (1-ease(exit/.43));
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
      // Two hatchlings bank away on opposite sides of the parent.
      const lead = i ? ease((exit - .07*(1+i))/.93) : exit;
      const phase = p*tau*(i ? 4 : 2.1) + i*1.02 + lead*(i ? 4.9 : 3.5);
      const size = large * (i === 0 ? 1 : i === -1 ? .44 : .50) * (1 + f.show*.09);
      const px = x + large*(i ? .765 - i*.074 + .044*cos(phase) : 0);
      const py = y + lift*i + sin(phase - 1)*large*.067;
      const targetY = i<0 ? -.65*size : h+.65*size;
      const swimX = i ? px - large*.6*lead : px - (px + size*.56)*lead;
      const swimY = i ? py + (targetY-py)*lead*lead : py - lift*.5*sin(PI*lead);
      const bank = i ? -i*1.28*ease(lead/.75) : .25*sin(tau*lead);
      glow(swimX,swimY,size*.68,'#c1ffe5',f.show*.33*f.opacity);
      brush.clearRect(-200,-200,400,400);
      drawTurtle(brush, turtle, phase, f.active, f.t, f.bonus, f.variant);
      ctx.save();
      ctx.globalAlpha = f.opacity;
      ctx.translate(swimX,swimY);
      ctx.rotate(.1*cos(phase) + .04 + bank);
      ctx.scale(size/300,size/300);
      ctx.drawImage(tile,-200,-200,400,400);
      ctx.restore();
    }
    return [x + large*.25, y, large*1.56, lift*2.72];
  }

  function spiral(f, p, w, h, exit, launch) {
    const r = min(w*.369, h*.344);
    const cx = w*.5, cy = h*.48;
    const wind = ease(p*3.05) * ease((1-p)*3.05);
    glow(cx,cy,1.5*r,'#0561b8',.49*f.opacity*(1-exit));
    glow(cx,cy,.65*r,'#73ffd7',(.31+f.show*.46)*f.opacity*(1-exit));
    for (let i=0; i<30; i++) {
      const u = i / 30;
      const a = u * tau * 1.79 + p*tau*1.06;
      const d = r * (.19 + u*.9 + f.bonus*.08);
      let x = cx + cos(a)*d + (1-wind) * w * (p<.5 ? 1 : -1) * (.5 + .64*u);
      let y = cy + sin(a)*d;
      const size = r*(.113+.094*u);
      let heading = a+1.46;
      if (exit) {
        // Send each fish along the nearest outgoing current. Outer fish
        // break formation first, followed by the inner turns of the coil.
        const side = cos(u*tau*1.79 + launch*tau*1.06 + 1.46)<0 ? -1 : 1;
        const q = ease((exit-.17*(1-u))/.86);
        const line = cy + side*r*(.44+.19*cos(i*1.82)+.25*sin(q*5+u));
        x += (cx + side*w*(.58+.2*u)-x)*q;
        y += (line-y)*ease(q/.79);
        heading += Math.atan2(-side*sin(heading),side*cos(heading))*ease(q/.35);
      }
      const color = i%4 === 0 ? '#ffd891' : '#75fff5';
      glow(x,y,size*1.15,color, f.opacity * (.47 + .31*f.active));
      ctx.save();
      ctx.globalAlpha = f.opacity;
      ctx.translate(x,y);
      ctx.rotate(heading);
      ctx.scale(size,size);
      const tail = .64+.08*cos(i+p*tau*8+7*exit);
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
    glint(cx,cy,r*(.048+.071*f.show),'#ccffff',f.opacity*(1-exit));
    return [cx, cy, r*2.11, r*2.11];
  }

  function luminous(f, p, w, h, unit, night, exit) {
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
        const front = 1.4*exit - .22 - u;
        const flash = ease(1-Math.abs(front)/.22);
        const after = ease(front/.28);
        const a = min(1, ease(1.8*bloom-u)*pulse*.78*(1-exit) + .87*flash)*f.opacity;
        const py = y - h*(.15+.09*cos(i)) * after;
        glow(x,py,radius*(5+3*f.active+5*flash),color,a*.58);
        glint(x,py,radius*(1.1+pulse+1.2*flash),color,a);
      }
    }
    const width = min(w*.38, h*.62);
    glow(w/2, floor-.23*width, width,'#26efe8',bloom*f.opacity*.52);
    shore.luminousFan(w*.5,floor,width/300,(ease(p*2.5)+f.show*.36)*(1-exit), f.opacity, f.bonus);
    for (let i=0; i<17; i++) {
      const u = (p * 1.55 + i * .319) % 1;
      const x = w*.5 + width * (.52*sin(i*14.4) + .12*sin(u*5+i));
      const y = floor - width * (.42 + .68*u);
      glint(x,y,unit*(5 + 6*f.show),'#84fff0',sin(PI*u)*f.opacity*bloom);
    }
    return [w*.5, floor-width*.37, width*1.2, width];
  }

  // Capture the route before the departure adds its own movement.
  let launch = 0;
  return (f,p,w,h,unit,night,still,exit=0) => {
    if (!exit) launch = p;
    switch (f.id) {
      case 'whale':
      case 'dolphin': return mammal(f, p, w, h, unit, still, exit, launch);
      case 'family': return family(f, p, w, h, exit);
      case 'spiral': return spiral(f, p, w, h, exit, launch);
      case 'bloom': return luminous(f, p, w, h, unit, night, exit);
    }
  };
}
