import { discoveries } from './discoveries.js';
import { lakeRenderer } from './lake.js';
import { bitmap, mist, star } from './frost.js';
import { friend, skaterPosition, littleStar, drawWelcome, animals } from './friends.js';

const root = document.getElementById('magic-ice');
const find = id => root.querySelector('#'+id);
const surface=find('surface'), lake=lakeRenderer(find('lake'));
const overlay=find('crystals'), c=overlay.getContext('2d');
const welcome=find('startOverlay'), start=find('startButton');
const sound=find('sound'), gentle=find('gentle'), full=find('full');
const pref=matchMedia('(prefers-reduced-motion: reduce)');

const stamps=['#ad7aff65','#03bee955','#0cf5cf55'].map(color=>{
  const stamp=bitmap(128);
  mist(stamp.getContext('2d'),64,64,64,'#daffffb5',color);
  return stamp;
});
let width=0,height=0,unit=0,frame=0,intro=true,reduced=pref.matches;
let waves=[], blooms=[], strokes=[];
const hands=new Map();
const surprises=discoveries(c,schedule);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const seconds=()=>performance.now()/1000;

const text={
  en:['Magic Ice','Touch the ice or press Space or Enter','Sound','Reduce motion','Full screen','Activity controls','Start'],
  fr:['Glace magique','Touche la glace ou appuie sur Espace ou Entrée','Son','Réduire les mouvements','Plein écran','Commandes de l’activité','Commencer'],
  ja:['魔法の氷','氷に触れるか、スペースキーかエンターキーを押してください','音','動きを減らす','全画面','操作メニュー','開始']
};
let language=navigator.language.slice(0,2);
try { language=localStorage.getItem('siteLanguage')||language } catch {}
if(!Object.hasOwn(text,language))language='en';
const labels=text[language];
document.documentElement.lang=language;
document.title=labels[0];
welcome.setAttribute('aria-label',labels[0]);
const crest=find('crest').getContext('2d');
crest.imageSmoothingQuality='high';

const fromSensoryMenu=new URLSearchParams(location.search).get('origin')==='sensoriel';
welcome.classList.toggle('smiley-start',fromSensoryMenu);
[surface,sound,gentle,full,find('tools'),start].forEach((el,i)=>{
  el.setAttribute('aria-label',labels[i+1]);
});
function pressed(button,value){button.setAttribute('aria-pressed',String(value))}
pressed(gentle,reduced);
pref.addEventListener('change',e=>setMotion(e.matches));
function setMotion(value){
  reduced=value;
  pressed(gentle,reduced);
  if(reduced)waves.length=0;
  schedule();
}
gentle.addEventListener('click',()=>setMotion(!reduced));

// After a pointer changes a setting, a switch should activate the ice again.
// Leave focus on the control for people navigating the toolbar by keyboard.
find('tools').addEventListener('click',e=>{
  if(e.detail>0 && e.target.closest('button'))surface.focus({preventScroll:true});
});

const fullscreenElement=()=>document.fullscreenElement || document.webkitFullscreenElement;
const enterFullscreen=root.requestFullscreen || root.webkitRequestFullscreen;
const leaveFullscreen=document.exitFullscreen || document.webkitExitFullscreen;
full.hidden=!enterFullscreen || !(document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
async function setFullscreen(enabled){
  try {
    if(enabled && !fullscreenElement())await enterFullscreen?.call(root);
    if(!enabled && fullscreenElement())await leaveFullscreen?.call(document);
  } catch {
    // An embed or browser can decline fullscreen. Keep playing in the viewport.
  }
  pressed(full,!!fullscreenElement());
}
full.addEventListener('click',()=>setFullscreen(!fullscreenElement()));
for(const name of ['fullscreenchange','webkitfullscreenchange']){
  document.addEventListener(name,()=>pressed(full,!!fullscreenElement()));
}

function startExperience(){
  if(!intro)return;
  // Request fullscreen in the activating event, before any asynchronous work.
  setFullscreen(true);
  intro=false;
  welcome.hidden=true;
  find('tools').hidden=false;
  surface.disabled=false;
  surface.removeAttribute('aria-hidden');
  surface.focus({preventScroll:true});
  begin('welcome',{x:.16,y:width<1.35*height ? .795 : .69});
  release('welcome');
  // Paint immediately, even when fullscreen defers the next animation frame.
  cancelAnimationFrame(frame);
  render();
}
// The entire intro accepts a tap so aiming is optional.
welcome.addEventListener('click',startExperience);

// A quiet pentatonic glass tone. Never create audio until the sound control is used.
let audio,bus,sounding=false,previousNote=-1;
if(!window.AudioContext&&!window.webkitAudioContext)sound.hidden=true;
function chime(x){
  if(!sounding||audio.currentTime-previousNote<.17)return;
  const notes=[293.66,329.63,369.99,440,493.88,587.33,659.25,739.99];
  const frequency=notes[Math.round(clamp(x)*(notes.length-1))];
  const start=previousNote=audio.currentTime;
  for(const [harmonic,volume,decay] of [[1,.075,2.9],[2.003,.019,1.55],[3.01,.006,.78]]){
    const tone=audio.createOscillator(), gain=audio.createGain();
    tone.frequency.value=frequency*harmonic;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+.045);
    gain.gain.exponentialRampToValueAtTime(.00001,start+decay);
    tone.connect(gain).connect(bus);
    tone.start(start);tone.stop(start+decay+.02);
    tone.onended=()=>{tone.disconnect();gain.disconnect()};
  }
}
sound.addEventListener('click',async()=>{
  try {
    if(!audio){
      const Audio=window.AudioContext||window.webkitAudioContext;
      audio=new Audio();bus=audio.createGain();bus.connect(audio.destination);
    }
    if(audio.state!=='running')await audio.resume();
    sounding=!sounding;
    pressed(sound,sounding);
    bus.gain.setTargetAtTime(sounding?1:0,audio.currentTime,.025);
    if(sounding)chime(.45);
  } catch {sound.hidden=true}
});

