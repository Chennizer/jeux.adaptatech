'use strict';

// A position is the fraction of a full turn along the equirectangular photo.
function wrap(turns) {
  return turns - Math.floor(turns);
}

function spherical(photo) {
  return ['spherical', 'equirectangular'].includes(photo.camera_type);
}

// Only the illustrated presets can substitute another viewpoint. A pasted
// link always refers to that exact photograph.
async function selectPanorama(id, place, signal) {
  let photo;
  try {
    photo = await photoGraph(id, {}, signal);
  } catch (error) {
    if (!place || error.message !== 'unavailable') throw error;
  }
  if (photo && spherical(photo)) return photo;
  if (!place) throw new Error('flat');

  const lat = Number(place.lat);
  const lon = Number(place.lon);
  const radius = 200;
  const dy = radius / 111320;
  const dx = dy / Math.cos(lat * Math.PI / 180);
  const params = {
    bbox: [lon - dx, lat - dy, lon + dx, lat + dy].join(','),
    fields: 'id,geometry,camera_type', limit: 100
  };
  let result;
  try {
    result = await graph('images', {...params, is_pano: true}, signal);
  } catch (error) {
    if (error.message !== 'unavailable') throw error;
    result = await graph('images', params, signal);
  }
  let nearest;
  let distance = 1;
  for (const item of result.data) {
    if (!spherical(item) || !item.geometry?.coordinates) continue;
    const [x, y] = item.geometry.coordinates;
    const d = Math.hypot((x - lon) / dx, (y - lat) / dy);
    if (d <= distance) {
      nearest = item;
      distance = d;
    }
  }
  if (!nearest) throw new Error('nearby');
  const candidate = await photoGraph(nearest.id, {}, signal);
  if (!spherical(candidate)) throw new Error('nearby');
  return candidate;
}

async function panoramaImage(url, signal) {
  try {
    return await decodePhoto(url, signal, true);
  } catch (error) {
    if (error.message !== 'missing') throw error;
    // The CDN may permit display but deny texture access.
    return decodePhoto(url, signal, false);
  }
}

