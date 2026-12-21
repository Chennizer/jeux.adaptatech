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
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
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
    varying vec2 uv;
    varying float sheen, height;
    void main() {
      uv = rect.xy + grid * rect.zw;
      height = grid.y;
      vec2 d = (grid - shape.xy) / vec2(.42, .37);
      float thickness = shape.z * sqrt(max(0., 1. - dot(d,d)));
      float u = grid.x;
      float v = (grid.y - .5) * shape.w;
      // A travelling wave grows from a quiet head to a flexible caudal fin.
      float wave = swim.x - u * 5.1;
      float kick = smoothstep(.34, 1., u);
      float swing = .84 * sin(wave) * kick + .06 * sin(swim.x);
      float mid = .18 * (u - .26) * kick;
      float yaw = swim.y;
      float roll = swim.z;
      float z = mid * sin(wave + .48) + thickness * cos(swing);
      float x = u - .5 - mid * .47 * swing * swing - thickness * sin(swing);
      float y = v * cos(roll) - z * sin(roll);
      z = z * cos(roll) + v * sin(roll);
      if (bend.x < 0.) {
        // The seahorse hangs upright. Its curled tail trails the torso and the
        // little dorsal fin beats across the water behind its back.
        float tail = smoothstep(.55,.87,grid.y);
        float fin = smoothstep(.72,1.,u) * (1.-smoothstep(.07,.14,abs(grid.y-.51)));
        float flick = sin(swim.x*8. - 20.*grid.y);
        x = u-.5 + tail*.062*sin(swim.x-.8) - .054*flick*flick*fin;
        y = v;
        z = thickness + tail*.12*cos(swim.x-.8) + .14*fin*flick;
      } else if (bend.x > 0.) {
        // Marine mammals flex the spine vertically. Project the spinal arc
        // and its surface normals, letting the tail lag behind the peduncle.
        float beat = swim.x - 3.7*u;
        float tail = max(0.,u-.42);
        float lift = (bend.x > 1. ? .32 : .36 + .18*bend.x) * tail;
        float pitch = lift*(2.*sin(beat)-3.7*tail*cos(beat));
        float fin = smoothstep(.61,.97,grid.y) * (1.-smoothstep(.49,.68,u));
        float arc = bend.y * (u-.40);
        float arcX = abs(bend.y)<.001 ? u-.4 : sin(arc)/bend.y;
        float arcY = abs(bend.y)<.001 ? 0. : (1.-cos(arc))/bend.y;
        float lateral = v*cos(roll) - thickness*sin(roll);
        x = arcX - .10 - lateral*sin(arc + pitch);
        y = arcY + lift*tail*sin(beat) + lateral*cos(arc + pitch);
        y += .023 * fin * cos(swim.x-.7);
        z = thickness*cos(roll) + v*sin(roll);
        if (bend.x > 1.) {
          // Sea lions get their thrust from broad foreflipper strokes.
          float sweep = sin(swim.x - .4) * fin;
          x -= .057*sweep;
          y += .062*sweep;
          z += .08*fin*cos(swim.x);
        }
        swing = pitch;
      }
      x = x * cos(yaw) + z * sin(yaw);
      float depth = z * cos(yaw) - (u - .5) * sin(yaw);
      vec2 p = vec2(x * pose.z, y * abs(pose.z)) * (1. + .26 * depth);
      float c = cos(pose.w), s = sin(pose.w);
      p = mat2(c,s,-s,c) * p + pose.xy;
      gl_Position = vec4(p / screen * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
      float ray = .5 + .5 * sin(18.*u + 9.*v + 2.8 * sin(v*7.+u*4.+swim.w));
      sheen = pow(ray, 5.) * max(0., .73-grid.y) + depth * .3 + .14 * swing;
    }`);
  attach(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform sampler2D image;
    uniform vec4 lighting;
    varying vec2 uv;
    varying float sheen, height;
    void main() {
      vec4 texel = texture2D(image, uv);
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
  for (const key of ['screen', 'rect', 'pose', 'shape', 'swim', 'lighting','bend']) {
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
  const strokes = { seahorse:-1, whale:.5, dolphin:1, sealion:2 };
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
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 2);
  }
  return { begin, draw };
}
