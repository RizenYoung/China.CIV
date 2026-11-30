export function drawCoastFoam(ctx, renderer) {
  if (renderer.camera.scale * renderer.hexGrid.radius < 12) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(244,248,234,.34)';
  ctx.lineWidth = 1 / renderer.camera.scale;
  ctx.stroke(renderer.edges.coast);
  ctx.restore();
}
