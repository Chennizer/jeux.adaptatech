// Small, reusable pieces of scenery for the optional discoveries.
import { bitmap, mist, star } from './frost.js';
import { ears, gradient, littleStar, oval, shape } from './friends.js';

export function paw(c,x,y,r,lit,t){
  c.save();
  c.translate(x,y);
  c.scale(r/50,r/50);
  c.rotate(.36);
  mist(c,0,0,83,lit?'#ffdf76ee':'#65ffffb0',lit?'#ffc537c0':'#54faff88');
  const fill=gradient(c,-44,45,lit?['#ff8a13','#ffc12b','#fff583']:['#173e9b','#1469d6','#1ecbf7']);
  const rim=lit?'#fffbd7':'#c4ffff';
  for(const [tx,ty,a] of [[-38,-12,-.6],[-15,-32,-.2],[14,-32,.2],[37,-12,.56]]){
    oval(c,tx,ty,11,14,fill,rim,4,a);
    oval(c,tx-2,ty-6,4,2,'#ffffff8a',null,0,a);
  }
  shape(c,'M-34 25C-35 15 -14 -6 0 -6S35 15 34 25Q33 43 15 40Q0 35 -15 40Q-34 44 -34 25Z',fill,rim,4);
  if(lit){
    c.fillStyle='#fffbe8';
    star(c,40,-40,12+3*Math.sin(t*3));
    star(c,-38,22,8);
  }
  c.restore();
}

export function mound(c,x,y,r,animal,t){
  c.save();
  c.translate(x,y);
  c.scale(r/100,r/100);
  c.lineCap='round';c.lineJoin='round';
  oval(c,0,33,104,18,'#1859be52','#b0fdffab',2);
  c.save();
  const twitch=Math.max(0,Math.sin(t*1.24))**6;
  c.translate(0,4-twitch*6);
  c.rotate(.09*twitch*Math.sin(9*t));
  if(animal==='bear')c.translate(0,-30);
  if(animal==='fox')c.translate(0,-8);
  ears(c,animal,t);
  c.restore();
  const snow=gradient(c,-34,43,['#ffffff','#e7faff','#8ebefa']);
  shape(c,'M-92 22 Q-93 1 -71 -8 C-48 -78 45 -86 67 -12 Q94 -8 94 21 C94 51 -91 56 -92 22Z',snow,'#e3ffff',3);
  shape(c,'M-57 -20Q-13 -80 41 -38Q1 -54 -57 -20Z','#ffffff',null);
  for(const [px,py,s] of [[-75,16,27],[78,20,20],[-44,40,16],[48,39,12]]){
    oval(c,px,py,s,s*.84,gradient(c,py-s*.38,py+s,['#fff','#dfedff','#93bfff']));
  }
  c.fillStyle='white';star(c,-67,-28,9);star(c,75,-14,6);
  c.restore();
}

export function heart(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/26,r/26);
  mist(c,0,0,51,'#ffd2e7c2');
  shape(c,'M0 24C-53 -5 -12 -35 0 -13C13 -35 52 -6 0 24Z',
    gradient(c,-19,21,['#ffadbc','#ff4d81','#d42a67']),'#fff6fc',3);
  oval(c,-12,-10,3,5,'white',null,0,.74);
  c.restore();
}

export function bubble(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r/50,r/50);
  const g=c.createRadialGradient(-6,-8,6,0,0,50);
  g.addColorStop(0,'#ffffff32');g.addColorStop(.7,'#66dfff69');
  g.addColorStop(.91,'#99acffcd');g.addColorStop(1,'#fce8ff');
  oval(c,0,0,50,50,g,'#fff',2.5);
  shape(c,'M-40 -14 Q-31 -42 -8 -41 Q-34 -34 -40 -14','#fff',null);
  shape(c,'M-26 31 Q-2 58 31 26 Q4 46 -26 31','#ffbdf6',null);
  oval(c,-20,-30,10,5,'#ffffffed',null,0,-.62);
  oval(c,-34,-16,3,4,'#fff');
  littleStar(c,3,1,19,.24*Math.sin(t*2));
  c.restore();
}

export function snowflake(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r/50,r/50);c.rotate(.18*Math.sin(t*1.5));
  mist(c,0,0,98,'#ffffff','#d0fdff99');
  c.lineCap='round';
  for(const [width,color] of [[12,'#397bc6'],[7,'#fff']]){
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);
      shape(c,'M0 0V-48 M-12 -38L0 -26L12 -38',null,color,width);
    }
  }
  littleStar(c,0,0,18);
  c.restore();
}

export function powder(c,x,y,r,age,colored){
  const colors=['#ffee83','#ff9ac5','#aeafff','#78ffdc'];
  c.save();
  const d=1-(1-age)**3;
  c.globalAlpha*=1-age*age;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const px=x+r*d*Math.cos(a)*(1+.2*(i%3));
    const py=y+r*(d*Math.sin(a)*.78+age*age*.6-.35*d);
    const s=r*(.04+(i%4)*.016)*(1-.6*age);
    if(i%4===0)littleStar(c,px,py,s*2.5,a+d);
    else oval(c,px,py,s,s,colored?colors[i%4]:'#fafcff','#ffffffcc',1);
  }
  c.restore();
}

// Paint a soft, translucent curtain once. Only its opacity changes during play.
export function makeAurora(){
  const el=bitmap(720,180), c=el.getContext('2d');
  for(let i=0;i<720;i++){
    const y=102+27*Math.sin(i*.018)+12*Math.cos(i*.038);
    const hue=171+46*Math.sin(i*.014)+35*Math.sin(i*.006);
    const g=c.createLinearGradient(0,0,0,y+36);
    const color='hsla('+hue+',100%,78%,';
    g.addColorStop(0,color+'0)');g.addColorStop(.34,color+'.28)');
    g.addColorStop(.72,color+'.91)');g.addColorStop(1,color+'0)');
    c.globalAlpha=.74+.18*Math.cos(i*.24)+.08*Math.sin(i*.83);
    c.fillStyle=g;c.fillRect(i,0,1,180);
  }
  return el;
}
