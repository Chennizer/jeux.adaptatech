// Shared vector artwork for the welcome screen and the ice. Each animal is drawn
// around its centre, with the shoulder, head and ear pivots in local space.
const ink='#173269';
export const animals=[
  ['owl','reindeer','bear'],
  ['rabbit','penguin','fox']
];
const scarves={
  rabbit:['#eeadff','#a569ef','#7544d0'],
  penguin:['#ff8c79','#ff424e','#c41d5a'],
  fox:['#80ffe2','#1adab7','#079ba4'],
  owl:['#ffafd6','#ff63a2','#cd3676'],
  reindeer:['#65dcff','#3886ff','#314fcd'],
  bear:['#fff7a1','#ffbf38','#f08624']
};
const coats={
  rabbit:['#fffcff','#fffcff','#c9cfff'],
  penguin:['#3686d9','#2352a0','#172f6a'],
  fox:['#ffffff','#f5feff','#acd9ff'],
  owl:['#e1f1ff','#aec3e8','#7693ca'],
  reindeer:['#ffcf8b','#ca774e','#994531'],
  bear:['#ffffff','#fffefe','#d9e5ff']
};
const feet={penguin:'#ffac29',owl:'#ffb232',reindeer:'#74412e',fox:'#e6f4ff'};

export function gradient(c,top,bottom,colors){
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function paint(c,p,fill,stroke,width){
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
export function shape(c,d,fill,stroke=ink,width=4){
  paint(c,new Path2D(d),fill,stroke,width);
}
export function oval(c,x,y,rx,ry,fill,stroke=null,width=4,rotation=0){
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
export function ears(c,type,t){
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    if(type==='rabbit'){
      c.translate(24,-43);c.rotate(.22+.12*Math.sin(t*3+side));
      oval(c,0,-29,16,39,gradient(c,-65,0,coats.rabbit),ink);
      oval(c,0,-29,7.8,27,'#ffacc7');
      oval(c,-3,-44,2.2,7,'#ffd2dd');
    }else if(type==='fox'){
      c.translate(37,-42);c.rotate(.08*Math.sin(t*3+side));
      shape(c,'M-19 -2 Q-16 -24 13 -42 Q26 -50 23 -31 Q24 -8 13 9Z',gradient(c,-33,1,coats.fox));
      shape(c,'M-6 -9 Q-1 -21 14 -30 Q16 -14 9 -1Z','#8076bb',null);
      shape(c,'M-4 -5 L12 -22 L10 0Z','#ffb6cf',null);
    }else if(type==='bear'){
      oval(c,41,-43,18,18,'#f7fbff',ink);
      oval(c,41,-43,10,10,'#ffa6b2');
    }else if(type==='reindeer'){
      // Rounded antlers branch independently from the long ears.
      const antler='M22 -40 Q45 -57 43 -91 M37 -64 Q61 -66 61 -82 M41 -75 Q27 -79 27 -90';
      shape(c,antler,null,ink,14);
      shape(c,antler,null,'#714030',8);
      c.translate(38,-31);c.rotate(.1*Math.sin(t*3+side));
      shape(c,'M-4 -3 Q9 -28 36 -19 Q35 6 5 10Z',gradient(c,-26,8,coats.reindeer));
      shape(c,'M5 -1 Q14 -15 27 -14 Q25 -2 7 3Z','#ffb4a0',null);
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
  if(type==='penguin'){
    shape(c,'M-58 3 Q-56 -33 -26 -46 L-33 -56 Q-19 -59 -10 -52 Q-5 -64 9 -65 L7 -54 Q23 -61 31 -54 L24 -47 Q57 -37 58 4 C59 50 -58 51 -58 3Z',gradient(c,-55,31,coats.penguin));
    shape(c,'M0 -24 C-22 -47 -51 -23 -51 5 C-51 42 51 42 51 5 C51 -23 22 -47 0 -24Z',gradient(c,-20,38,['#ffffff','#fffef7','#c4e3ff']),null);
    shape(c,'M-12 7 Q0 28 12 7Z','#ff8a1e','#9c481e',2.2);
    shape(c,'M-13 6 Q0 -8 13 6 Q13 12 0 12 Q-13 11 -13 6Z','#ffd543','#b95521',2.2);
    oval(c,-3,4,3.4,1.3,'#fff4bd');
  }else if(type==='owl'){
    shape(c,'M-58 0 Q-62 -25 -47 -40 Q-22 -60 0 -50 Q24 -60 47 -40 Q62 -26 58 0 C57 50 -57 50 -58 0Z',gradient(c,-54,33,coats.owl));
    for(const side of [-1,1]){
      oval(c,side*22,-2,30,28,'#fffefd','#e4f6ff',2);
      oval(c,side*23,-4,16,17,'#ffda61','#5c6699',2.8);
      for(let j=0;j<2;j++)oval(c,side*(11+13*j),-37+4*j,3,6,'#657fac',null,0,side*.55);
    }
    shape(c,'M-8 6 Q0 -3 8 6 L0 17Z','#ffae2e',ink,2.6);
  }else if(type==='bear'){
    shape(c,'M-58 0 C-56 -33 -37 -53 0 -53 C37 -53 56 -33 58 0 C59 48 -59 48 -58 0Z',gradient(c,-52,37,coats.bear));
    oval(c,0,13,21,15,'#dfeaff');
    shape(c,'M-10 15Q-6 21 0 14 Q6 21 10 15 M0 14 V9',null,ink,2.8);
    oval(c,0,7,10,7,ink);
    oval(c,-3,4.5,3,1.8,'#a0dfff');
  }else if(type==='reindeer'){
    oval(c,0,-9,55,47,gradient(c,-50,40,coats.reindeer),ink);
    for(const side of [-1,1]){
      oval(c,side*12,-33,4,6,'#ffe2ac',null,0,side*.3);
      oval(c,side*26,-27,3,4,'#ffe2ac');
    }
    oval(c,0,15,30,19,'#ffedc6');
    shape(c,'M-9 19 Q0 29 9 19',null,ink,3);
    oval(c,0,7,13,10,gradient(c,0,15,['#ff8486','#f22d47','#bd2c4d']),ink,3);
    oval(c,-4,3,4,2.4,'#fff3d3',null,0,-.35);
  }else{
    const head=type==='rabbit'?'M-57 5 C-58 -26 -38 -51 -3 -50 Q6 -59 15 -54 L11 -48 C46 -45 58 -17 57 6 C56 49 -58 48 -57 5Z':
      'M-59 7 C-56 -43 -30 -53 -9 -52 Q-4 -60 12 -55 L7 -51 Q52 -47 57 -3 L65 0 L58 8 L65 12 C45 45 -44 45 -65 12 L-58 8 L-65 0 L-57 -3Z';
    shape(c,head,gradient(c,-50,32,coats[type]));
    if(type==='fox'){
      shape(c,'M-60 8 Q-35 -6 -10 4 Q0 -7 10 4 Q38 -6 60 8 Q48 35 0 35 Q-48 35 -60 8Z','#ffffff',null);
      for(const side of [-1,1])oval(c,23*side,-22,6.5,3.4,'#9dccea',null,0,side*.2);
    }
    shape(c,'M-8 12 Q0 7 8 12 Q8 23 0 23 Q-8 22 -8 12Z','#fa6680',ink,2.5);
    shape(c,'M-13 9Q-8 16 0 8Q8 16 13 9',null,ink,2.8);
    shape(c,'M-6 5 C-7 0 7 0 6 5 Q0 13 -6 5Z',type==='rabbit'?'#f8829a':ink,ink,1.8);
  }
  eyes(c,t,look);
}
// Hit testing and both skaters use the same inset, including at the edges.
export function skaterPosition(point,width,height){
  const size=.144*Math.min(width,height);
  return {
    x:Math.max(size,Math.min(width-size,point.x*width)),
    y:Math.max(1.45*size,Math.min(height-size,point.y*height)),
    size
  };
}
export function friend(c,type,x,y,r,time,lean=0,wave=0){
  const scarf=scarves[type],coat=coats[type];
  const sway=Math.sin(time*2.9);
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  c.lineJoin='round';c.lineCap='round';
  c.rotate(.055*sway+lean*.18);
  if(type==='fox'){
    c.save();c.translate(26,63);c.rotate(.1*Math.sin(time*3.6));
    shape(c,'M0 0 C30 -40 48 -6 63 -54 Q91 0 49 14 Q17 23 0 0Z',gradient(c,-56,16,coat));
    shape(c,'M42 -26 Q55 -31 63 -49 Q72 -30 70 -15 L61 -21 L58 -15 L51 -24 L45 -19Z','#ffffff',null);
    c.restore();
  }
  const armColor=gradient(c,-17,82,coat);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(41,38);
    const lift=side===1 ? 1.02 : .49;
    c.rotate(.66-lift*wave+.33*Math.sin(time*5.7+side)*wave);
    if(type==='owl'){
      shape(c,'M-4 -11 Q20 -25 49 -13 Q48 -4 37 -4 Q42 6 29 8 Q25 20 0 12Z',armColor);
      shape(c,'M18 -5 Q24 -10 32 -9 M10 3 Q14 0 21 0',null,'#f8faff',3);
    }else{
      shape(c,'M-4 -9 Q17 -18 39 -7 Q53 1 36 9 Q9 22 -4 8Z',armColor);
      if(type==='reindeer')oval(c,37,0,9,10,'#74412e',ink,3);
    }
    c.restore();
  }
  oval(c,0,41,48,43,armColor,ink);
  oval(c,0,48,36,32,gradient(c,29,80,['#ffffff','#fffced','#d6edff']));
  if(type==='owl'){
    shape(c,'M-20 52 q5 8 10 0 M-5 52 q5 8 10 0 M10 52 q5 8 10 0 M-13 63 q5 8 10 0 M3 63 q5 8 10 0',null,'#89a7db',3);
  }
  for(const side of [-1,1]){
    const a=side*(.22+.21*sway);
    oval(c,side*27,75+side*sway*2,18,11,feet[type]||'#f7f9ff',ink,3.8,a);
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

// The group on the floe doubles as a wordless map of the lake.
export function drawWelcome(c,t){
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();c.scale(c.canvas.width/720,c.canvas.height/500);
  c.lineJoin='round';
  for(const [x,y,r] of [[63,125,18],[235,44,22],[482,44,18],[651,136,22],[72,258,12],[654,264,13]]){
    littleStar(c,x,y+Math.sin(x+t*2.4)*6,r,.3*Math.sin(x+1.8*t));
  }
  shape(c,'M76 344 L92 399 Q115 465 358 477 Q586 474 628 408 L644 344Z',gradient(c,360,473,['#5ce6fa','#158cec','#2666c9']),ink,5);
  shape(c,'M137 382 L151 426 L163 432 L174 393 M430 431L451 469L468 428 M532 418L554 448L573 410','#80f5ff',null);
  oval(c,360,344,284,102,gradient(c,254,435,['#b4faff','#d0ffff','#ffffff']),ink,4);
  // Set the back row a little higher on a second shelf of snow.
  oval(c,360,231,268,62,'#6cc5f5',ink,4);
  oval(c,360,217,268,52,gradient(c,165,267,['#68deff','#efffff','#ffffff']),ink,4);
  for(const [row,line] of animals.entries()){
    for(const [col,animal] of line.entries()){
      const middle=col===1;
      const x=360+(col-1)*(row===0?184:178);
      const y=row===0?137:(middle?342:327);
      const size=row===0?99:(middle?114:104);
      const phase=t+col*1.13+row*.75;
      const hop=middle&&row===1?10*Math.max(0,Math.sin(t*2.4)):3*Math.sin(phase*3);
      oval(c,x,y+size*.75,size*.62,13,'#5281e74d');
      friend(c,animal,x,y-hop,size,phase,(col-1)*.22,.8);
    }
  }
  for(const [x,y,r] of [[84,381,22],[105,396,11],[630,399,18],[646,382,12]]){
    oval(c,x,y,r,r*.85,gradient(c,y-r*.3,y+r,['#fff','#bbebff','#6aaef8']),'#e1ffff',3);
  }
  c.restore();
}
