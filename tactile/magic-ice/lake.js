import * as THREE from '../../pedagogique/developpement-cerebral/vendor/three.module.min.js';
import { makeLake, mist } from './frost.js';

const capacity = 10;
const fragmentShader = `
uniform sampler2D ice;
uniform vec2 size;
uniform vec4 waves[${capacity}];
uniform int count;
varying vec2 coord;
float bell(float x) { return 1.0 / (1.0 + x*x); }

void main() {
  vec2 uv = coord;
  vec2 shift = vec2(0.);
  float light = 0.;
  vec3 scatter = vec3(0.);
  float scale = min(size.x, size.y);
  float grain = texture2D(ice, uv).g;
  for(int i=0; i<${capacity}; ++i) {
    if(i>=count) break;
    vec4 wave = waves[i];
    vec2 delta = (uv - wave.xy) * size / scale;
    float d = length(delta) + .00001;
    float radius = wave.z;
    float alpha = wave.w;
    if(d > radius+.28) continue;
    vec2 dir = delta / d;
    float phase = dir.x*3.4 + dir.y*5.7 + radius*9.;
    float skew = .0026*sin(phase)*sin(phase*2.+dir.x) + .005*(grain-.16);
    float width = .002 + radius*.0045;
    float f = (d - radius + skew) / width;
    float g = (d - radius*.78 + skew*.75) / (width*.82);
    float h = (d - radius*.53 + skew*.7) / width;
    float pool = bell(d*11.) * bell(radius*2.3);
    float veil = bell(f*.094) + .66*bell(g*.15) + .33*bell(h*.15);
    float shine = .58 + .4*sin(phase*1.5);
    float crest = bell(f)*(.68+.65*shine) + bell(g)*(.86-.32*shine) + .35*bell(h);
    float detail = bell((f+3.5)*2.)*.42 + bell((g-3.)*2.)*.31;
    float glow = veil*.32 + .32*bell((d-radius)*11.) + pool*.88;
    float bend = f*bell(.44*f) + .62*g*bell(.48*g) + .32*h*bell(.5*h);
    shift += alpha * dir * (bend*.007 + .007*veil) * scale/size;
    float fade = alpha*(1.-smoothstep(radius+.1,radius+.28,d));
    light += fade * (glow+.32*crest);
    // Amethyst, blue and turquoise light refract through the same ice.
    vec3 tint = mix(vec3(.65,.27,1.45),vec3(.04,.8,1.32),smoothstep(.23,.43,wave.x));
    tint = mix(tint,vec3(.03,1.28,.75),smoothstep(.57,.77,wave.x));
    float sparkle = pow(max(0.,sin(phase*3.4)*cos(phase*1.7)),8.);
    vec3 edge = mix(tint,vec3(1.),.25+.45*sparkle);
    scatter += fade * (tint*(veil*.38+pool*.82+glow*.44)
             + vec3(.08,.11,.56)*glow
             + edge*(crest*1.35+detail)
             + vec3(.34,.19,.65)*bell(h*.32)*.36);
  }
  vec3 base = texture2D(ice, uv+shift).rgb;
  vec3 chroma = vec3(texture2D(ice,uv+shift*.72).r,base.g,texture2D(ice,uv+shift*1.37).b);
  vec3 exposed = scatter * (.85+1.3*base.g) + light*chroma*.78;
  vec3 color = chroma + (1.-chroma)*(1.-exp(-exposed));
  gl_FragColor = vec4(color,1.);
}`;

function createMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      ice:{value:null}, size:{value:new THREE.Vector2()},
      waves:{value:Array.from({length:capacity},()=>new THREE.Vector4())},
      count:{value:0}
    },
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader, depthTest:false, depthWrite:false
  });
}

// A static ice texture and a single refracting plane avoid a physics simulation
// or a full-screen blur pass. Render only while the surface is changing.
export function lakeRenderer(canvas) {
  let water,renderer,scene,camera,texture,art,w,h,flat;
  function fallback() {
    if(flat)return;
    const node = canvas.cloneNode(false);
    canvas.replaceWith(node);
    canvas = node;
    flat = canvas.getContext('2d', {alpha:false});
    canvas.dataset.renderer='canvas';
    if(art){canvas.width=w;canvas.height=h;flat.drawImage(art,0,0)}
  }
  try {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'});
    if(!gl) fallback();
    else {
      renderer = new THREE.WebGLRenderer({canvas,context:gl,alpha:false});
      renderer.debug.onShaderError = fallback;
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
      water = createMaterial();
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),water));
      canvas.dataset.renderer = 'three';
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
    }
  } catch { fallback() }

  function resize(width,height) {
    w=width;h=height;
    art=makeLake(w,h);
    if(flat){canvas.width=w;canvas.height=h;return}
    renderer.setSize(w,h,false);
    if(texture)texture.dispose();
    texture=new THREE.CanvasTexture(art);
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    water.uniforms.ice.value=texture;
    water.uniforms.size.value.set(w,h);
  }

  function draw(waves) {
    const visible=waves.slice(-capacity);
    if(!flat){
      const uniforms=water.uniforms;
      uniforms.count.value=visible.length;
      visible.forEach(({x,y,r,a},i)=>uniforms.waves.value[i].set(x,1-y,r,a));
      renderer.render(scene,camera);
      if(!flat)return;
    }
    flat.drawImage(art,0,0);
    const s=Math.min(w,h);
    flat.save();
    flat.globalCompositeOperation='screen';
    for(const {x,y,r,a} of visible) {
      const cx=x*w,cy=y*h;
      flat.globalAlpha=a;
      const tint=x<1/3 ? '#ab75ff' : x<2/3 ? '#19c9ff' : '#1cfbd4';
      mist(flat,cx,cy,s*(r+.19),'#74faffce',tint+'58');
      for(const fraction of [1,.78,.53]){
        const radius=s*r*fraction;
        const band=Math.min(radius,s*.072);
        const glow=flat.createRadialGradient(cx,cy,radius-band,cx,cy,radius+band);
        glow.addColorStop(0,tint+'00');
        glow.addColorStop(.41,tint+'65');
        glow.addColorStop(.5,'#e5ffff');
        glow.addColorStop(.57,tint+'86');
        glow.addColorStop(1,tint+'00');
        flat.strokeStyle=glow;
        flat.globalAlpha=a*fraction;
        flat.lineWidth=2*band;
        flat.beginPath();flat.arc(cx,cy,radius,0,Math.PI*2);flat.stroke();
      }
    }
    flat.restore();
  }
  return {resize,draw};
}
