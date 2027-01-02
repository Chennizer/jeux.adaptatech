// Gaze stays anchored during the greeting. After the dwell, the visitor
// is free to play in its own part of the reef and swim out of the frame.
function makeFarewells(ctx, front, painter, turtle, bubble, glint) {
  const {sin, cos, PI, min, max, abs} = Math;
  const tau = 2*PI;
  const clamp = x => max(0,min(1,x));
  function ease(x) {
    const v = clamp(x);
    return v*v*(3-2*v);
  }
  // Accelerate through a stroke and carry the momentum past the edge.
  function coast(t, start) {
    const p = clamp((t-start)/(1-start));
    return p < .36 ? p*p/.5904 : (2*p-.36)/1.64;
  }

  const routines = {
    clownfish: ['hoop','pair'], turtle: ['hatchling','twins'],
    puffer: ['squirt','hiccup'], jelly: ['pulse','bloom'],
    tang: ['bank','ribbon'], manta: ['wings','crest'],
    butterfly: ['pair','bank'], emperor: ['corona','hoop'],
    idol: ['ribbon','pair'], mandarin: ['garden','ribbon'],
    whaleshark: ['pilots','bank'], lionfish: ['corona','garden'],
    seahorse: ['garden','brood'], anthias: ['school','hoop'],
    sealion: ['vault','hoop']
  };

  function pick(f) {
    if (f.stationary) return;
    const choices = routines[f.id];
    const name = choices[(f.departures || 0) % choices.length];
    f.departures = (f.departures || 0) + 1;
    return {name, trail:[]};
  }

  function stroke(f) {
    const p = f.progress;
    const beat = sin(PI*ease((p-.12)/.82));
    if (f.id === 'jelly') return 2.5*beat;
    if (f.id === 'turtle' || f.id === 'manta') return 1.05*beat;
    return beat*(1.21 + .42*cos(tau*2*p));
  }

  // The hoop follows the same curve as the swimmer. Its near and far
  // halves are painted on separate layers so fins can pass through it.
  function climb(f, size, w, p) {
    const q = coast(p,f.id === 'turtle' ? .17 : .09);
    const reach = min(1.27*size, abs(w*.5-f.cx)*.92);
    const height = f.cy + size*.87;
    const dx = reach*(1.68-.68*q)*q;
    const dy = height*q*(.2+.8*q);
    const slope = Math.atan2(height*(.2+1.6*q), reach*(1.68-1.36*q));
    return {dx,dy,slope,q};
  }

  function move(f, size, w, h) {
    f.turning = false;
    f.bend = 0;
    if (f.arriving) {
      // Newcomers swim in from beyond the nearest edge, slowing as
      // they get close to the original gaze region.
      const k = f.arriving;
      const vertical = f.id === 'seahorse' || f.id === 'jelly';
      const high = f.id === 'manta' || f.id === 'whaleshark' || f.id === 'lionfish';
      const edge = f.dir > 0 ? -size*.58 : w + size*.58;
      const arc = (high ? -.27 : vertical ? .64 : .29)*size;
      f.x += (edge-f.x)*k;
      f.y += arc*sin(PI*k*.75);
      f.bank -= f.dir * (high ? -.16 : .19)*sin(PI*k);
      f.roll += .18*sin(PI*k);
      return;
    }
    if (!f.leaving) return;
    const {name} = f.routine;
    const p = f.progress, dir = f.dir;
    const edge = dir > 0 ? -size*.78 : w + size*.78;
    const prep = sin(PI*ease(p/.49));
    const power = ease(p/.43);
    // Keep a full silhouette as the animal passes the camera.
    f.size += size * power * (f.id === 'whaleshark' ? .29 : .12);
    if (name === 'squirt' || name === 'hiccup') {
      const q = coast(p,.35);
      const skip = name === 'hiccup' ? .13*sin(PI*ease((p-.2)/.39)) : 0;
      f.x += (edge-f.x)*q + (.07*prep-skip)*size;
      f.y += size*(.13*prep - .38*q + .12*sin(tau*q));
      f.bank += .16*prep + .32*sin(PI*q);
    } else if (name === 'garden') {
      // Slip down behind the leaves on the outer edge of the reef.
      const q = coast(p,.11);
      const x = w*(dir === 1 ? .17 : .83);
      f.x += (x-f.x)*ease(q) + dir*.085*size*sin(tau*q);
      f.y += (h+size*1.15-f.y)*q - .09*size*prep;
      f.bank += dir*(f.id === 'seahorse' ? -.26 : 1.28)*ease(q*2);
      f.roll += .32*sin(PI*q);
    } else if (name === 'pulse' || name === 'bloom' || name === 'brood') {
      // Two jets of water, each followed by a softer recovery.
      const lift = .16*ease((p-.065)/.39) + .84*ease((p-.45)/.55);
      const wave = sin(tau*p)*sin(PI*p);
      f.x += size * (name === 'brood' ? .53 : .31)*wave;
      f.y -= (f.cy + size*(name === 'brood' ? 1.54 : 1.19))*lift;
      f.bank += .25*wave;
    } else if ((name === 'bank' || name === 'corona' || name === 'pilots') && painter.canTurn) {
      // Lead with the snout, bring the other flank into view and only
      // then drive out of the turn. The tail takes a wider arc.
      const turn = ease((p-.18)/.47);
      const out = coast(p,.4);
      const lean = name === 'corona' ? -1 : 1;
      f.turning = true;
      f.yaw += PI*turn;
      f.bend = 1.14*sin(PI*turn);
      f.roll += lean*.29*sin(tau*turn);
      f.x += dir*size*.24*sin(PI*ease(p/.76)) + (edge-f.x)*out;
      f.y += size*lean*(.23*sin(PI*ease(p))-.17*out);
      f.bank += dir*lean*.15*sin(tau*p);
    } else {
      const path = climb(f,size,w,p);
      const q = path.q;
      const family = f.id === 'turtle';
      const scoop = name === 'wings' || name === 'vault' || name === 'ribbon';
      const wave = scoop ? sin(PI*ease(p/.67)) : 0;
      const swing = name === 'vault' ? .44 : .31;
      f.x += dir*(path.dx - .055*size*prep);
      f.y += swing*size*wave - path.dy + (family ? .13*size*sin(PI*ease(p/.68)) : 0);
      const pitch = path.slope * power * (family ? .57 : name === 'wings' ? .65 : .91);
      f.bank += dir*(.33*sin(tau*ease(p/.7))*(scoop ? 1 : .35) - pitch);
      f.yaw -= .22*sin(PI*q);
      f.roll += (name === 'wings' ? .52 : .27)*sin(tau*q);
      if (f.id === 'sealion') f.bend = .88*sin(PI*ease((p-.18)/.54));
    }
  }

  function hoop(f, size, w) {
    const p = f.progress;
    const grow = ease((p-.01)/.39);
    const pop = ease((p-.65)/.32);
    if (!grow || pop === 1) return;
    const path = climb(f,size,w,.53);
    const r = size * (f.id === 'sealion' ? .39 : .58) * grow * (1+.23*pop);
    const x = f.cx + f.dir*(path.dx + size*.08);
    const y = f.cy - path.dy - size*(.045 + .1*p + .12*pop);
    const angle = -f.dir * path.slope;
    const slim = .43 + .095*cos(PI*p);
    for (const c of [ctx,front]) {
      const back = c === ctx;
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      const pearl = c.createLinearGradient(-r*.5,-r,r*.5,r);
      for (const [k,color] of [[0,'#65e4ff'],[.23,'#fff9ce'],[.46,'#ffb1ef'],[.68,'#fffffa'],[1,'#81fcff']]) {
        pearl.addColorStop(k,color);
      }
      c.beginPath();
      c.ellipse(0,0,r*slim,r,0,back ? PI : 0,back ? tau : PI);
      for (const [width,color,alpha] of [[.128,'#9ef6ff',.21],[.053,pearl,.94],[.015,'#ffffff',1]]) {
        c.globalAlpha = f.opacity * alpha * (back ? .67 : 1) * (1-ease(pop*2.7));
        c.lineWidth = max(.1,width*r);
        c.strokeStyle = color;
        c.stroke();
      }
      c.restore();
    }
    // On contact the rim breaks into a scattering of rising beads.
    for (let i=0; i<13; i++) {
      const a = i*tau/13 + p*.45;
      const dx = r*slim*cos(a)*(1+pop);
      const dy = r*sin(a);
      const bx = x + dx*cos(angle) - dy*sin(angle);
      const by = y + dx*sin(angle) + dy*cos(angle) - pop*size*(.17+.1*cos(i*2));
      const alpha = (1-pop)*grow*f.opacity;
      bubble(bx,by,r*(.023+.015*sin(i*7)+.055*pop),alpha);
      if (i%4 === 0) glint(bx,by,r*.064,'#e7fffb',alpha);
    }
  }

  function jet(f, size) {
    for (let i=0; i<8; i++) {
      const start = .36 + i*.042;
      const t = clamp((f.progress-start)/.39);
      if (!t || t===1) continue;
      // Capture the moving mouth once per bubble, then let buoyancy take over.
      const marks = f.routine.trail;
      if (!marks[i]) marks[i] = [(f.x-f.cx)/size + .48, (f.y-f.cy)/size + .06];
      const [x,y] = marks[i];
      const r = size*(.034+.024*(1+sin(i*4.2)))*ease(t*5);
      bubble(f.cx+size*(x + .38*t), f.cy+size*(y-.43*t*t+.095*sin(i*9)),
        r,f.opacity*(1-ease((t-.5)*2)));
    }
  }

  // The smaller swimmers are part of the same gesture, never new gaze
  // targets. Each follows the parent's stroke with a small delay.
  function companions(f, size, w) {
    const {name} = f.routine;
    const p = f.progress;
    const hatchling = f.id === 'turtle';
    const pilots = name === 'pilots';
    const n = name === 'school' ? 3 : name === 'pair' || name === 'hatchling' ? 1 : 2;
    for (let i=n-1;i>=0;i--) {
      const u = ease((p-.08*i)/.46);
      if (!u) continue;
      const bank = f.bank;
      const phase = f.phase*1.9 + i*2.4;
      let x, y, tilt=0;
      if (pilots) {
        const side = cos(f.yaw);
        x = f.x + size * (.19+i*.19)*side;
        y = f.y + size*(.23+.13*i+.025*sin(phase));
      } else if (name === 'brood') {
        x = f.x + size*(i ? -.62 : .6)*sin(PI*u/2);
        y = f.y + size*(.74+.22*i+.14*sin(phase));
        tilt = .16*sin(phase);
      } else {
        const behind = size * (.31 + i*.17 + (hatchling ? .48 : .39)*u);
        const cross = size * (i%2 ? -.29 : .21) * u + size*.08*sin(phase);
        const edge = f.dir > 0 ? -.45*size : w+.45*size;
        x = edge*(1-u) + u*(f.x - f.dir*behind*cos(bank) - cross*sin(bank));
        y = f.y - f.dir*behind*sin(bank) + cross*cos(bank);
        tilt = .13*cos(phase);
      }
      const fade = ease(u*2)*(1-ease((p-.82)/.18))*f.opacity;
      const width = size * (hatchling ? .36 : pilots ? .18 : name === 'pair' ? .54 : .32);
      if (hatchling) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(bank+tilt);
        ctx.scale(width/300,width/300);
        ctx.globalAlpha = fade;
        drawTurtle(ctx,turtle,phase,0);
        ctx.restore();
      } else {
        painter.draw({ id:pilots ? 'tang' : f.id, x, y, phase, bank:bank+tilt,
          dir:f.dir, size:width, yaw:pilots ? f.yaw : .13*cos(phase), roll:.15*sin(phase),
          active:.43, opacity:fade, turning:f.turning });
      }
    }
  }

  function pulse(f, size) {
    const p = f.progress;
    for (let i=0;i<2;i++) {
      const u = (p-.09-i*.32)/.51;
      if (u<=0 || u>=1) continue;
      const x = f.cx + size*(i ? -.14 : .11);
      const y = f.cy + size*(.16 + u*.42) - i*size*.55;
      const r = size*(.42+.5*ease(u));
      const light = sin(u*PI)*f.opacity;
      ctx.save();
      ctx.globalAlpha = .64*light;
      ctx.strokeStyle = i ? '#83fff2' : '#ffccfc';
      ctx.lineWidth = size*(.023-.018*u);
      ctx.beginPath();
      ctx.ellipse(x,y,r,.21*r,.06*cos(i*3),0,tau);
      ctx.stroke();
      ctx.restore();
      for (let k=0;k<5;k++) {
        const a = k*tau/5+u*1.24;
        const bx = x+r*cos(a), by = y+.21*r*sin(a)-size*.41*u*u;
        if (f.routine.name === 'bloom') glint(bx,by,.057*size,'#f8bdff',light);
        else bubble(bx,by,.046*size,light);
      }
    }
  }

  // Record actual fin positions, so each tapered wake remains in the water
  // where it was shed, even at different frame rates or during a turn.
  function ribbons(f, size, w, h, tips) {
    const { trail } = f.routine;
    const p = f.progress;
    const pennant = f.id === 'idol';
    const reach = pennant ? .35 : .115;
    const c = cos(f.bank), s = sin(f.bank);
    const point = (x,y) => [(f.x + c*x - s*y)/w,(f.y + s*x + c*y)/h];
    if (!trail.length || p-trail.at(-1).p >= .007) {
      const along = -f.dir*.41*f.size*cos(f.yaw);
      const ends = tips ? tips.map(([x,y]) => point(x*f.size/300,y*f.size/300))
        : [point(along,-reach*f.size),point(along,reach*f.size)];
      trail.push({p, ends});
    }
    while (trail.length && p-trail[0].p > .29) trail.shift();
    if (trail.length < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i=0;i<(pennant ? 1 : 2);i++) {
      const wash = ctx.createLinearGradient(...trail[0].ends[i].map((n,j)=>n*(j?h:w)),
        ...trail.at(-1).ends[i].map((n,j)=>n*(j?h:w)));
      wash.addColorStop(0,f.color+'00');
      wash.addColorStop(.53,i ? '#94fff6' : f.color);
      wash.addColorStop(1,'#ffffffb8');
      ctx.beginPath();
      for (const mark of trail) {
        const [x,y] = mark.ends[i];
        ctx.lineTo(w*x,h*y+size*.055*sin((p-mark.p)*12));
      }
      ctx.strokeStyle = wash;
      for (const [width,alpha] of [[.037,.13],[.01,.66]]) {
        ctx.globalAlpha = sin(PI*p)*alpha*f.opacity;
        ctx.lineWidth = size*width;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function garden(f,w,h,night) {
    const left = f.lane === 0;
    const x = w*(left ? .145 : .855);
    const height = min(h*.43,w*.58);
    const width = min(w*.29,height*1.37);
    // Leave the fronds standing briefly as the next visitor swims in.
    const grow = f.leaving ? ease(f.progress/.57) : f.arriving;
    const current = f.leaving ? f.progress : 1+.74*(1-f.arriving);
    for (let layer=0;layer<2;layer++) {
      const c = layer ? front : ctx;
      c.save();
      c.translate(x,h);
      c.scale(left ? 1 : -1,1);
      c.globalAlpha = f.opacity*grow;
      for (let j=-7;j<=7;j++) {
        const seed = 8.17*j + layer*3;
        const len = height*(.74+.23*cos(seed)-.14*layer)*(.28+.72*grow);
        const base = width*j*.062;
        // The lower stem is anchored. Wave crests travel up the frond,
        // with a smaller counter-curve at the folded tip.
        const blade = [];
        const thick = width*(.041+.014*sin(seed+2));
        for (let i=0;i<=24;i++) {
          const u = i/24;
          const wave = 4.1*current - 5.7*u + .43*j + .56*sin(seed);
          const x = base*(1+.24*u) + width*u*(.066*sin(wave)+.039*sin(1.8*wave+seed));
          const r = thick*(.73+.38*sin(PI*u)+.14*sin(2*wave))*(1-u**5);
          blade.push({x, y:-len*u, r});
        }
        const hue = (j+layer)%3 === 0;
        const fill = c.createLinearGradient(0,0,0,-len);
        fill.addColorStop(0,'#071633');
        fill.addColorStop(.51, hue ? '#314686' : '#065475');
        fill.addColorStop(.82, hue ? '#685faf' : '#1d9388');
        fill.addColorStop(1,night>.5 ? '#3298aa' : hue ? '#d0aaeb' : '#6de2b4');
        c.beginPath();
        for (const {x,y,r} of blade) c.lineTo(x-r,y);
        for (let i=23;i>=0;i--) {
          const {x,y,r} = blade[i];
          c.lineTo(x+r,y);
        }
        c.fillStyle = fill;
        c.fill();
        c.lineWidth = max(1,width*.004);
        c.strokeStyle = '#04194480';
        c.stroke();
        // A translucent fold and a broken line of light on the leading edge.
        c.beginPath();
        for (const {x,y,r} of blade) c.lineTo(x-r,y);
        for (let i=23;i>=0;i--) {
          const {x,y,r} = blade[i];
          c.lineTo(x+.38*r*sin(.52*i+seed),y);
        }
        c.fillStyle = '#051f5c40';
        c.fill();
        c.beginPath();
        for (let i=6;i<=24;i++) {
          const {x,y,r} = blade[i];
          if (sin(seed+i*.7) < -.61) c.moveTo(x+.72*r,y);
          else c.lineTo(x+.72*r,y);
        }
        c.strokeStyle = '#baffe877';
        c.stroke();
      }
      c.restore();
    }
  }

  function draw(f,w,h,unit,night,tips) {
    const size = f.width*unit;
    const name = f.routine.name;
    if (name === 'garden') return garden(f,w,h,night);
    if (!f.leaving) return;
    switch (name) {
      case 'hoop': case 'vault': return hoop(f,size,w);
      case 'hiccup': case 'squirt': return jet(f,size);
      case 'pulse': case 'bloom': return pulse(f,size);
      case 'hatchling': case 'twins': case 'pair': case 'pilots': case 'school': case 'brood':
        return companions(f,size,w);
      default: return ribbons(f,size,w,h,tips);
    }
  }
  return {pick, stroke, move, draw};
}
