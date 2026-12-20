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
    scatter += fade * (vec3(.06,.87,1.)*(veil*.44+pool*.94)
             + vec3(.14,.27,1.)*(glow*.92)
             + vec3(.38,1.25,1.14)*(crest+detail)
             + vec3(.33,.16,.68)*bell(h*.32)*.38);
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
      mist(flat,cx,cy,s*(r+.19),'#74faffce','#0a9fff58');
      for(const fraction of [1,.78,.53]){
        const radius=s*r*fraction;
        const path=new Path2D();path.arc(cx,cy,radius,0,Math.PI*2);
        for(const [width,color] of [[.065,'#0873ff29'],[.024,'#02afff48'],[.008,'#24ebff9a'],[.003,'#c1fffad0']]) {
          flat.strokeStyle=color;
          flat.globalAlpha=a*fraction;
          flat.lineWidth=Math.max(.75,s*width);
          flat.stroke(path);
        }
      }
    }
    flat.restore();
  }
  return {resize,draw};
}
