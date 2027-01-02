// All artwork is drawn locally. Cache one opaque texture until the viewport changes.
const TAU = Math.PI * 2;

export function bitmap(w, h = w) {
  const el = document.createElement('canvas');
  el.width = Math.round(w);
  el.height = Math.round(h);
  return el;
}

function randomStream(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

export function mist(ctx, x, y, radius, color, middle = null) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  if (middle) gradient.addColorStop(.34, middle);
  gradient.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function star(c,x,y,r) {
  c.beginPath();
  c.moveTo(x, y-r);
  c.quadraticCurveTo(x+.04*r,y-.035*r,x+.72*r,y);
  c.quadraticCurveTo(x+.04*r,y+.035*r,x,y+r);
  c.quadraticCurveTo(x-.04*r,y+.035*r,x-.72*r,y);
  c.quadraticCurveTo(x-.04*r,y-.035*r,x,y-r);
  c.fill();
}

function shade(c,y0,y1,colors){
  const g=c.createLinearGradient(0,y0,0,y1);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function ellipse(c,x,y,rx,ry,fill){
  c.fillStyle=fill;
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,TAU);
  c.fill();
}

function pine(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle='#9161a0'; c.fillRect(-5,-28,10,27);
  for(let i=0;i<3;i++){
    c.save();
    c.translate(0,-16-25*i);
    c.scale(1-i*.2,1-i*.09);
    c.fillStyle=shade(c,-28,11,['#386795','#077f97','#214e82']);
    c.fill(new Path2D('M0 -46 Q-22 -21 -41 -7 Q-55 9 -32 9 Q-10 19 0 10 Q26 16 39 8 Q51 2 41 -9 Q15 -29 0 -46'));
    c.fillStyle=shade(c,-29,6,['#ffffff','#c2f6ff','#8ebeff']);
    c.fill(new Path2D('M-6 -46 Q1 -55 8 -44 Q14 -32 37 -16 Q51 -3 35 0 Q25 4 15 -1 Q0 11 -15 0 Q-30 8 -41 -2 Q-48 -9 -30 -20 Q-16 -30 -6 -46'));
    c.fillStyle='#f4feff';
    c.fill(new Path2D('M-6 -46 Q1 -55 8 -44 Q14 -32 27 -24 Q35 -18 24 -15 Q12 -14 8 -16 Q-9 -7 -24 -13 Q-38 -14 -25 -24 Q-16 -30 -6 -46'));
    c.restore();
  }
  ellipse(c,0,0,15,4,'#d1f2ff');
  c.restore();
}

function shore(c,w,h,s,rand){
  // Curved banks at the periphery keep the middle of the rink clear.
  const snow=shade(c,-s*.08,s*.125,['#dbf6ff','#ffffff','#9eccfc']);
  for(let i=0;i<2;i++){
    c.save();
    if(i){c.translate(w,h);c.rotate(Math.PI)}
    const base=new Path2D();
    base.moveTo(-5,-1);
    for(let j=0;j<=32;j++){
      const u=j/32, edge=Math.pow(Math.abs(2*u-1),4);
      base.lineTo(w*u,s*(.012+edge*.071+.012*Math.sin(12*u+i)));
    }
    base.lineTo(w,-1);
    for(const [offset,color] of [[.024,'#275fd280'],[.013,'#78d5fa'],[0,snow]]){
      c.save();c.translate(0,s*offset);
      c.fillStyle=color;c.fill(base);c.restore();
    }
    for(let j=0;j<22;j++){
      const x=rand()*w, y=s*(.003+.065*Math.abs(2*x/w-1)**4);
      ellipse(c,x,y-s*.018,s*(.035+rand()*.06),s*.024,'#f9ffff');
    }
    c.restore();
  }
  for(const side of [-1,1]){
    c.save();
    if(side===1){c.translate(w,0);c.scale(-1,1)}
    ellipse(c,.04*s,.071*s,.117*s,.029*s,'#2c7cd455');
    ellipse(c,.02*s,.049*s,.121*s,.047*s,snow);
    pine(c,.101*s,.069*s,.00062*s);
    pine(c,.039*s,.103*s,.00114*s);
    ellipse(c,0,.104*s,.092*s,.021*s,shade(c,.09*s,.13*s,['white','#d6faff','#7eaaff']));
    c.translate(0,h);
    for(const [x,y,r] of [[.017,.037,.073],[.088,.005,.062],[.147,0,.035]]){
      ellipse(c,x*s,-y*s,r*s,r*.87*s,shade(c,-s*(y+r),-y*s,['#fff','#bfeaff','#9cbeff']));
      ellipse(c,s*(x+.006),-s*(y+r*.44),s*r*.83,s*r*.48,'#f0fcff');
    }
    for(const [x,y] of [[.044,.072],[.072,.063],[.060,.040]]){
      ellipse(c,s*x,-s*y,s*.017,s*.016,shade(c,-s*(y+.016),-s*(y-.016),['#ffd2bb','#ff5062','#b92d70']));
      ellipse(c,s*(x+.004),-s*(y+.008),s*.005,s*.0035,'#fff4e4');
    }
    c.restore();
  }
}

export function makeLake(w,h) {
  const lake=bitmap(w,h),c=lake.getContext('2d',{alpha:false});
  const rand=randomStream(713), s=Math.min(w,h);
  c.fillStyle=shade(c,0,h,['#319ada','#37bcf0','#1789e0','#2464ce','#484bbe']);
  c.fillRect(0,0,w,h);
  mist(c,w*.79,h*.29,s*.7,'#50fff197');
  mist(c,w*.12,h*.66,s*.66,'#7761ff94');
  // Diffuse bands of reflected light, with a few flecks trapped in the ice.
  c.save(); c.transform(1,0,-.81,1,0,0);
  for(let i=0;i<22;i++){
    c.fillStyle=i%3?'#adffff0e':'#f7ffff19';
    c.fillRect(rand()*(w+h),0,s*(.009+rand()**3*.19),h);
  }
  c.restore();
  for(let i=0;i<40*w*h/(s*s);i++){
    const x=rand()*w,y=rand()*h,r=(.012+.086*rand())*s;
    ellipse(c,x,y,r,s*(.0006+.002*rand()),'#e0ffff47');
    if(i%3===0)ellipse(c,x+.8*r,y-s*.009,r*.37,s*.0013,'#e0ffff76');
  }
  for(let i=0;i<36*w*h/(s*s);i++){
    const x=w*rand(),y=rand()*h,r=s*(.0015+rand()**3*.0076);
    if(i%5===0){
      mist(c,x,y,4*r,'#ffffff7a');
      c.fillStyle='#ffffffcc';star(c,x,y,2.3*r);
    }else ellipse(c,x,y,r,r,'#edfcff72');
  }
  shore(c,w,h,s,rand);
  return lake;
}
