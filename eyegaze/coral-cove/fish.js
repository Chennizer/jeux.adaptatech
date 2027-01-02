// The textures use an orthographic left profile. Model each fish as a chain
// of tapered elliptical cross-sections with thinner dorsal and tail fins.
const species = {
  // Source rectangle, horizontal centre of body, height of spine, half-thickness, atlas
  clownfish: [12, 128, 494, 315, .39, .53, .123],
  tang: [520, 138, 494, 303, .41, .51, .089],
  butterfly: [7, 585, 492, 361, .58, .55, .079],
  emperor: [517, 586, 503, 355, .43, .49, .099],
  idol: [12, 1068, 473, 397, .39, .55, .065],
  anthias: [498, 1132, 522, 283, .38, .52, .079],
  lionfish: [637, 19, 608, 582, .37, .53, .105, 'residents'],
  mandarin: [639, 706, 612, 453, .38, .51, .12, 'residents'],
  seahorse: [115, 3, 339, 610, .53, .44, .14, 'residents'],
  whaleshark: [25, 43, 1499, 463, .38, .49, .088, 'roamers'],
  sealion: [29, 577, 1488, 414, .42, .47, .095, 'roamers'],
  whale: [0, 96, 1536, 400, .39, .43, .086, 'travellers'],
  dolphin: [14, 550, 1520, 440, .4, .55, .071, 'travellers']
};

function fishPainter(canvas, ctx, atlases) {
  // Devices with WebGL disabled use the same trajectories and gaze feedback.
  function flat(draw) {
    const { id, x, y, size, dir, bank, opacity } = draw;
    const [sx, sy, sw, sh,,,, sheet = 'scales'] = species[id];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bank);
    ctx.scale(-dir * size / sw, size / sw);
    ctx.globalAlpha = opacity;
    ctx.drawImage(atlases[sheet], sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }

  const fallback = { begin() {}, draw: flat };
  try {
    const gl = canvas.getContext('webgl', { alpha:true, antialias:false, depth:true });
    return gl ? swimMesh(gl, canvas, atlases, flat) : fallback;
  } catch (error) {
    console.warn('Using the 2D fish renderer.', error);
    return fallback;
  }
}

