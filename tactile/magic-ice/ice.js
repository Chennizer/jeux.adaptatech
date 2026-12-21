import { lakeRenderer } from './lake.js';
import { bitmap, makeCrystal, mist, star } from './frost.js';

const root = document.getElementById('magic-ice');
const find = id => root.querySelector('#'+id);
const surface=find('surface'), lake=lakeRenderer(find('lake'));
const overlay=find('crystals'), c=overlay.getContext('2d');
const welcome=find('startOverlay'), start=find('startButton');
const sound=find('sound'), gentle=find('gentle'), full=find('full');
const pref=matchMedia('(prefers-reduced-motion: reduce)');
const crystals=[0,1,2].map(makeCrystal);
const stamps=['#ad7aff65','#03bee955','#0cf5cf55'].map(color=>{
  const stamp=bitmap(128);
  mist(stamp.getContext('2d'),64,64,64,'#daffffb5',color);
  return stamp;
});
let width=0,height=0,unit=0,frame=0,intro=true,reduced=pref.matches;
let waves=[], blooms=[], strokes=[];
const hands=new Map();
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const seconds=()=>performance.now()/1000;

const text={
  en:['Magic Ice','Touch the ice to make it glow.','Touch the ice or press Space or Enter','Sound','Reduce motion','Full screen','Activity controls','Start'],
  fr:['Glace magique','Touche la glace pour la faire briller.','Touche la glace ou appuie sur Espace ou Entrée','Son','Réduire les mouvements','Plein écran','Commandes de l’activité','Commencer'],
  ja:['魔法の氷','氷に触れて光らせよう。','氷に触れるか、スペースキーかエンターキーを押してください','音','動きを減らす','全画面','操作メニュー','開始']
};
let language=navigator.language.slice(0,2);
try { language=localStorage.getItem('siteLanguage')||language } catch {}
if(!Object.hasOwn(text,language))language='en';
const labels=text[language];
document.documentElement.lang=language;
document.title=labels[0];
find('activityTitle').textContent=labels[0];
find('instruction').textContent=labels[1];
const crest=find('crest').getContext('2d');
crest.imageSmoothingQuality='high';
crest.drawImage(crystals[1],0,0,crest.canvas.width,crest.canvas.height);
const fromSensoryMenu=new URLSearchParams(location.search).get('origin')==='sensoriel';
welcome.classList.toggle('smiley-start',fromSensoryMenu);
find('startLabel').textContent=fromSensoryMenu ? '😀' : labels[7];
start.setAttribute('aria-label',labels[7]);
[surface,sound,gentle,full,find('tools')].forEach((el,i)=>{
  el.setAttribute('aria-label',labels[i+2]);
  if(el.parentElement===find('tools'))el.title=labels[i+2];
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
  begin('welcome',center);
  release('welcome');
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
function begin(id,point) {
  if(intro || hands.has(id))return;
  const now=seconds();
  const tone=Math.min(2,Math.floor(point.x*3));
  const bloom={...point,time:now,release:Infinity,tone,direction:id==='welcome'?0:Math.random()*Math.PI/3};
  blooms.push(bloom);
  if(blooms.length>24)blooms.shift();
  const stroke={nodes:[{...point,time:now,index:0}],seed:Math.random()*6.28,next:1,tone};
  strokes.push(stroke);
  if(strokes.length>32)strokes.shift();
  hands.set(id,{bloom,stroke,last:point,beat:now,dist:0});
  ripple(point,now);
  chime(point.x);
  schedule();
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
  hand.bloom.x=point.x;hand.bloom.y=point.y;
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
    if(p.index%3===0){
      const phase=stroke.seed+p.index*2.4;
      const distance=unit*(.032+(reduced?0:.023*age));
      c.fillStyle='#eaffff';c.globalAlpha=.85*decay;
      star(c,x+Math.sin(phase)*distance,y+Math.cos(phase)*distance,unit*(.002+.011*decay));
    }
  }
  c.restore();
}
function drawCrystal(x,y,r,angle,alpha,tone){
  c.save();c.globalAlpha=alpha;
  c.translate(x*width,y*height);c.rotate(angle);
  c.globalCompositeOperation='source-over';
  c.imageSmoothingQuality='high';
  c.drawImage(crystals[tone],-r*unit,-r*unit,2*r*unit,2*r*unit);
  c.restore();
}
function drawBloom(b,now) {
  const age=Math.max(0,now-b.time);
  const alpha=1-ease(clamp((now-b.release-.9)/2.65));
  if(alpha<=0)return;
  const size=reduced?1:.55+.45*ease(clamp(age/.75));
  const r=.145*size;
  c.save();c.globalCompositeOperation='screen';
  c.globalAlpha=alpha;
  const glow=['#a087ff74','#089fff7d','#14e2c271'][b.tone];
  mist(c,b.x*width,b.y*height,unit*.25,'#b8fbffbc',glow);
  drawCrystal(b.x,b.y,r,b.direction+(reduced?0:.16*clamp(age/3)),alpha,b.tone);
  const drift=reduced ? .48 : 1-Math.exp(-age*.87);
  for(let i=0;i<25;i++){
    const angle=i*2.4+b.direction;
    const d=unit*(.092+(.094+.125*(i%5)/4)*drift);
    const x=b.x*width+d*Math.sin(angle),y=b.y*height+d*Math.cos(angle);
    c.globalAlpha=alpha*(.58+.4*Math.cos(i*1.37+(reduced?0:age*1.45)));
    c.fillStyle='#f4ffff';
    star(c,x,y,(i%3===0 ? .013 : .005)*unit);
  }
  c.restore();
}

function render(){
  frame=0;
  if(!unit)return;
  const now=seconds();
  c.clearRect(0,0,width,height);
  if(intro){
    lake.draw([]);
    return;
  }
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
  lake.draw(live);
  for(const s of strokes){
    let i=0;
    while(i<s.nodes.length&&now-s.nodes[i].time>2.65)i++;
    if(i)s.nodes.splice(0,i);
    drawTrail(s,now);
  }
  strokes=strokes.filter(s=>s.nodes.length);
  blooms=blooms.filter(b=>now-b.release<3.55);
  for(const b of blooms)drawBloom(b,now);
  if(waves.length||strokes.length||blooms.some(b=>b.release!==Infinity)||(!reduced&&hands.size))schedule();
}
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,80)}).observe(root);
resize();