// Project a camera ray through each pixel at the current yaw and pitch.
function globe(canvas, image, layout) {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: false});
  if (!gl || (image.videoWidth || image.naturalWidth) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return null;
  const program = gl.createProgram();
  function shader(type, code) {
    const part = gl.createShader(type);
    gl.shaderSource(part, '#version 300 es\n' + code);
    gl.compileShader(part);
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  shader(gl.VERTEX_SHADER, `
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      gl_Position = vec4(p, 0., 1.);
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D photo;
    uniform vec2 halfSize;
    uniform float heading, tilt;
    uniform bool eac;
    out vec4 color;

    // YouTube equi-angular cubemap. The first row holds left/front/right.
    // The second row holds rotated bottom/back/top faces.
    vec2 cubeUV(vec3 ray) {
      vec3 a = abs(ray);
      vec2 face, p;
      if (a.x > a.y && a.x > a.z) {
        face = vec2(ray.x > 0. ? 2. : 0., 0.);
        p = vec2(-sign(ray.x) * ray.z, -ray.y) / a.x;
      } else if (a.y > a.z) {
        face = vec2(ray.y > 0. ? 2. : 0., 1.);
        p = vec2(sign(ray.y) * ray.z, -ray.x) / a.y;
      } else if (ray.z > 0.) {
        face = vec2(1., 0.);
        p = vec2(ray.x, -ray.y) / a.z;
      } else {
        face = vec2(1., 1.);
        p = vec2(ray.y, -ray.x) / a.z;
      }
      vec2 uv = .5 + atan(p) * (2. / 3.14159265359);
      // Two guard pixels at either side and above/below each row.
      vec2 pad = 2. / vec2(textureSize(photo, 0));
      return vec2(pad.x + (uv.x + face.x) * (1. - 2. * pad.x) / 3.,
                  pad.y + uv.y * (.5 - 2. * pad.y) + .5 * face.y);
    }

    void main() {
      vec2 p = (gl_FragCoord.xy - halfSize) / max(halfSize.x, halfSize.y);
      float y = p.y * cos(tilt) + sin(tilt);
      float z = cos(tilt) - p.y * sin(tilt);
      if (eac) {
        float yaw = (heading - .5) * 6.28318530718;
        vec3 ray = vec3(p.x * cos(yaw) + z * sin(yaw), y, z * cos(yaw) - p.x * sin(yaw));
        color = texture(photo, cubeUV(ray));
        return;
      }
      float u = heading + atan(p.x, z) / 6.28318530718;
      float v = .5 - atan(y, length(vec2(p.x, z))) / 3.14159265359;
      color = texture(photo, vec2(u, v));
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  if (gl.getError() !== gl.NO_ERROR) return null;
  const heading = gl.getUniformLocation(program, 'heading');
  const size = gl.getUniformLocation(program, 'halfSize');
  const pitch = gl.getUniformLocation(program, 'tilt');
  gl.uniform1i(gl.getUniformLocation(program, 'eac'), layout === 'eac' ? 1 : 0);
  return {
    update() {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
    },
    draw(x, tilt) {
      gl.uniform1f(pitch, tilt);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width / 2, canvas.height / 2);
      gl.uniform1f(heading, x);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    }
  };
}

// Approximate the projection in narrow strips on devices without WebGL.
// Split the strip crossing the seam instead of clipping the last column.
function strips(canvas, image) {
  const ctx = canvas.getContext('2d', {alpha: false});
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  return {
    // Keep every source strip inside the image, even at the poles.
    maxTilt() {
      return Math.PI / 2 - Math.atan(canvas.height / Math.max(canvas.width, canvas.height));
    },
    draw(x, tilt = 0) {
      const {width, height} = canvas;
      const f = Math.max(width, height) / 2;
      const longitude = offset => Math.atan((offset - width / 2) / f) / (2 * Math.PI);
      for (let i = 0; i < width; i += 4) {
        const col = Math.min(4, width - i);
        const start = longitude(i);
        const sx = wrap(x + start) * w;
        const sw = (longitude(i + col) - start) * w;
        const sh = 2 * h * Math.atan(height / (2 * Math.hypot(f, i - width / 2))) / Math.PI;
        const sy = h * (.5 - tilt / Math.PI) - sh / 2;
        const first = Math.min(sw, w - sx);
        const part = col * first / sw;
        ctx.drawImage(image, sx, sy, first, sh, i, 0, part, height);
        if (first < sw) ctx.drawImage(image, 0, sy, sw - first, sh, i + part, 0, col - part, height);
      }
    },
    dispose() {}
  };
}

function panoramaView(container, x, y, videoLayout) {
  let tilt = Math.PI * (.5 - Math.min(1, Math.max(0, y)));
  let limit;
  let canvas, renderer;
  function resize() {
    const scale = Math.min(devicePixelRatio, 2, 2880 / Math.max(innerWidth, innerHeight));
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    limit = renderer.maxTilt?.() ?? Math.PI / 2;
    tilt = Math.max(-limit, Math.min(limit, tilt));
    renderer.draw(x, tilt);
  }
  function show(image, fallback = false) {
    let next = document.createElement('canvas');
    let projection;
    if ((image.crossOrigin || videoLayout) && !fallback) projection = globe(next, image, videoLayout);
    if (!projection) {
      if (videoLayout) throw new Error('webgl');
      next = document.createElement('canvas');
      projection = strips(next, image);
    } else if (!videoLayout) {
      next.onwebglcontextlost = () => {
        if (canvas === next) show(image, true);
      };
    }
    renderer?.dispose();
    renderer = projection;
    canvas = next;
    resize();
    container.replaceChildren(canvas);
  }
  return {
    show, resize,
    refresh() {
      renderer.update();
      renderer.draw(x, tilt);
    },
    turn(horizontal, vertical = 0) {
      const nextTilt = Math.max(-limit, Math.min(limit, tilt + vertical * Math.PI / 180));
      if (!horizontal && tilt === nextTilt) return;
      tilt = nextTilt;
      x = wrap(x + horizontal / 360);
      renderer.draw(x, tilt);
    },
    dispose() {
      renderer?.dispose();
      canvas = null;
      container.replaceChildren();
    }
  };
}
