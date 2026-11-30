import {metric} from '../format.js';
import {localized,currentLocale} from '../i18n.js';

export const GAP_X = 8, GAP_Y = 4;
export const serif = '"Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif';
export function overlaps(a,b,gx=GAP_X,gy=GAP_Y) {
  return a.x < b.x+b.w+gx && a.x+a.w+gx > b.x && a.y < b.y+b.h+gy && a.y+a.h+gy > b.y;
}

// Original greedy priority: selection, hover, then the population-sorted city file.
export function planBanners(ctx, renderer, reserved) {
  const {data,camera,selectedCity,hoverCity,layers} = renderer;
  if (!layers.banners) return [];
  const result=[], occupied=reserved.slice();
  for (const city of new Set([selectedCity,hoverCity,...data.cities])) {
    if (!city) continue;
    const [sx,sy]=camera.toScreen(city.x,city.y);
    if (sx<0 || sy<0 || sx>camera.w || sy>camera.h) continue;
    const expanded=city===selectedCity || city===hoverCity;
    ctx.font=currentLocale()==='en'?'600 12px "Segoe UI",sans-serif':'bold 13px '+serif;
    let name=localized(city);
    const maxName=currentLocale()==='en'?155:210;
    while(name.length>3&&ctx.measureText(name).width>maxName)name=name.slice(0,-2)+'…';
    const title=(city.capital?'★ ':'')+name;
    const yields=expanded ? data.nation.yields.map(y=>(y.short_label_i18n?.[currentLocale()]||y.label)+' '+metric(city.yields?.[y.key],y)) : [];
    const h=expanded?50:23;
    let w=ctx.measureText(title).width+26;
    if (expanded) {
      ctx.font=currentLocale()==='en'?'10px "Segoe UI",sans-serif':'11px "Microsoft YaHei",sans-serif';
      w=Math.max(w,ctx.measureText(yields.join('  ·  ')).width+20);
    }
    const x=Math.max(5,Math.min(sx-w/2,camera.w-w-5));
    const y=sy-h-8<4 ? sy+8 : sy-h-8;
    const box={x,y,w,h,sx,sy,title,city,yields};
    if (occupied.some(other=>overlaps(box,other))) continue;
    result.push(box); occupied.push(box);
    if (result.length===13) break;
  }
  return result;
}

export function drawBanners(ctx,boxes) {
  for (const b of boxes) {
    const {x,y,w,h,city}=b;
    const grad=ctx.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,'#35483e'); grad.addColorStop(1,'#142c2c');
    ctx.fillStyle=grad; ctx.strokeStyle=city.capital?'#ffde97':'#bca478'; ctx.lineWidth=1;
    ctx.fillRect(x,y,w,h); ctx.strokeRect(x+.5,y+.5,w-1,h-1);
    ctx.fillStyle=city.capital?'#bb6747':'#947746'; ctx.fillRect(x+3,y+3,3,h-6);
    ctx.fillStyle='#f6e8bf';ctx.font=currentLocale()==='en'?'600 12px "Segoe UI",sans-serif':'bold 13px '+serif;ctx.textAlign='center';
    ctx.fillText(b.title,x+w/2+2,y+16);
    if (b.yields.length) {
      ctx.fillStyle='#6f7259';ctx.fillRect(x+7,y+23,w-14,1);
      ctx.fillStyle='#eedbaa';ctx.font=currentLocale()==='en'?'10px "Segoe UI",sans-serif':'11px "Microsoft YaHei",sans-serif';
      ctx.fillText(b.yields.join('  ·  '),x+w/2,y+41);
    }
    ctx.beginPath();ctx.moveTo(b.sx-3,y+h);ctx.lineTo(b.sx+3,y+h);ctx.lineTo(b.sx,b.sy-3);
    ctx.fillStyle='#c3a56f';ctx.fill();
  }
}
