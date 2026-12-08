export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function disc(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  disc(ctx, x, y, radius, gradient);
}

export function fillPath(ctx, path, color) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(path));
}

export function distantPine(ctx, x, bottom, height, width, color) {
  const y = bottom - height;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width * .54, y + height * .51);
  ctx.lineTo(x + width * .28, y + height * .45);
  ctx.lineTo(x + width * .79, y + height * .76);
  ctx.lineTo(x + width * .49, y + height * .70);
  ctx.lineTo(x + width, bottom);
  ctx.lineTo(x - width, bottom);
  ctx.lineTo(x - width * .49, y + height * .70);
  ctx.lineTo(x - width * .79, y + height * .76);
  ctx.lineTo(x - width * .28, y + height * .45);
  ctx.lineTo(x - width * .54, y + height * .51);
  ctx.closePath();
  ctx.fill();
}
