// The textures use an orthographic left profile. Model each fish as a chain
// of tapered elliptical cross-sections with thinner dorsal and tail fins.
const species = {
  // Source rectangle, horizontal centre of body, height of spine, half-thickness
  clownfish: [12, 128, 494, 315, .39, .53, .123],
  tang: [520, 138, 494, 303, .41, .51, .089],
  butterfly: [7, 585, 492, 361, .58, .55, .079],
  emperor: [517, 586, 503, 355, .43, .49, .099],
  idol: [12, 1068, 473, 397, .39, .55, .065]
};

const cetaceans = {
  whale: [0, 96, 1536, 400, .39, .43, .086],
  dolphin: [14, 550, 1520, 440, .4, .55, .071]
};

function fishPainter(canvas, atlas, ctx, mammals) {
  // Devices with WebGL disabled use the same trajectories and gaze feedback.
  function flat(draw) {
    const { id, x, y, size, dir, bank, opacity } = draw;
    const [sx, sy, sw, sh] = species[id] || cetaceans[id];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bank);
    ctx.scale(-dir * size / sw, size / sw);
    ctx.globalAlpha = opacity;
    ctx.drawImage(cetaceans[id] ? mammals : atlas, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }

  const fallback = { begin() {}, draw: flat };
  try {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
    return gl ? swimMesh(gl, canvas, atlas, mammals, flat) : fallback;
  } catch (error) {
    console.warn('Using the 2D fish renderer.', error);
    return fallback;
  }
}

function swimMesh(gl, canvas, atlas, mammals, flat) {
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
      if (bend.x > 0.) {
        // Cetaceans drive their flukes dorsoventrally. Project the spinal arc
        // and its surface normals, letting the tail lag behind the peduncle.
        float beat = swim.x - 3.7*u;
        float tail = max(0.,u-.42);
        float lift = (.36 + .18*bend.x) * tail;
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
  // Pad the two atlases to power-of-two sizes for WebGL 1 mipmaps.
  function upload(source, width, height) {
    const texture = document.createElement('canvas');
    texture.width = width;
    texture.height = height;
    texture.getContext('2d').drawImage(source, 0, 0);
    const handle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    return { width, height, handle };
  }
  const scales = upload(atlas, 1024, 2048);
  const skin = upload(mammals, 2048, 1024);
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
    const mammal = cetaceans[f.id];
    const texture = mammal ? skin : scales;
    gl.bindTexture(gl.TEXTURE_2D, texture.handle);
    const [x,y,w,h,cx,cy,r] = mammal || species[f.id];
    gl.uniform2f(loc.bend, mammal ? (f.id === 'whale' ? .5 : 1) : 0, f.bend || 0);
    gl.uniform4f(loc.rect, x / texture.width, y / texture.height, w / texture.width, h / texture.height);
    gl.uniform4f(loc.shape, cx, cy, r, h / w);
    gl.uniform4f(loc.pose, f.x, f.y, -f.dir * f.size, f.bank);
    gl.uniform4f(loc.swim, f.phase, f.yaw, f.roll, time * .92);
    gl.uniform4f(loc.lighting, light, f.active, f.opacity, warmth);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 2);
  }
  return { begin, draw };
}
