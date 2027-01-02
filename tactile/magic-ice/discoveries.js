import { friend, skaterPosition } from './friends.js';
import { paw, mound, heart, powder, bubble, snowflake, makeAurora } from './winter.js';

const hidden=['rabbit','reindeer','bear','fox'];
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>clamp(n)**2*(3-2*clamp(n));

// Test a whole swipe, including the space between browser pointer events.
function crossed(a,b,target,rx,ry=rx){
  const x=(target.x-a.x)/rx,y=(target.y-a.y)/ry;
  const dx=(b.x-a.x)/rx,dy=(b.y-a.y)/ry;
  const t=clamp((dx*x+dy*y)/(dx*dx+dy*dy||1));
  return (x-t*dx)**2+(y-t*dy)**2<=1;
}

export function discoveries(c,schedule){
  let w,h,u,prints,bank,bubbles,flake;
  let stage='tracks',changed=-Infinity,until=Infinity,round=0;
  const lit=new Set();
  let buddy,leader,side,meeting,partnerPoint;
  let turnStart=-Infinity,turnDirection=1,freeTouches=0;
  let glow=0,lastDrag=-Infinity,aurora;
  const ribbon=[];
  const pixel=p=>({x:p.x*w,y:p.y*h});
  function resize(width,height){
    w=width;h=height;u=Math.min(w,h);
    const wide=clamp((w/h-.75)/.85);
    bank=pixel({x:.79+.02*wide,y:.28+.14*wide});
    prints=Array.from({length:4},(_,i)=>pixel({
      x:.28+.054*wide+(.093+.007*wide)*i,
      y:.635-.013*wide-(.078-.025*wide)*i
    }));
    bubbles=[pixel({x:.27,y:.41}),pixel({x:.73,y:.65})];
    flake=pixel({x:.71,y:.44});
    ribbon.length=0;
    partnerPoint=null;
  }

  // Only rewards are temporary. Unlit prints never expire and order is free.
  function reward(name,now,duration){
    stage=name;changed=now;
    // A still lake needs a single wake-up when the reward ends.
    setTimeout(schedule,duration*1000+20);
    until=now+duration;
  }
  function advance(now){
    if(now<until)return;
    if(stage==='pair'){
      stage=round%2?'flake':'bubbles';
      round++;
      freeTouches=0;
      buddy=leader=partnerPoint=null;
      ribbon.length=0;
    }else{
      stage='tracks';
      lit.clear();
    }
    changed=now;until=Infinity;
  }
  function join(skater,now,direct,resting){
    leader=skater;
    buddy=hidden[round%hidden.length];
    // A tap on the mound puts the revealed animal directly under the finger.
    // When skating, keep the animal already being dragged.
    if(direct){
      const previous=resting||skater.animal;
      skater.animal=buddy;
      buddy=previous;
    }
    side=skater.x*w>w-.43*u?-1:1;
    turnStart=-Infinity;
    reward('pair',now,8);
  }

  function touch(skater,previous,now,switchPress=false,resting){
    advance(now);
    const b=pixel(skater),a=previous?pixel(previous):b;
    if(previous){
      const distance=Math.hypot(b.x-a.x,b.y-a.y)/u;
      glow=Math.min(1,glow*clamp(1-(now-lastDrag)/3)+distance*.85);
      lastDrag=now;
    }
    if(stage==='pair'){
      if(!previous){
        if(!switchPress&&partnerPoint&&crossed(a,b,partnerPoint,.13*u))skater.animal=buddy;
        if(skater.animal===buddy)buddy=leader.animal;
        leader=skater;
        side=skater.x>.5?-1:1;
        turnStart=-Infinity;
        ribbon.length=0;
      }
      return;
    }
    if(stage==='tracks'){
      if(switchPress)lit.add(prints.findIndex((_,i)=>!lit.has(i)));
      else{
        prints.forEach((p,i)=>{if(crossed(a,b,p,.094*u))lit.add(i)});
      }
      const found=!switchPress&&crossed(a,b,bank,.205*u,.17*u);
      if(found||lit.size>=3)join(skater,now,found&&!previous,resting);
    }else if(stage==='bubbles'){
      if(switchPress||bubbles.some(p=>crossed(a,b,p,.132*u)))reward('pop',now,1.9);
    }else if(stage==='flake'){
      if(switchPress||crossed(a,b,flake,.14*u))reward('rainbow',now,7);
    }
    // Bubbles and the snowflake can be ignored. Ordinary taps bring tracks back.
    if(!previous&&(stage==='bubbles'||stage==='flake')&&++freeTouches>=4){
      stage='tracks';changed=now;lit.clear();
    }
  }

  function meet(first,second,now){
    if(meeting&&now-meeting.time<1.8)return;
    if(Math.hypot((first.x-second.x)*w,(first.y-second.y)*h)<.22*u){
      meeting={x:(first.x+second.x)/2,y:(first.y+second.y)/2,time:now};
    }
  }

  function sky(now,reduced){
    advance(now);
    const brightness=glow*clamp(1-(now-lastDrag)/4);
    if(reduced||brightness<.1)return;
    aurora??=makeAurora();
    c.save();
    c.globalCompositeOperation='screen';
    c.globalAlpha=.8*smooth(brightness);
    c.drawImage(aurora,0,0,w,.4*h);
    c.restore();
  }

  function draw(now,reduced){
    const t=reduced?0:now;
    const age=now-changed;
    c.save();
    c.globalAlpha=reduced?1:smooth(age/.65);
    if(stage==='tracks'){
      prints.forEach((p,i)=>paw(c,p.x,p.y,.052*u,lit.has(i),t));
      mound(c,bank.x,bank.y,.172*u,hidden[round%hidden.length],t);
    }else if(stage==='bubbles'){
      bubbles.forEach((p,i)=>bubble(c,p.x,p.y+u*.014*Math.sin(t*1.8+i*3),.088*u,t+i));
    }else if(stage==='flake'){
      snowflake(c,flake.x,flake.y,.092*u,t);
    }else if(!reduced&&age<1.25){
      if(stage==='pair'&&lit.size){
        c.globalAlpha=1-smooth(age/1.1);
        for(const p of prints)paw(c,p.x,p.y,.052*u,true,t);
      }
      c.globalAlpha=1;
      const sources=stage==='pop'?bubbles:[stage==='pair'?bank:flake];
      for(const p of sources)powder(c,p.x,p.y,.23*u,age/1.25,stage!=='pair');
    }
    c.restore();
  }

  function companion(now,reduced){
    if(!reduced&&meeting&&now-meeting.time<1.8){
      const age=(now-meeting.time)/1.8;
      c.save();c.globalAlpha=1-smooth(age);
      heart(c,meeting.x*w,Math.max(.06*u,meeting.y*h-(.15+age*.14)*u),.052*u);
      c.restore();
    }
    if(stage!=='pair')return;
    const age=now-changed;
    const {x,y}=skaterPosition(leader,w,h);
    // Curve around the lead animal at the bank so neither face is hidden.
    if((side>0?w-x:x)<.43*u){
      side=-side;
      turnStart=now;
      turnDirection=y>h/2?-1:1;
    }
    const turn=reduced?1:smooth((now-turnStart)/.58);
    const target=side*(2*turn-1)*.296*u;
    const offset=Math.max(.134*u-x,Math.min(w-.134*u-x,target));
    const vertical=turnDirection*Math.sqrt(Math.max(0,(.296*u)**2-offset**2));
    const step=reduced?1:smooth(age/.85);
    const bx=bank.x+(x+offset-bank.x)*step;
    const by=bank.y+(Math.max(.19*u,Math.min(h-.135*u,y+vertical))-bank.y)*step;
    partnerPoint={x:bx,y:by};
    const hop=reduced?0:.066*u*Math.sin(Math.PI*step)+.012*u*Math.sin(age*4);
    c.save();
    c.globalAlpha=reduced?1:smooth((until-now)/.7);
    if(!reduced){
      const last=ribbon.at(-1);
      if(!last||Math.hypot(last.x-bx,last.y-by)>.015*u)ribbon.push({x:bx,y:by,time:now});
      while(ribbon.length&&now-ribbon[0].time>1.5)ribbon.shift();
      c.lineCap='round';c.lineJoin='round';
      c.beginPath();
      for(const p of ribbon)c.lineTo(p.x,p.y+.095*u);
      for(const [color,thick] of [['#cd9aff88',.026],['#fff6fcbb',.006]]){
        c.strokeStyle=color;c.lineWidth=thick*u;c.stroke();
      }
    }
    const size=.134*u*(reduced?1:.35+.65*smooth(age/.38));
    c.fillStyle='#14469e47';c.beginPath();
    c.ellipse(bx,by+.8*size,.67*size,.13*size,0,0,2*Math.PI);c.fill();
    friend(c,buddy,bx,by-hop,size,reduced?0:age+1,-side*.18,reduced ? .42 : .88);
    if(step>.7)heart(c,(x+bx)/2,Math.max(.07*u,Math.min(by,y)-.14*u),.044*u);
    c.restore();
  }

  return {resize,touch,meet,sky,draw,companion,
    isPaired:skater=>leader===skater,
    get rainbow(){return stage==='rainbow'}
  };
}
