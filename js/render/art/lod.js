export const LOD = Object.freeze({ FAR: 'far', MID: 'mid', NEAR: 'near', CLOSE: 'close' });
export const LOD_ORDER = [LOD.FAR, LOD.MID, LOD.NEAR, LOD.CLOSE];
export const LOD_MIN_RPX = { far: 0, mid: 10, near: 22, close: 44 };

export function lodFor(radiusPx) {
  return radiusPx < 10 ? LOD.FAR : radiusPx < 22 ? LOD.MID : radiusPx < 44 ? LOD.NEAR : LOD.CLOSE;
}

export function atLeast(lod, minimum) {
  return LOD_ORDER.indexOf(lod) >= LOD_ORDER.indexOf(minimum);
}

export function hexAt(ctx, x, y, radius, scale = 1) {
  for (let k = 0; k < 6; k++) {
    const angle = (k * 60 - 90) * Math.PI / 180;
    const px = x + radius * scale * Math.cos(angle);
    const py = y + radius * scale * Math.sin(angle);
    k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
