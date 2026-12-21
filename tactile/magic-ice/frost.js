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

function noiseField(rand) {
  const grid = Float32Array.from({length: 65536}, () => rand() - .5);
  return (x, y) => {
    const a = Math.floor(x), b = Math.floor(y);
    const sx = x - a, sy = y - b;
    const l = a & 255, r = (a + 1) & 255, t = (b & 255) << 8, d = ((b + 1) & 255) << 8;
    const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
    return (grid[t + l] * (1-u) + grid[t + r] * u) * (1-v)
      + (grid[d + l] * (1-u) + grid[d + r] * u) * v;
  };
}

function depth(ctx, w, h, rand) {
  const n = noiseField(rand);
  const field = ctx.createImageData(w, h);
  const size = Math.min(w, h);
  let pos = 0;
  for (let j = 0; j < h; j++) {
    const v = j / h - .5;
    for (let i = 0; i < w; i++) {
      const u = i / w - .5;
      let x = (i - w/2) / size, y = (j - h/2) / size;
      const corner = Math.pow(2 * Math.hypot(u, v), 2.6);
      const angle = .67*x + .86*y;
      const broad = n(3*x+5, 3*y+1);
      x += .14*broad + .055*n(7*x, 6*y);
      y += .17*n(3*x, 4*y) + .04*n(10*x, 12*y);
      const clouds = n(5*x, 5*y) + .55*n(11*x, 11*y) + .33*n(21*x, 21*y)
        + .17*n(41*x, 41*y) + .1*n(91*x, 91*y) + .07*n(190*x, 190*y);
      const shaft = Math.pow(Math.max(0, 1 - Math.abs(angle+.45 + .12*broad)*2.8), 2);
      const glint = Math.max(0, n(34*(angle+.07*broad), 1.8*y) + .44*n(92*angle, 2*y) + .28);
      const shimmer = shaft * (.55+glint) + Math.max(0, .53-Math.abs(angle-.46)*2) * glint;
      const grain = (rand()-.5) * 4;
      const edge = Math.max(0, corner-.85) * .6;
      const light = Math.max(0, (.32 + clouds*.42 + broad*.25) * (.44+corner*.65)
        + .5*shimmer + edge * (.7 + clouds));
      const cyan = Math.max(0,Math.min(1, .46 - u - .82*v + broad));
      field.data[pos++] = 2 + light*10 + edge*6 + grain;
      field.data[pos++] = 17 + light*(28+cyan*43) + 12*cyan + grain;
      field.data[pos++] = 49 + light*75 + 11*(1-cyan) + grain;
      field.data[pos++] = 255;
    }
  }
  ctx.putImageData(field,0,0);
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

// A fern-like ice crystal. Branches occupy only the edges of the field.
function fern(c,rand,x,y,angle,length) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(length/170,length/170);
  const curve = (rand()-.5)*.004;
  const bend = t => curve*t*t;
  const width = .6 + rand()*.62;
  const stem = new Path2D();
  stem.moveTo(0,0);
  stem.quadraticCurveTo(0,-85,bend(170),-170);
  const hairs = new Path2D();
  const plumes = new Path2D();
  for(let j=0;j<32;j++){
    const y = 4.9*j + rand()*4, x = bend(y);
    const len = (1-y/170)**.65 * (49+32*rand())*width;
    for(const s of [-1,1]){
      const a = (.3+.58*rand())*s + 2*curve*y;
      const dx = len*Math.sin(a), dy = len*Math.cos(a);
      plumes.moveTo(x-1.8,-y);
      plumes.lineTo(x+dx,-y-dy);
      plumes.lineTo(x+2,-y+1.8);
      for(let k=0;k<9;k++){
        const f = .12+.09*k;
        const sub = (.15+.21*rand())*(1-f);
        hairs.moveTo(x+f*dx,-y-f*dy);
        hairs.lineTo(x+f*dx+sub*(dx+s*dy*.72),-y-f*dy-sub*dy*.52);
      }
    }
  }
  c.lineWidth=.68; c.strokeStyle='#95eaff75';c.stroke(hairs);
  c.fillStyle='#c0f4ff4f';c.fill(plumes);
  c.lineWidth=1.45;c.strokeStyle='#d8ffffc0';c.stroke(stem);
  c.restore();
}