function resize(){
  const rect=surface.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const scale=Math.min(1.6,devicePixelRatio||1,Math.sqrt(1750000/(rect.width*rect.height)));
  const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));
  if(width===w&&height===h)return;
  width=overlay.width=w;height=overlay.height=h;unit=Math.min(w,h);
  lake.resize(w,h);
  surprises.resize(w,h);
  iceChanged=true;
  schedule();
}
function schedule(){
  if(!frame&&!document.hidden)frame=requestAnimationFrame(render);
}
function ripple(point,now,small=false) {
  if(reduced)return;
  waves.push({x:point.x,y:point.y,time:now,small});
  if(waves.length>10)waves.shift();
}
// Mirror the two rows on the welcome screen. Keyboard and assistive clicks
// visit the same six friends in reading order without moving the target.
const switchOrder=animals.flat();
let nextFriend=0;
function begin(id,point) {
  if(intro || hands.has(id))return;
  const now=seconds();
  const tone=Math.min(2,Math.floor(point.x*3));
  let animal=animals[point.y<.5?0:1][tone];
  const switchPress=id==='key'||id==='at';
  const resting=blooms.find(b=>b.release!==Infinity&&b.retire===Infinity);
  if(id==='welcome')animal='fox';
  else if(switchPress){
    animal=switchOrder[nextFriend];
    nextFriend=(nextFriend+1)%switchOrder.length;
  }else if(resting){
    // Pick up a skater again even after crossing into another animal's area.
    const {x,y,size}=skaterPosition(resting,width,height);
    if(Math.hypot(point.x*width-x,point.y*height-y)<size)animal=resting.animal;
  }
  // Retire the last visitor when the next one arrives. Nearby taps restart
  // the bounce without stacking sprites on top of each other.
  blooms=blooms.filter(b=>{
    if(b.release===Infinity)return true;
    b.retire=Math.min(b.retire,now);
    return Math.hypot((point.x-b.x)*width,(point.y-b.y)*height)>.16*unit;
  });
  const bloom={...point,time:now,release:Infinity,retire:Infinity,tone,animal,tilt:0,moved:now};
  blooms.push(bloom);
  if(blooms.length>24)blooms.shift();
  const stroke={nodes:[{...point,time:now,index:0}],seed:Math.random()*6.28,next:1,tone};
  strokes.push(stroke);
  if(strokes.length>32)strokes.shift();
  hands.set(id,{bloom,stroke,last:point,beat:now,dist:0});
  if(id!=='welcome'){
    surprises.touch(bloom,null,now,switchPress,resting?.animal);
    checkMeeting(bloom,now);
  }
  ripple(point,now);
  chime(point.x);
  schedule();
}
function checkMeeting(bloom,now){
  if(hands.size<2)return;
  for(const hand of hands.values()){
    if(hand.bloom!==bloom)surprises.meet(hand.bloom,bloom,now);
  }
}
function move(id,point){
  const hand=hands.get(id);
  if(!hand)return;
  const now=seconds(), last=hand.last;
  const distance=Math.hypot((point.x-last.x)*width,(point.y-last.y)*height)/unit;
  if(distance<.003)return;
  hand.dist+=distance;
  const nodes=hand.stroke.nodes;
  if(strokes.indexOf(hand.stroke)===-1)strokes.push(hand.stroke);
  if(nodes.length===0)nodes.push({...last,time:now,index:hand.stroke.next++});
  const parts=Math.min(96,Math.max(1,Math.ceil(distance/.016)));
  for(let j=1;j<=parts;j++)nodes.push({
    x:last.x+(point.x-last.x)*j/parts,y:last.y+(point.y-last.y)*j/parts,
    time:now,index:hand.stroke.next++
  });
  if(nodes.length>260)nodes.splice(0,nodes.length-260);
  hand.last=point;
  hand.bloom.tilt=.65*hand.bloom.tilt+.35*Math.max(-1,Math.min(1,35*(point.x-last.x)));
  hand.bloom.moved=now;
  hand.bloom.x=point.x;hand.bloom.y=point.y;
  surprises.touch(hand.bloom,last,now);
  checkMeeting(hand.bloom,now);
  if(hand.dist>.165&&now-hand.beat>.34){
    ripple(point,now,true);
    chime(point.x);
    hand.dist=0;hand.beat=now;
  }
  schedule();
}
function release(id){
  const hand=hands.get(id);
  if(!hand)return;
  hand.bloom.release=seconds();
  hands.delete(id);schedule();
}
function stopAll(){for(const id of hands.keys())release(id)}
function at(e){
  const b=surface.getBoundingClientRect();
  return {x:clamp((e.clientX-b.left)/b.width),y:clamp((e.clientY-b.top)/b.height)};
}
surface.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  surface.setPointerCapture(e.pointerId);
  begin(e.pointerId,at(e));
});
surface.addEventListener('pointermove',e=>{if(hands.has(e.pointerId))move(e.pointerId,at(e))});
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  surface.addEventListener(name,e=>release(e.pointerId));
}
surface.addEventListener('contextmenu',e=>e.preventDefault());
const center={x:.5,y:.5};
surface.addEventListener('click',e=>{if(!e.detail&&!hands.has('key')){begin('at',center);release('at')}});
document.addEventListener('keydown',e=>{
  if(e.target.closest?.('#tools')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key===' '||e.key==='Enter'){
    e.preventDefault();
    if(e.repeat)return;
    if(intro)startExperience();
    else begin('key',center);
  }
});
document.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')release('key')});
window.addEventListener('blur',stopAll);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopAll();cancelAnimationFrame(frame);frame=0}
  else schedule();
});
const rainbow=['#ff6389','#ffb746','#fff693','#63ffd0','#6fc8ff','#cc91ff'];
function drawTrail(stroke,now){
  const nodes=stroke.nodes;
  if(nodes.length<2)return;
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<nodes.length;i++){
    const p=nodes[i],age=now-p.time, decay=ease(clamp(1-age/2.65));
    if(!decay)continue;
    const x=p.x*width,y=p.y*height;
    const r=unit*(.081*decay+.024);
    c.globalAlpha=decay*.46;
    c.drawImage(stamps[stroke.tone],x-r,y-r,r*2,r*2);
    if(surprises.rainbow){
      c.globalCompositeOperation='source-over';
      c.globalAlpha=.75*decay;
      c.fillStyle=rainbow[Math.floor(p.index/4)%rainbow.length];
      c.beginPath();c.arc(x,y,.022*unit*decay,0,2*Math.PI);c.fill();
      c.globalCompositeOperation='screen';
    }
    if(p.index%3===0){
      const phase=stroke.seed+p.index*2.4;
      const distance=unit*(.032+(reduced?0:.023*age));
      c.globalAlpha=decay;
      const sx=x+Math.sin(phase)*distance,sy=y+Math.cos(phase)*distance;
      if(p.index%12===0){
        c.globalCompositeOperation='source-over';
        littleStar(c,sx,sy,unit*.021*decay,phase);
        c.globalCompositeOperation='screen';
      }else{
        c.fillStyle='#ffffff';star(c,sx,sy,unit*(.006+.012*decay));
      }
    }
  }
  c.restore();
}

