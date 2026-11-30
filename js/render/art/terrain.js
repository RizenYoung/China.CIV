import { atLeast, lodFor } from './lod.js';
import { bucketPx, deviceScale, drawSprite, getSprite } from './sprites.js';

const TREE_COLORS = {
  1: ['#244c3c', '#477456'], 2: ['#1b4937', '#4c835a'], 3: ['#315844', '#6a8554'], 4: ['#426946', '#76905a']
};

function treeSprite(ctx, cover, upx) {
  return getSprite(`forest-${cover}`, upx, { x0: -0.55, y0: -0.65, x1: 0.55, y1: 0.55 }, (g) => {
    const [shadow, leaf] = TREE_COLORS[cover] || TREE_COLORS[2];
    g.fillStyle = shadow;
    g.fillRect(-0.42, 0.12, 0.84, 0.18);
    g.fillStyle = leaf;
    g.fillRect(-0.35, -0.2, 0.7, 0.38);
    g.fillRect(-0.23, -0.42, 0.46, 0.28);
    g.fillRect(-0.1, -0.59, 0.2, 0.2);
    g.fillStyle = '#b4a66b';
    g.fillRect(-0.07, 0.3, 0.14, 0.22);
  });
}

export function drawTerrainArt(ctx, renderer) {
  const { world, hexGrid, camera } = renderer;
  if (world.currentLens) return;
  const radiusPx = hexGrid.radius * camera.scale;
  const lod = lodFor(radiusPx);
  if (!atLeast(lod, 'mid')) return;
  const upx = bucketPx(deviceScale(ctx) * hexGrid.radius);

  for (const cell of renderer.visible) {
    if (!world.isLand(cell)) continue;
    const { x, y } = hexGrid.center(cell);
    const cover = world.world.cover[cell];
    if ([1, 2, 3, 4].includes(cover)) {
      drawSprite(ctx, treeSprite(ctx, cover, upx), x, y, hexGrid.radius * 0.72);
    }
    if (cover === 7 && atLeast(lod, 'near')) {
      ctx.fillStyle = 'rgba(225,199,126,.55)';
      for (const dy of [-6, 0, 6]) ctx.fillRect(x - 9, y + dy, 18, 1.5);
      ctx.fillStyle = 'rgba(51,77,47,.55)';
      for (const dx of [-6, 0, 6]) ctx.fillRect(x + dx, y - 8, 1.25, 16);
    }
  }
}