export function makeLake(w,h) {
  const lake = bitmap(w,h);
  const c = lake.getContext('2d',{alpha:false,willReadFrequently:true});
  const rand = randomStream(713);
  depth(c,w,h,rand);
  const s = Math.min(w,h);
  const area = w*h/(s*s);
  c.lineCap='round';
  // Small buried fissures, with a dark lip offset from their bright edge.
  function vein(x,y,angle,length,level) {
    const p=new Path2D();
    p.moveTo(x,y);
    const steps=12+Math.floor(rand()*12);
    for(let j=0;j<steps;j++){
      const a=angle+(rand()-.5)*.82;
      const d=length*(.45+rand())/steps;
      x+=Math.cos(a)*d; y+=Math.sin(a)*d;
      p.lineTo(x,y);
      if(level>0 && rand()<.135)vein(x,y,a+(rand()>.5?1:-1)*(.3+rand()),length*.27,level-1);
    }
    c.save();c.translate(-1.8,3);
    c.strokeStyle='#00123352';c.lineWidth=level+1.5;c.stroke(p);
    c.restore();
    c.strokeStyle=['#80ddfc30','#91efff47','#9aefff5c'][level];
    c.lineWidth=.35+level*.42;c.stroke(p);
    c.strokeStyle='#62eaff13';c.lineWidth=level*3+1;c.stroke(p);
  }
  for(let i=0;i<area*10;i++){
    const x=rand()*w,y=rand()*h;
    const a=Math.atan2(h*.5-y,w*.5-x)+(rand()-.5)*1.5;
    if(Math.min(x,w-x,y,h-y)<s*.27)vein(x,y,a+Math.PI,(rand()*.35+.24)*s,2);
  }
  // Suspended air bubbles and tiny glints at varying depths.
  for(let i=0;i<360*area;i++){
    const x=rand()*w,y=rand()*h;
    const k=rand()**4;
    const radius=(k*2.1+.48)*s/680;
    const alpha=.22+.78*rand();
    c.globalAlpha=alpha;
    if(k>.54)mist(c,x,y,radius*6.5,'#509cfd54');
    c.fillStyle=k>.8?'#c8fbffaa':'#92d8ff86';
    c.beginPath();c.arc(x,y,radius,0,TAU);c.fill();
    if(k>.91) {
      c.fillStyle='#dafaff';
      star(c,x,y,radius*3.5);
    }
    if(i%13===0){
      for(let j=0;j<10;j++){
        const bx=x+(rand()-.5)*s*.085,by=y+(rand()-.5)*s*.065;
        const r=(rand()**3*4+.5)*s/680;
        c.beginPath();c.arc(bx,by,r,0,TAU);
        c.fillStyle='#0b214348';c.fill();
        c.strokeStyle='#91e8ff54';c.lineWidth=.8;c.stroke();
        c.beginPath();c.arc(bx,by,r*.82,3.45,5.1);c.strokeStyle='#d6f7ffb3';c.stroke();
      }
    }
  }
  c.globalCompositeOperation='screen';
  for(let side=0;side<4;side++){
    const length=side%2?h:w;
    for(let i=0;i<length/s*38;i++){
      const t=rand();
      const tip=Math.abs(t-.5)*2;
      const scale=(.055+.235*tip**2)*(.27+rand()*.84);
      const x=[t*w,w+s*.016,t*w,-s*.016][side];
      const y=[-s*.016,t*h,h+s*.016,t*h][side];
      const a=[Math.PI,-Math.PI/2,0,Math.PI/2][side]+(rand()-.5)*1.62;
      c.globalAlpha=.23+rand()*.62;
      fern(c,rand,x,y,a,s*scale);
    }
  }
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  return lake;
}

// Draw each ice prism with a bright edge and two differently lit faces.
// Cache three cuts of the crystal for the left, middle and right of the lake.
export function makeCrystal(tone) {
  const tile=bitmap(512), c=tile.getContext('2d',{willReadFrequently:true});
  c.translate(256,256);
  const [deep,mid,pale]=[
    ['#4a359e','#a079fe','#e4cfff'],
    ['#15559c','#41bbff','#bcfbff'],
    ['#086d92','#1adae1','#baffee']
  ][tone];
  mist(c,0,0,256,mid+'cc',mid+'58');
  c.lineJoin='round';
  function face(points,fill,edge='#c5ffffc0',width=1.35){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=fill;c.fill();
    c.lineWidth=width;c.strokeStyle=edge;c.stroke();
  }
  function prism(x,y,angle,length,halfWidth,split){
    c.save();c.translate(x,y);c.rotate(angle);
    const a=[0,0],b=[-halfWidth,-length*split],d=[halfWidth,b[1]],tip=[0,-length];
    const peak=[halfWidth*.16,-length*(split+.1)];
    const shine=c.createLinearGradient(0,0,0,-length);
    shine.addColorStop(0,deep);shine.addColorStop(.65,mid);shine.addColorStop(1,'#f4ffff');
    face([a,b,peak],pale);
    face([a,d,peak],deep);
    face([b,tip,peak],shine);
    face([d,tip,peak],pale);
    face([a,b,tip,d],'#ebffff1c','#f5ffff',2.15);
    c.restore();
  }
  for(let arm=0;arm<6;arm++){
    c.rotate(Math.PI/3);
    c.save();c.rotate(Math.PI/6);
    prism(0,-25,0,[99,87,78][tone],tone===0?12:7,.64);
    if(tone===0)prism(0,-126,0,21,6,.5);
    c.restore();
    const branches=[
      [[81,73,10],[107,62,7],[140,43,7]],
      [[64,59,8],[91,87,12],[135,60,9],[163,34,6]],
      [[74,80,16],[119,68,13],[150,38,8]]
    ][tone];
    for(const [base,len,w] of branches){
      for(const side of [-1,1]){
        prism(0,-base,side*Math.PI/3,len,w,.6);
        if(len>75)prism(side*len*.47,-base-len*.27,0,31,5,.55);
      }
    }
    prism(0,-10,0,194,11,.7);
    prism(0,-153,0,70,tone===2?22:15,.46);
    prism(0,-7,0,96,21,.61);
    c.fillStyle='#fff';
    star(c,0,-222,arm%2?21:11);
    star(c,0,-101,12);
    for(const [x,y,r] of [[-35,-194,3.2],[35,-194,3.2],[0,-237,2.6],[57,-146,2.4],[-57,-146,2.4]]){
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    }
  }
  // Six cut faces share a single centre and a soft glint.
  for(let i=0;i<6;i++){
    c.rotate(Math.PI/3);
    face([[0,0],[0,-48],[41.57,-24]],[pale,mid,deep,mid,pale,'#ffffff'][i]);
  }
  mist(c,0,0,73,'#ffffff','#dcffff73');
  c.fillStyle='#fff';star(c,0,0,45);
  return tile;
}
