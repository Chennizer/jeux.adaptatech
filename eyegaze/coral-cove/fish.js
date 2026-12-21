// The textures use an orthographic left profile. Model each fish as a chain
// of tapered elliptical cross-sections with thinner dorsal and tail fins.
const species = {
  // Source rectangle, horizontal centre of body, height of spine, half-thickness
  clownfish: [24, 149, 476, 282, .38, .52, .123],
  tang: [522, 146, 483, 287, .41, .51, .089],
  butterfly: [12, 588, 473, 343, .58, .52, .079],
  emperor: [515, 605, 502, 330, .42, .47, .099],
  idol: [16, 1066, 477, 388, .35, .56, .065],
  anthias: [495, 1139, 519, 288, .33, .48, .096]
};

function fishPainter(canvas, atlas, ctx) {
  // Devices with WebGL disabled use the same trajectories and gaze feedback.
  function flat(draw) {
    const { id, x, y, size, dir, bank, opacity } = draw;
    const [sx, sy, sw, sh] = species[id];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bank);
    ctx.scale(-dir * size / sw, size / sw);
    ctx.globalAlpha = opacity;
    ctx.drawImage(atlas, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }

  const fallback = { begin() {}, draw: flat };
  try {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
    return gl ? swimMesh(gl, canvas, atlas, flat) : fallback;
  } catch (error) {
    console.warn('Using the 2D fish renderer.', error);
    return fallback;
  }
}

function swimMesh(gl, canvas, atlas, flat) {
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
    uniform vec2 screen;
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
      color = mix(color, vec3(.03,.34,.53), .125 - .1 * active);
      color *= vec3(.97, 1., 1.04) * (1.08 - .19 * height);
      color *= mix(vec3(1.),vec3(.44,.67,.91),night * (1.-.68*active));
      color += vec3(.11,.2,.24) * (sheen + active*.48);
      color += vec3(.12,.047,.0) * lighting.w;
      float alpha = texel.a * lighting.z;
      gl_FragColor = vec4(color * alpha, alpha);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = {};
  for (const key of ['screen', 'rect', 'pose', 'shape', 'swim', 'lighting']) {
    loc[key] = gl.getUniformLocation(program, key);
  }
  const points = [];
  for (let row = 0; row < 18; row++) {
    for (let i = 0; i <= 36; i++) {
      const x = (row % 2 ? 36 - i : i) / 36;
      points.push(x, row / 18, x, (row + 1) / 18);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  const grid = gl.getAttribLocation(program, 'grid');
  gl.enableVertexAttribArray(grid);
  gl.vertexAttribPointer(grid, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // WebGL 1 needs power-of-two dimensions to filter distant scales and fins.
  const texture = document.createElement('canvas');
  texture.width = atlas.width;
  texture.height = 2048;
  texture.getContext('2d').drawImage(atlas, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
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
    const [x,y,w,h,cx,cy,r] = species[f.id];
    gl.uniform4f(loc.rect, x / texture.width, y / texture.height, w / texture.width, h / texture.height);
    gl.uniform4f(loc.shape, cx, cy, r, h / w);
    gl.uniform4f(loc.pose, f.x, f.y, -f.dir * f.size, f.bank);
    gl.uniform4f(loc.swim, f.phase, f.yaw, f.roll, time * .92);
    gl.uniform4f(loc.lighting, light, f.active, f.opacity, warmth);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 2);
  }
  return { begin, draw };
}