// Powder, stars and small ice sparks share a short, repeating outward arc.
function shower(x,y,t,opacity){
  c.save();
  c.translate(x,y);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8+.23;
    const progress=reduced ? .42 : clamp((t-.025*(i%3))/1.65);
    const d=unit*(.077+(.11+.055*(i%3))*(1-(1-progress)**3));
    const px=d*Math.cos(a);
    const py=d*Math.sin(a)+unit*.2*progress*(progress-.62);
    const r=unit*(i%4===0 ? .033 : .013)*(1-.4*progress);
    c.globalAlpha=opacity*(1-ease(clamp((progress-.44)/.56)));
    if(i%4===0)littleStar(c,px,py,r,a+progress*1.3);
    else if(i%2===0){
      c.fillStyle='white';
      star(c,px,py,r*1.65);
    }else{
      c.beginPath();c.arc(px,py,r,0,2*Math.PI);
      c.fillStyle='#fcffffce';c.fill();
    }
  }
  c.restore();
}

function visitorAlpha(b,now){
  if(surprises.isPaired(b))return 1;
  const fade=reduced ? (now-b.release-.9)/2.65 : (now-b.retire)/.48;
  return 1-ease(clamp(fade));
}
function pulseTime(b,now){
  const completed=Math.floor((Math.min(now,b.release)-b.time)/2.45);
  return now-b.time-2.45*completed;
}
function drawLight(b,now){
  const strength=visitorAlpha(b,now)*(1-ease(clamp((now-b.release-1)/2.4)));
  if(!strength)return;
  const x=b.x*width,y=b.y*height,pulse=pulseTime(b,now);
  c.save();
  c.globalAlpha=strength;
  c.globalCompositeOperation='screen';
  mist(c,x,y,unit*.245,'#d6ffffd4',['#c66fff87','#66eaff88','#16fab894'][b.tone]);
  c.globalCompositeOperation='source-over';
  if(pulse<1.75)shower(x,y,pulse,strength);
  c.restore();
}
function drawVisitor(b,now){
  const alpha=visitorAlpha(b,now);
  if(!alpha)return;
  const {x:cx,y:cy,size}=skaterPosition(b,width,height);
  const t=reduced ? 0 : now-b.time;
  const tilt=reduced ? 0 : b.tilt*Math.exp(-7*(now-b.moved));
  const pulse=pulseTime(b,now);
  const wave=reduced ? .42 : 1-ease(clamp((pulse-1.2)/1.1));
  const rise=reduced ? 1 : 1-Math.exp(-7*t)*(.62*Math.cos(13*t));
  const bounce=reduced ? 0 : Math.max(0,Math.sin(Math.min(1,pulse/.72)*Math.PI));
  const lift=size*(.28*bounce+.05*Math.sin(3.2*t));
  c.save();
  c.globalAlpha=alpha;
  c.fillStyle='#07408b51';
  c.beginPath();
  c.ellipse(cx,cy+.8*size,.67*size*rise,.14*size,0,0,2*Math.PI);
  c.fill();
  friend(c,b.animal,cx,cy-lift,size*rise, t,tilt,wave);
  c.restore();
}