function swimMesh(gl, canvas, atlases, flat) {
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `
    attribute vec2 grid;
    uniform vec4 shape, pose, rect, swim;
    uniform vec2 screen, bend;
    uniform float flank;
    varying vec2 uv;
    varying float sheen, height;
    // Each cross section follows the tangent to a travelling spinal wave.
    // Only the rear of the body bends sharply. Large animals lead the stroke
    // with their trunk, while reef fish work mostly from the tail.
    float tangentAngle(float u, float beat, float amplitude, float root) {
      float stroke = smoothstep(root, .96, u) * sin(beat - 4.6*u);
      return bend.y * (u - .4) + amplitude * stroke;
    }
    void main() {
      uv = rect.xy + grid * rect.zw;
      height = grid.y;
      vec2 d = (grid - shape.xy) / vec2(.44, .42);
      float thickness = shape.z * (1. - smoothstep(0., 1., dot(d,d)));
      float u = grid.x;
      float v = (grid.y - .5) * shape.w;
      float yaw = swim.y;
      float roll = swim.z;
      float beat = swim.x + .14*sin(swim.x);
      float swing = 0.;
      vec3 p;
      if (bend.x < 0.) {
        // A seahorse balances upright with a small dorsal fin. The curled
        // end of the tail drifts as a unit, lagging behind the torso.
        float tail = smoothstep(.53,.83,grid.y);
        float fin = smoothstep(.72,1.,u) * (1.-smoothstep(.07,.14,abs(grid.y-.51)));
        float flick = sin(swim.x*6. - 15.*grid.y);
        p.x = u-.5 + tail*.065*sin(swim.x-.8) - .039*flick*flick*fin;
        p.y = v;
        p.z = thickness + tail*.09*cos(swim.x-.8) + .09*fin*flick;
      } else {
        bool shark = bend.x == 3.;
        bool sealion = bend.x == 2.;
        bool mammal = bend.x > 0. && !shark;
        float root = mammal || shark ? .32 : .46;
        float amplitude = mammal ? (sealion ? .19 : .45 + .095*bend.x)
                                : (shark ? .50 : .69);
        // Integrating unit-length tangents preserves the spine length
        // through turns, including at the extremes of a tail beat.
        vec2 spine = vec2(-.1, 0.);
        float stepSize = (u - .4) / 5.;
        for (int i = 0; i < 5; i++) {
          float angle = tangentAngle(.4 + (float(i)+.5)*stepSize, beat, amplitude, root);
          spine += stepSize * vec2(cos(angle), sin(angle));
        }
        swing = tangentAngle(u, beat, amplitude, root);
        float z = thickness;
        if (mammal || shark) {
          // Rotate the near foreflipper about the shoulder with a longer
          // glide on recovery. Sea lions drive from here, sharks mostly trim.
          float fin = smoothstep(.51,.77,grid.y) * (1. - smoothstep(.54,.68,u));
          float stroke = beat - .38 - .56*smoothstep(.55,1.,grid.y);
          float sweep = (sealion ? .155 : .068) * sin(stroke);
          vec2 arm = vec2(u - .33, v);
          vec2 turn = mat2(cos(sweep),sin(sweep),-sin(sweep),cos(sweep))*arm;
          spine.x += (turn.x - arm.x) * fin;
          v += (turn.y - arm.y) * fin;
          z += fin * (sealion ? .048 : .024) * cos(stroke);
        } else {
          // A reef fish sculls with the pectoral fin, tucked against the
          // flank on recovery. The free edge lags behind its attachment.
          vec2 fin = (grid - shape.xy - vec2(.015,.096)) / vec2(.15,.19);
          float paddle = (1. - smoothstep(.1, 1., dot(fin,fin)))
                       * (.5 + .5*sin(beat + .9 - .6*fin.x));
          z += .064*paddle;
          spine.x -= .022*paddle;
          v += .014*paddle;
        }
        z *= flank;
        if (mammal) {
          // Mammals flex vertically. Follow the spinal normal through
          // the dolphin's loop, carrying the flukes with the peduncle.
          float lateral = v*cos(roll) - z*sin(roll);
          p.xy = spine + lateral*vec2(-sin(swing),cos(swing));
          p.z = z*cos(roll) + v*sin(roll);
        } else {
          // Fish flex laterally. Keep the tall tail fin in its local
          // vertical plane as the body rolls over it.
          p.xz = spine + z*vec2(-sin(swing),cos(swing));
          p.yz = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*vec2(v,p.z);
        }
      }
      float depth = p.z * cos(yaw) - p.x * sin(yaw);
      p.x = p.x * cos(yaw) + p.z * sin(yaw);
      vec2 screenPoint = p.xy * vec2(pose.z, abs(pose.z)) * (1. + .18 * depth);
      float c = cos(pose.w), s = sin(pose.w);
      screenPoint = mat2(c,s,-s,c) * screenPoint + pose.xy;
      gl_Position = vec4(screenPoint / screen * vec2(2.,-2.) + vec2(-1.,1.), -depth, 1.);
      float ray = .5 + .5 * sin(18.*u + 9.*v + 2.8 * sin(v*7.+u*4.+swim.w));
      sheen = pow(ray, 4.) * max(0., .63-grid.y) + depth * .24 + .19 * swing;
    }`);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform sampler2D image;
    uniform vec4 lighting;
    varying vec2 uv;
    varying float sheen, height;
    void main() {
      vec4 texel = texture2D(image, uv);
      if (texel.a < .015) discard;
      float night = lighting.x, active = lighting.y;
      vec3 color = texel.rgb / max(.04, texel.a);
      color = mix(color, vec3(.03,.34,.53), .055 - .055 * active);
      color *= vec3(.97, 1., 1.04) * (1.08 - .19 * height);
      color *= mix(vec3(1.),vec3(.51,.71,.97),night * (1.-.75*active));
      color += vec3(.11,.2,.24) * (sheen + active*.48);
      color += vec3(.12,.047,.0) * lighting.w;
      float alpha = texel.a * lighting.z;
      gl_FragColor = vec4(color * alpha, alpha);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = {};
  for (const key of ['screen', 'rect', 'pose', 'shape', 'swim', 'lighting','bend','flank']) {
    loc[key] = gl.getUniformLocation(program, key);
  }
  const points = [];
  for (let row = 0; row < 24; row++) {
    for (let i = 0; i <= 64; i++) {
      const x = (row % 2 ? 64 - i : i) / 64;
      points.push(x, row / 24, x, (row + 1) / 24);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const grid = gl.getAttribLocation(program, 'grid');
  gl.enableVertexAttribArray(grid);
  gl.vertexAttribPointer(grid, 2, gl.FLOAT, false, 0, 0);
  // Pad to power-of-two sizes for WebGL 1 mipmaps.
  function upload(source) {
    const texture = document.createElement('canvas');
    texture.width = 2 ** Math.ceil(Math.log2(source.naturalWidth));
    texture.height = 2 ** Math.ceil(Math.log2(source.naturalHeight));
    texture.getContext('2d').drawImage(source, 0, 0);
    const handle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    return { width:texture.width, height:texture.height, handle };
  }
  const textures = {};
  for (const [id, image] of Object.entries(atlases)) textures[id] = upload(image);
  const strokes = { seahorse:-1, whale:.5, dolphin:1, sealion:2, whaleshark:3 };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let light, warmth, time;
  function begin(w, h, clock, night, amber) {
    light = night;
    warmth = amber;
    time = clock;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.screen, w, h);
  }
  function draw(f) {
    if (gl.isContextLost()) return flat(f);
    const [x,y,w,h,cx,cy,r,sheet = 'scales'] = species[f.id];
    const texture = textures[sheet];
    gl.bindTexture(gl.TEXTURE_2D, texture.handle);
    gl.uniform2f(loc.bend, strokes[f.id] || 0, f.bend || 0);
    gl.uniform4f(loc.rect, x / texture.width, y / texture.height, w / texture.width, h / texture.height);
    gl.uniform4f(loc.shape, cx, cy, r, h / w);
    gl.uniform4f(loc.pose, f.x, f.y, -f.dir * f.size, f.bank);
    gl.uniform4f(loc.swim, f.phase, f.yaw, f.roll, time * .92);
    gl.uniform4f(loc.lighting, light, f.active, f.opacity, warmth);
    // The far flank becomes visible as a fish banks back towards its own
    // side of the reef. Resolve the two sides and the curled tail by depth.
    if (f.turning) {
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(loc.flank, -1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 2);
    }
    gl.uniform1f(loc.flank, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 2);
    if (f.turning) gl.disable(gl.DEPTH_TEST);
  }
  return { begin, draw, canTurn:true };
}
