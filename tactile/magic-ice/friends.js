// Shared vector artwork for the title and the ice. Each animal is drawn
// around its centre, with the shoulder, head and ear pivots in local space.
const ink='#173269';
const scarves=[
  ['#eeadff','#a569ef','#7544d0'],
  ['#ff8c79','#ff424e','#c41d5a'],
  ['#80ffe2','#1adab7','#079ba4']
];
const coats=[
  ['#fffcff','#fffcff','#c9cfff'],
  ['#3686d9','#2352a0','#172f6a'],
  ['#ffcf68','#ff9737','#df5a24']
];

function gradient(c,top,bottom,colors){
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function paint(c,p,fill,stroke,width){
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function shape(c,d,fill,stroke=ink,width=4){
  paint(c,new Path2D(d),fill,stroke,width);
}
function oval(c,x,y,rx,ry,fill,stroke=null,width=4,rotation=0){
  const path=new Path2D();
  path.ellipse(x,y,rx,ry,rotation,0,2*Math.PI);
  paint(c,path,fill,stroke,width);
}
export function littleStar(c,x,y,r,a=0){
  c.save();
  c.translate(x,y);c.rotate(a);c.scale(r/24,r/24);
  c.lineJoin='round';
  shape(c,'M-4 -20 Q0 -27 4 -20 L10 -11 L21 -9 Q28 -8 23 -2 L15 7 L16 18 Q17 25 10 22 L0 17 L-10 22 Q-17 25 -16 18 L-15 7 L-23 -2 Q-28 -8 -21 -9 L-10 -11Z',gradient(c,-18,22,['#fffec5','#ffdc36','#ff9927']),'#fff9d9',2.7);
  oval(c,-5,-6,2.2,5,'#fffcec',null,0,.7);
  c.restore();
}
function ears(c,type,t){
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    if(type===0){
      c.translate(24,-43);c.rotate(.22+.12*Math.sin(t*3+side));
      oval(c,0,-29,16,39,gradient(c,-65,0,coats[0]),ink);
      oval(c,0,-29,7.8,27,'#ffacc7');
      oval(c,-3,-44,2.2,7,'#ffd2dd');
    }else if(type===2){
      c.translate(37,-42);c.rotate(.08*Math.sin(t*3+side));
      shape(c,'M-19 -2 Q-16 -24 13 -42 Q26 -50 23 -31 Q24 -8 13 9Z',gradient(c,-33,1,coats[2]));
      shape(c,'M-6 -9 Q-1 -21 14 -30 Q16 -14 9 -1Z','#ac4253',null);
      shape(c,'M-4 -5 L12 -22 L10 0Z','#ffb294',null);
    }
    c.restore();
  }
}
function eyes(c,t,look){
  const blink=(t+1.18)%3.45;
  const open=Math.min(1,Math.abs(blink-1.86)*10);
  for(const side of [-1,1]){
    const x=23*side+look*3;
    oval(c,38*side,9,10,5.6,'#ff94aa');
    if(open<.65){
      shape(c,'M'+(x-7)+' 0q7 -9 14 0',null,ink,4);
    }else{
      oval(c,x,-3,8.3,11.5*open,'#102650');
      oval(c,x-2.2,-7*open,3.35,3.55*open,'white');
      oval(c,x+3,1.5*open,1.4,1.6*open,'#88d8ff');
    }
  }
}
function face(c,type,t,look){
  ears(c,type,t);
  if(type===1){
    shape(c,'M-58 3 Q-56 -33 -26 -46 L-33 -56 Q-19 -59 -10 -52 Q-5 -64 9 -65 L7 -54 Q23 -61 31 -54 L24 -47 Q57 -37 58 4 C59 50 -58 51 -58 3Z',gradient(c,-55,31,coats[1]));
    shape(c,'M0 -24 C-22 -47 -51 -23 -51 5 C-51 42 51 42 51 5 C51 -23 22 -47 0 -24Z',gradient(c,-20,38,['#ffffff','#fffef7','#c4e3ff']),null);
    shape(c,'M-12 7 Q0 28 12 7Z','#ff8a1e','#9c481e',2.2);
    shape(c,'M-13 6 Q0 -8 13 6 Q13 12 0 12 Q-13 11 -13 6Z','#ffd543','#b95521',2.2);
    oval(c,-3,4,3.4,1.3,'#fff4bd');
  }else{
    const head=type===0?'M-57 5 C-58 -26 -38 -51 -3 -50 Q6 -59 15 -54 L11 -48 C46 -45 58 -17 57 6 C56 49 -58 48 -57 5Z':
      'M-59 7 C-56 -43 -30 -53 -9 -52 Q-4 -60 12 -55 L7 -51 Q52 -47 57 -3 L65 0 L58 8 L65 12 C45 45 -44 45 -65 12 L-58 8 L-65 0 L-57 -3Z';
    shape(c,head,gradient(c,-50,32,coats[type]));
    if(type===2){
      shape(c,'M-60 8 Q-35 -6 -10 4 Q0 -7 10 4 Q38 -6 60 8 Q48 35 0 35 Q-48 35 -60 8Z','#fff9e8',null);
      for(const side of [-1,1])oval(c,23*side,-22,6.5,3.4,'#ffe2ad',null,0,side*.2);
    }
    shape(c,'M-8 12 Q0 7 8 12 Q8 23 0 23 Q-8 22 -8 12Z','#fa6680',ink,2.5);
    shape(c,'M-13 9Q-8 16 0 8Q8 16 13 9',null,ink,2.8);
    shape(c,'M-6 5 C-7 0 7 0 6 5 Q0 13 -6 5Z',type===0?'#f8829a':ink,ink,1.8);
  }
  eyes(c,t,look);
}
export function friend(c,type,x,y,r,time,lean=0,wave=0){
  const scarf=scarves[type],coat=coats[type];
  const sway=Math.sin(time*2.9);
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  c.lineJoin='round';c.lineCap='round';
  c.rotate(.055*sway+lean*.18);
  if(type===2){
    c.save();c.translate(26,63);c.rotate(.1*Math.sin(time*3.6));
    shape(c,'M0 0 C30 -40 48 -6 63 -54 Q91 0 49 14 Q17 23 0 0Z',gradient(c,-56,16,coat));
    shape(c,'M42 -26 Q55 -31 63 -49 Q72 -30 70 -15 L61 -21 L58 -15 L51 -24 L45 -19Z','#fff6ce',null);
    c.restore();
  }
  const armColor=gradient(c,-17,82,coat);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(41,38);
    const lift=side===1 ? 1.02 : .49;
    c.rotate(.66-lift*wave+.33*Math.sin(time*5.7+side)*wave);
    shape(c,'M-4 -9 Q17 -18 39 -7 Q53 1 36 9 Q9 22 -4 8Z',armColor);
    c.restore();
  }
  oval(c,0,41,48,43,armColor,ink);
  oval(c,0,48,36,32,gradient(c,29,80,['#ffffff','#fffced','#d6edff']));
  for(const side of [-1,1]){
    const a=side*(.22+.21*sway);
    oval(c,side*27,75+side*sway*2,18,11,type===1?'#ffac29':type===2?'#723548':'#f7f9ff',ink,3.8,a);
    oval(c,side*27-3,71+side*sway*2,6,2.5,'#ffffff88',null,0,a);
  }
  c.save();c.translate(28,35);c.rotate(-.3+.25*Math.cos(time*3.6));
  shape(c,'M-10 1 L11 1 Q9 15 15 30 Q9 35 -7 35Z',scarf[1],ink,3.3);
  shape(c,'M-6 22L10 19 L11 24 L-6 27Z',scarf[0],null);
  c.restore();
  shape(c,'M-50 16 Q-54 17 -49 34 C-24 50 26 50 49 33 Q55 22 49 14Z',gradient(c,18,44,scarf),ink,3.8);
  shape(c,'M-42 29 Q-12 43 22 37',null,scarf[0],3);
  c.translate(0,-13+2*sway);
  c.rotate(-.055*Math.sin(time*2.9+.5)+lean*.06);
  face(c,type,time,lean);
  c.restore();
}

