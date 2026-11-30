import { currentLocale, localized, t } from '../i18n.js';

export async function createSnapshot(app) {
  const output = document.createElement('canvas');
  output.width = 2400;
  output.height = 1260;
  const ctx = output.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#142c32';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = '#f0d590';
  ctx.font = '600 26px "Noto Serif SC", "Segoe UI", serif';
  ctx.fillText(t('app_title'), 38, 42);
  ctx.font = '14px "Segoe UI", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#d8d9c8';
  ctx.fillText(document.querySelector('#map-title').textContent, 40, 68);
  if(app.dataLoader.isPublicAtlas||app.dataLoader.isDevMode||app.renderer.territorialGeometryAvailable){
    ctx.textAlign='right';
    ctx.fillText(t(app.dataLoader.isPublicAtlas?'atlas_public_boundary':app.dataLoader.isDevMode?'atlas_sample':'territory_local'),1160,68);
    ctx.textAlign='left';
  }
  const image = await createImageBitmap(app.canvas);
  const scale = Math.min(1120 / image.width, 505 / image.height);
  const width = image.width * scale, height = image.height * scale;
  ctx.drawImage(image, 40 + (1120 - width) / 2, 88 + (505 - height) / 2, width, height);
  ctx.font = '12px "Segoe UI", "Microsoft YaHei", sans-serif';
  const coverNames=['cover_forest','cover_grass','cover_crop','cover_barren','cover_ice','cover_water'];
  const coverIds=[2,5,7,10,11,0];
  let x=40;
  for(let index=0;index<coverIds.length;index++){
    const name=t(coverNames[index]);
    ctx.fillStyle=app.data.world.tables.cover[coverIds[index]].color;ctx.fillRect(x,605,10,10);
    ctx.fillStyle='#d8d9c8';ctx.fillText(name,x+15,614);x+=25+ctx.measureText(name).width;
  }
  ctx.fillStyle='#ecd08e';
  ctx.fillText(app.world.currentLens?localized(app.world.currentLens,'name'):t('terrain_map'), 820, 614);
  image.close();
  return output;
}

export async function downloadSnapshot(app) {
  const canvas = await createSnapshot(app);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `China-CIV-${currentLocale()}-map.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
