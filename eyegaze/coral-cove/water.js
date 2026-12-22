// Only the light moves. The painting, horizon and gaze regions stay fixed.
function waterLight(ctx) {
  const { sin, cos, max } = Math;
  const width = 352, depth = 64;
  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = depth * 3;
  const brush = tile.getContext('2d');
  const map = brush.createImageData(width, tile.height);
  const data = map.data;
  const area = width * depth;

  // Crossing swells of different wavelengths. Cache the spatial part of each
  // wave so we only need two trig calls per wave per frame, at any resolution.
  const waves = [
    [.101, .13, .43], [-.071, .22, .55], [.15, -.079, .36],
    [.048, .34, .67], [.202, .097, .49], [-.16, .28, .59]
  ].map(([kx, ky, speed], i) => {
    const a = new Float32Array(area), b = new Float32Array(area);
    for (let p = 0; p < area; p++) {
      const x = p % width, y = Math.floor(p / width);
      const phase = kx*x + ky*(y + .008*y*y + .00085*(x-width*.56)**2) + 2.3*i;
      a[p] = cos(phase);
      b[p] = sin(phase);
    }
    return { a, b, speed, field:new Float32Array(area) };
  });
  const [a,b,c,d,e,f] = waves.map(w => w.field);
  function ripple(t, night, amber) {
    for (const {a, b, field, speed} of waves) {
      const u = cos(speed * t), v = sin(speed * t);
      for (let p = 0; p < area; p++) field[p] = a[p] * u + b[p] * v;
    }
    const red = 218 + 37*amber - 92*night;
    const green = 255 - 27*amber - 44*night;
    for (let p = 0; p < area; p++) {
      const x = 2 * (p % width) / width - 1, y = Math.floor(p / width) / depth;
      const i = p * 4, j = i + area * 4;
      data[j] = red;
      data[j+1] = green;
      data[j+2] = 255 - 92*amber;
      // Slivers of sky between the crests, foreshortened near the horizon.
      const crest = a[p] + b[p] + .58*c[p] + .86*d[p] + .28*e[p] + .4*f[p];
      const falloff = max(0, 1 - (x - .12)**2 - y*y*y);
      // The backs of the waves reflect deeper water. Keep their contrast low.
      data[i] = crest < 0 ? 5 : red;
      data[i+1] = crest < 0 ? 116 : green;
      data[i+2] = crest < 0 ? 157 : 255 - 92*amber;
      data[i+3] = falloff * (crest < 0 ? 16*max(0,-crest-.25) : 46*max(0,crest-.36)**2);

      // Refracted rays collect where the area of a projected patch of
      // water gets small. Soften the bright folds on the stone.
      const xx = 1 + .31*a[p] + .1*b[p] + .48*c[p] + .36*e[p] + .11*f[p];
      const yy = 1 + .4*a[p] + .43*b[p] + .4*d[p] + .28*f[p];
      const xy = .33*a[p] - .2*b[p] - .23*c[p] + .12*d[p] + .17*e[p] - .18*f[p];
      const areaScale = xx * yy - xy * xy;
      data[j+3] = 92 * max(0, 1 - x*x - (2*y-1)**2) / (1 + 52*areaScale**2);
    }
    // The same small feathered shaft is projected at different angles.
    for (let y = 0; y < depth; y++) {
      for (let x = 0; x < depth; x++) {
        const i = (area * 2 + y*width + x)*4;
        const d = (x/32 - 1) / (.47 + y/120);
        data[i] = red;
        data[i+1] = green;
        data[i+2] = 255 - 86*amber;
        data[i+3] = 255 * max(0, 1 - d*d)**2 * (1-y/depth)**1.3;
      }
    }
    brush.putImageData(map, 0, 0);
  }

  // Each shaft is a little fainter at depth and bends independently as
  // the angle of the surface above it changes.
  const beams = [
    [.26, -.29, .031], [.32, -.27, .012], [.39, -.24, .06],
    [.49, -.16, .028], [.54, -.13, .013], [.61, -.07, .054],
    [.69, .035, .017], [.75, .1, .041], [.81, .18, .016]
  ];
  function surface(w, h, time, night, amber, attention) {
    ripple(time, night, amber);
    ctx.save();
    ctx.scale(w, h);
    const strength = (1 - .53*night) * (1 - .26*attention);
    ctx.globalAlpha = strength * .88;
    ctx.drawImage(tile, 0, 0, width, depth, 0, 0, 1, w < h ? .115 : .195);
    beams.forEach(([x, slope, spread], i) => {
      const drift = sin(.32*time + 1.73*i);
      const slow = cos(.56*time - i*2.17);
      ctx.save();
      ctx.transform(1, 0, slope + .023*drift, 1, x + .009*slow, 0);
      const length = (h > w ? .43 : .68) + .06*slow;
      ctx.globalAlpha = strength * (.19 + .08*slow + .055*drift);
      ctx.drawImage(tile, 0, depth*2, depth, depth, -spread, 0, 2*spread, length);
      ctx.restore();
    });
    ctx.restore();
  }

  function stone(x, floor, scale) {
    ctx.save();
    ctx.globalAlpha *= .74;
    ctx.drawImage(tile, 0, depth, width, depth,
      x - 546*scale, floor - 109*scale, 1092*scale, 160*scale);
    ctx.restore();
  }
  return {surface, stone};
}