// Title vignette. Keep the smiley launch and the reduced-motion view still.
export function drawWelcome(c,t){
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();c.scale(c.canvas.width/720,c.canvas.height/320);
  c.lineJoin='round';
  for(const [x,y,r] of [[91,150,17],[298,42,15],[603,53,25],[137,70,23],[644,156,14]]){
    littleStar(c,x,y+Math.sin(x+t*2.4)*6,r,.3*Math.sin(x+1.8*t));
  }
  shape(c,'M125 231 L140 270 Q360 335 580 270 L595 231Z',gradient(c,233,299,['#5ce6fa','#158cec','#2666c9']),ink,5);
  shape(c,'M156 248 L167 269 L177 279 L188 250 M438 263L451 288L461 271 M521 263L526 280L542 256','#80f5ff',null);
  oval(c,360,232,236,39,gradient(c,195,270,['#62dbff','#d0ffff','#ffffff']),ink,4);
  for(const [x,y,r] of [[215,229,56],[515,230,61],[360,242,77]])oval(c,x,y,r,13,'#5281e74d');
  friend(c,0,215,155+Math.sin(t*3.1)*3,100,t+.7,-.25,.74);
  friend(c,2,512,154+Math.sin(t*3.1+1)*3,100,t+1.6,.22,.78);
  friend(c,1,360,137-13*Math.max(0,Math.sin(t*2.4)),132,t,0,1);
  for(const [x,y,r] of [[115,226,32],[162,249,17],[576,240,24],[608,230,16]]){
    oval(c,x,y,r,r*.85,gradient(c,y-r*.3,y+r,['#fff','#bbebff','#6aaef8']),'#e1ffff',3);
  }
  c.restore();
}