// Snow moves slowly behind the characters. A still view has no idle frame loop.
function snowfall(now){
  c.save();
  for(let i=0;i<34;i++){
    const x=width*((i*.618034)%1)+.025*unit*Math.sin(i+now*.65);
    const y=height*((i*.38178+now*(.027+.006*(i%5)))%1);
    const radius=unit*(.002+.0011*(i%5));
    c.fillStyle=i%3===0?'#ffffffbd':'#ecffff78';
    c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
  }
  c.restore();
}

let lastPaint=-1, iceChanged=true;
function render(){
  frame=0;
  if(!unit)return;
  const now=seconds();
  if(intro){
    // Warm up the shader behind the welcome screen so the first tap is responsive.
    if(iceChanged){
      lake.draw([]);
      iceChanged=false;
    }
    if(fromSensoryMenu)return;
    if(!reduced&&now-lastPaint<1/30){schedule();return}
    lastPaint=now;
    drawWelcome(crest,reduced?0:now);
    if(!reduced)schedule();
    return;
  }
  if(!reduced && !hands.size && !waves.length && !strokes.length && now-lastPaint<1/25){
    schedule();return;
  }
  lastPaint=now;
  c.clearRect(0,0,width,height);
  for(const hand of hands.values()){
    if(!reduced&&now-hand.beat>2.45){
      ripple(hand.last,now);
      hand.beat=now;
    }
  }
  waves=waves.filter(w=>now-w.time<(w.small?2.85:5.6));
  const live=waves.map(w=>{
    const t=clamp((now-w.time)/(w.small?2.85:5.6));
    const r=.048+(w.small ? .275 : .64)*(1-(1-t)**1.7);
    const a=(w.small ? .74 : 1)*(1-ease(clamp((t-.09)/.91)));
    return {x:w.x,y:w.y,r,a};
  });
  // The Three.js pass can stop when the final ripple has dissipated.
  if(iceChanged || live.length)lake.draw(live);
  iceChanged=live.length>0;
  surprises.sky(now,reduced);
  if(!reduced)snowfall(now);
  for(const s of strokes){
    let i=0;
    while(i<s.nodes.length&&now-s.nodes[i].time>2.65)i++;
    if(i)s.nodes.splice(0,i);
    drawTrail(s,now);
  }
  strokes=strokes.filter(s=>s.nodes.length);
  blooms=blooms.filter(b=>now-b.retire<.48&&(!reduced||now-b.release<3.55||surprises.isPaired(b)));
  // Keep the marks readable through the glow and both faces above the trails.
  for(const b of blooms)drawLight(b,now);
  surprises.draw(now,reduced);
  surprises.companion(now,reduced);
  for(const b of blooms)drawVisitor(b,now);
  if(!reduced||strokes.length||blooms.some(b=>b.release!==Infinity&&now-b.release<3.55))schedule();
}
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,80)}).observe(root);
resize();
