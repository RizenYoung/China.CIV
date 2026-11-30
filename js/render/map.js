import {drawBanners,planBanners,overlaps,serif} from './banners.js';
import {drawTerrainArt} from './art/terrain.js';
import {drawCoastFoam} from './art/water.js';
import {localized,currentLocale} from '../i18n.js';

const corners = Array.from({length:6},(_,i)=>[Math.cos((i*60-90)*Math.PI/180),Math.sin((i*60-90)*Math.PI/180)]);
const GOLD='#ecd08e';
const MARITIME='#ffdd96';
export const transportInk={roads:'#f28b56',rail:'#a0ece4'};
function hex(ctx,x,y,r) {
  ctx.beginPath(); corners.forEach(([dx,dy],i)=>ctx[i?'lineTo':'moveTo'](x+dx*r,y+dy*r)); ctx.closePath();
}
function line(ctx,coords) {
  ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1]);
  ctx.stroke();
}
export class MapRenderer {
  constructor(canvas,world,hexGrid,camera,data) {
    Object.assign(this,{canvas,world,hexGrid,camera,data});
    this.maritime=(data.maritime?.points||[]).map(item=>{
      const decimal=([degree,minute])=>degree+minute/60;
      const p=world.projection.projectToMapKm(decimal(item.lon),decimal(item.lat));
      const label=item.group?'南沙群岛':item.name;
      const traditional=item.group?'南沙群島':item.zh_hant;
      return {...item,x:p.x_map,y:p.y_map,label,
        label_i18n:{'zh-Hans':label,'zh-Hant-CN':traditional,'zh-Hant-TW':traditional,en:item.group?'Nansha Qundao':item.en}};
    });
    this.maritimeHits=[];
    this.maritimeLand=(data.maritimeLand?.rings||[]).map(ring=>ring.flatMap(([lon,lat])=>{
      const p=world.projection.projectToMapKm(lon,lat);
      return [p.x_map,p.y_map];
    }));
    const evidence=data.world.territorial_features?.geometry_evidence;
    this.territorialGeometryAvailable=evidence?.scope==='local_visualization_only' && evidence.redistribution===false;
    if(this.territorialGeometryAvailable){
      this.provinceOutline=new Path2D();
      for(const province of data.world.territorial_features.province_outlines)for(const ring of province.rings){
        this.provinceOutline.moveTo(ring[0],ring[1]);
        for(let i=2;i<ring.length;i+=2)this.provinceOutline.lineTo(ring[i],ring[i+1]);
      }
    }
    this.ctx=canvas.getContext('2d'); this.staticCanvas=document.createElement('canvas');
    this.staticCtx=this.staticCanvas.getContext('2d'); this.staticDirty=true;
    const infra=data.infrastructure;
    this.transport={roads:infra?.roads||[],rail:[...(infra?.rail||[]),...(infra?.rail_unclassified||[])]};
    this.layers={borders:true,banners:true,labels:true,resources:false,ports:false,airports:false,wonders:false,trade:false};
    this.transportPaths={};
    for(const [kind,edges] of Object.entries(this.transport)){
      this.layers[kind]=this.territorialGeometryAvailable && edges.length>0;
      const path=new Path2D();
      for(const [a,b] of edges){
        const p=hexGrid.center(a),q=hexGrid.center(b);
        path.moveTo(p.x,p.y);path.lineTo(q.x,q.y);
      }
      this.transportPaths[kind]=path;
    }
    Object.assign(this.layers,{official:true,dashes:true,markers:true});
    this.layers.maritime=this.maritime.length>0;
    this.land=[];this.edges={country:new Path2D(),province:new Path2D(),city:new Path2D(),coast:new Path2D()};
    const w=data.world, g=hexGrid, r=g.radius;
    for(let i=0;i<g.totalCells;i++) {
      if(!world.isLand(i)) continue;
      this.land.push(i);
      const {x,y,col,row}=g.center(i);
      g.NEIGHBOURS[row&1].forEach(([dx,dy],d)=>{
        const cx=col+dx,cy=row+dy;
        const n=cx>=0&&cx<g.cols&&cy>=0&&cy<g.rows ? cy*g.cols+cx : -1;
        const ext=n<0||w.owner[n]<0;
        if(!ext && (n<i || (w.owner[n]===w.owner[i] && (w.prefecture[n]===w.prefecture[i] || w.prefecture[n]<0 || w.prefecture[i]<0)))) return;
        const side=ext?'country':(w.owner[n]===w.owner[i]?'city':'province');
        const a=corners[(d+1)%6], b=corners[(d+2)%6];
        const stroke=path=>{path.moveTo(x+r*a[0],y+r*a[1]);path.lineTo(x+r*b[0],y+r*b[1]);};
        stroke(this.edges[side]); if(ext && n>=0 && w.water[n]>0) stroke(this.edges.coast);
      });
    }
    this.hoveredCell=-1;this.banners=[];this.siteHits=[];this.reserved=[];
  }
  resizeCanvases(w,h) {
    this.dpr=window.devicePixelRatio||1;
    for(const c of [this.canvas,this.staticCanvas]) {c.width=Math.round(w*this.dpr);c.height=Math.round(h*this.dpr);}
    this.camera.resize(w,h);this.invalidate();
  }
  screen(ctx) {ctx.setTransform(this.dpr,0,0,this.dpr,0,0);}
  map(ctx) {
    const c=this.camera,s=c.scale*this.dpr;
    ctx.setTransform(s,0,0,s,(c.w/2-c.x*c.scale)*this.dpr,(c.h/2-c.y*c.scale)*this.dpr);
  }
  drawStatic() {
    const ctx=this.staticCtx, c=this.camera;
    this.screen(ctx);
    const bg=ctx.createLinearGradient(0,0,c.w,c.h);
    bg.addColorStop(0,'#132c36');bg.addColorStop(.55,'#214751');bg.addColorStop(1,'#183448');
    ctx.fillStyle=bg;ctx.fillRect(0,0,c.w,c.h);
    this.map(ctx);
    const vp=c.view(),g=this.hexGrid;
    this.visible=[];
    for(let r=Math.max(0,Math.floor(vp.y0/g.H)-1);r<Math.min(g.rows,Math.ceil(vp.y1/g.H)+2);r++)
      for(let col=Math.max(0,Math.floor(vp.x0/g.W)-2);col<Math.min(g.cols,Math.ceil(vp.x1/g.W)+2);col++) this.visible.push(r*g.cols+col);
    this.drawWater(ctx); this.drawGraticule(ctx);
    this.drawLand(ctx);
    if(c.scale*g.radius>11) this.drawGrid(ctx);
    if(!this.world.currentLens) {this.drawRelief(ctx);this.drawCropland(ctx);drawTerrainArt(ctx,this);}
    this.drawRiversBorders(ctx);
    this.drawTerritorialFeatures(ctx);
    if(this.layers.maritime&&c.scale>=c.fitScale*2.3){
      ctx.strokeStyle='#e6cb94';ctx.lineWidth=1/c.scale;
      for(const ring of this.maritimeLand)line(ctx,ring);
    }
    for(const kind of ['roads','rail']) if(this.layers[kind]) {
      const rail=kind==='rail',dash=Math.min(5/c.scale,g.W/2);
      ctx.setLineDash(rail?[dash,dash*.75]:[]);
      ctx.strokeStyle=rail?'#213e43':'#57372b';ctx.lineWidth=(rail?3:3.5)/c.scale;
      ctx.stroke(this.transportPaths[kind]);
      ctx.strokeStyle=transportInk[kind];ctx.lineWidth=(rail?1.6:2.1)/c.scale;
      ctx.stroke(this.transportPaths[kind]);
    }
    ctx.setLineDash([]);this.screen(ctx);this.drawCities(ctx);
    this.siteHits=[];
    for(const [key,icon,color,list] of [['ports','⚓','#90c5cc',this.data.infrastructure?.ports],['airports','✈','#f1cf88',this.data.infrastructure?.airports],['wonders','◆','#ffdfa0',this.data.wonders?.wonders]]) {
      if(this.layers[key]) this.drawSites(ctx,key,icon,color,list);
    }
    this.drawFog(ctx);
    this.app?.api?.drawStaticLayers(ctx);
    if(this.layers.resources) this.drawSites(ctx,'resources','ϟ','#ecc77b',this.data.resources.items);
    if(this.layers.trade) {
      this.map(ctx);ctx.strokeStyle='#e4c27c';ctx.lineWidth=2/c.scale;
      for(const route of this.data.trade?.routes||[]) if(route.path?.length>1) line(ctx,route.path.flatMap(i=>{const p=g.center(i);return [p.x,p.y];}));
      const trade=this.data.trade;
      if(trade?.flows?.length){
        const locations=new Map(trade.zones.map(z=>{
          const members=this.data.provinces.filter(p=>z.provinces.includes(p.code));
          return [z.id,members.reduce((a,p)=>[a[0]+p.label.x/members.length,a[1]+p.label.y/members.length],[0,0])];
        }));
        this.screen(ctx);
        for(const f of trade.flows){
          const [ax,ay]=c.toScreen(...locations.get(f.a)),[bx,by]=c.toScreen(...locations.get(f.b));
          const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);if(!len)continue;
          const mx=(ax+bx)/2-dy*.12,my=(ay+by)/2+dx*.12;
          ctx.lineWidth=Math.max(1,Math.min(5,Math.sqrt(f.value_cny_billion)/12));ctx.beginPath();
          ctx.moveTo(ax,ay);ctx.quadraticCurveTo(mx,my,bx,by);ctx.stroke();
          const px=(ax+2*mx+bx)/4,py=(ay+2*my+by)/4;
          ctx.beginPath();ctx.moveTo(px-7*dx/len-4*dy/len,py-7*dy/len+4*dx/len);
          ctx.lineTo(px,py);ctx.lineTo(px-7*dx/len+4*dy/len,py-7*dy/len-4*dx/len);ctx.stroke();
        }
      }
      this.screen(ctx);
    }
    this.staticDirty=false;
  }
  drawWater(ctx) {
    const w=this.data.world,r=this.hexGrid.radius;
    const water=ctx.createLinearGradient(0,0,w.width,w.height);
    water.addColorStop(0,'#355969');water.addColorStop(.55,'#356375');water.addColorStop(1,'#1a3a52');
    // Fade the source grid at its exterior edge so the surrounding atlas is continuous.
    for(const i of this.visible) {
      if(this.world.isLand(i)) continue;
      const {x,y,row,col}=this.hexGrid.center(i);
      const shore=w.water[i]===2,lake=w.water[i]===3;
      if(!shore && !lake && w.owner[i]!==-2) continue;
      const edge=Math.min(row+1,col+1,this.hexGrid.rows-row,this.hexGrid.cols-col);
      ctx.globalAlpha=Math.min(1,edge/9)*(shore ? .48 : .40);
      ctx.fillStyle=shore||lake ? water : '#344c48';
      hex(ctx,x,y,r+0.6);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  drawGraticule(ctx) {
    if(this.hexGrid.cols<20) return;
    const c=this.camera,p=this.world.projection;
    ctx.strokeStyle='rgba(174,193,176,.14)';ctx.lineWidth=.7/c.scale;
    const plot=(range,point)=>{const path=[];for(let i=range[0];i<=range[1];i+=2){const q=p.projectToMapKm(...point(i));path.push(q.x_map,q.y_map);}line(ctx,path);};
    for(let lon=35;lon<=175;lon+=5) plot([-5,75],lat=>[lon,lat]);
    for(let lat=0;lat<=70;lat+=5) plot([35,175],lon=>[lon,lat]);
  }
  drawLand(ctx) {
    const {world,hexGrid:g,camera}=this;
    const cells=this.visible || Array.from({length:g.totalCells},(_,i)=>i);
    for(const i of cells) {
      if(!world.isLand(i)) continue;
      const {x,y}=g.center(i),r=g.radius,v=world.currentLens?.values[i];
      const missing=!!world.currentLens && v==null;
      const highlight=this.hoverBand||this.band;
      const outside=highlight && !missing && (v<highlight[0] || v>highlight[1]);
      hex(ctx,x,y,r);ctx.fillStyle=missing?'#505658':outside?'#495c5b':world.getCellColor(i);ctx.fill();
      if(missing) {
        ctx.save();ctx.clip();ctx.strokeStyle='#333a3d';ctx.lineWidth=1.15/camera.scale;
        const step=6/camera.scale, base=Math.floor((x+y-2*r)/step)*step;
        ctx.beginPath();
        for(let k=base;k<=x+y+2*r;k+=step){ctx.moveTo(x-r,k-x+r);ctx.lineTo(x+r,k-x-r);}
        ctx.stroke();ctx.restore();
      }
    }
  }
  drawGrid(ctx) {
    ctx.lineWidth=.55/this.camera.scale;ctx.strokeStyle='rgba(24,39,34,.32)';
    for(const i of this.visible) if(this.world.isLand(i)){const {x,y}=this.hexGrid.center(i);hex(ctx,x,y,this.hexGrid.radius);ctx.stroke();}
  }
  drawRelief(ctx) {
    const w=this.data.world, r=this.hexGrid.radius;
    for(const i of this.visible) {
      if(!this.world.isLand(i)) continue;
      const elevation=w.elev[i], relief=w.relief[i],{x,y}=this.hexGrid.center(i);
      if(elevation>2000 && relief>=2) {
        const nearby=this.hexGrid.neighbors(i).map(n=>w.elev[n]).filter(Number.isFinite);
        const localRange=Math.max(elevation,...nearby)-Math.min(elevation,...nearby);
        if(localRange<450 || (this.camera.scale*r<9 && nearby.filter(h=>h>elevation).length>=3))continue;
        const h=r*Math.min(1.12,.3+localRange/2300),base=y+h*.55;
        const summit=x+r*((elevation%17)/50-.2);
        ctx.beginPath();ctx.moveTo(x-r*.7,base);ctx.lineTo(summit,base-h);ctx.lineTo(x+r*.67,base);ctx.fillStyle='#4c6555';ctx.fill();
        ctx.beginPath();ctx.moveTo(x-r*.7,base);ctx.lineTo(summit,base-h);ctx.lineTo(summit+r*.05,base-h*.46);ctx.fillStyle=elevation>4800?'#ced5bd':'#a2b58b';ctx.fill();
      } else if(this.camera.scale*r>10 && [1,2,3].includes(w.cover[i])) {
        ctx.fillStyle='#224f42';for(const dx of [-7,5]){ctx.beginPath();ctx.moveTo(x+dx-4,y+4);ctx.lineTo(x+dx,y-7);ctx.lineTo(x+dx+4,y+4);ctx.fill();}
      }
    }
  }
  drawCropland(ctx) {
    if(this.camera.scale*this.hexGrid.radius<15)return;
    const w=this.data.world;
    for(const i of this.visible) {
      if(!this.world.isLand(i) || w.cover[i]!==7)continue;
      const {x,y}=this.hexGrid.center(i);
      ctx.fillStyle='rgba(89,96,53,.5)';ctx.fillRect(x-11,y-5,9,5);ctx.fillRect(x+1,y-5,8,5);
      ctx.fillStyle='rgba(221,193,110,.65)';ctx.fillRect(x-11,y+2,14,4);
    }
  }
  drawRiversBorders(ctx) {
    const c=this.camera;
    ctx.lineJoin='round';
    for(const river of this.data.world.rivers) {
      const pts=river.pts;if(pts.length<4) continue;
      const grad=ctx.createLinearGradient(pts[0],pts[1],pts.at(-2),pts.at(-1));
      grad.addColorStop(0,'rgba(67,121,156,.70)');grad.addColorStop(1,'rgba(75,154,145,.75)');
      ctx.strokeStyle=grad;ctx.lineWidth=(river.rank<=3?1.35:.72)/c.scale;line(ctx,pts);
    }
    const stroke=(name,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width/c.scale;ctx.stroke(this.edges[name]);};
    stroke('coast','rgba(153,207,205,.38)',4.2);
    drawCoastFoam(ctx,this);
    if(this.layers.borders){stroke('city','rgba(65,56,40,.46)',.65);stroke('province','#c9a45c',1.18);}
    const boundaries=this.data.world.public_boundaries;
    if(boundaries){
      ctx.strokeStyle='rgba(160,171,158,.47)';ctx.lineWidth=.8/c.scale;
      for(const route of boundaries.neighbors) line(ctx,route);
      ctx.strokeStyle=GOLD;ctx.lineWidth=1.2/c.scale;
      for(const ring of boundaries.land_rings) line(ctx,ring);
    }else stroke('country',GOLD,1.65);
  }
  drawTerritorialFeatures(ctx) {
    if(!this.territorialGeometryAvailable)return;
    const features=this.data.world.territorial_features;
    this.map(ctx);
    if(this.layers.official && this.camera.scale>this.camera.fitScale*1.4){
      ctx.strokeStyle='#ebe1ba';ctx.lineWidth=.9/this.camera.scale;ctx.stroke(this.provinceOutline);
    }
    ctx.strokeStyle=GOLD;ctx.lineWidth=1.75/this.camera.scale;
    if(this.layers.dashes)for(const segment of features.dash_lines)line(ctx,segment);
    ctx.setLineDash([]);
    if(this.layers.official && this.camera.scale>this.camera.fitScale*1.4){
      ctx.strokeStyle='#eedbac';ctx.lineWidth=1/this.camera.scale;
      for(const part of features.administrative_parts)for(const ring of part.rings)line(ctx,ring);
    }
    ctx.fillStyle=GOLD;ctx.font=`${9/this.camera.scale}px sans-serif`;ctx.textAlign='left';
    if(this.layers.markers)for(const marker of features.maritime_markers) {
      const name=marker.name_i18n?.[currentLocale()]||marker.name;
      ctx.fillRect(marker.x-1.5/this.camera.scale,marker.y-1.5/this.camera.scale,3/this.camera.scale,3/this.camera.scale);
      if(this.camera.scale*this.hexGrid.radius>=(marker.min_rpx||25))ctx.fillText(name,marker.x+4/this.camera.scale,marker.y);
    }
  }
  territoryAt(x,y){
    if(!this.territorialGeometryAvailable)return;
    const f=this.data.world.territorial_features,r=6/this.camera.scale;
    if(this.layers.markers){
      const marker=f.maritime_markers.find(m=>Math.hypot(m.x-x,m.y-y)<=r);
      if(marker)return {key:'territory',item:marker};
    }
    if(this.layers.dashes)for(const a of f.dash_lines){
      for(let i=2;i<a.length;i+=2){
        const dx=a[i]-a[i-2],dy=a[i+1]-a[i-1];
        const k=Math.max(0,Math.min(1,((x-a[i-2])*dx+(y-a[i-1])*dy)/(dx*dx+dy*dy)));
        if(Math.hypot(x-a[i-2]-k*dx,y-a[i-1]-k*dy)<=r)return {key:'territory',item:{name_i18n:f.i18n_labels.ten_dash_line}};
      }
    }
    if(this.layers.official && this.camera.scale>this.camera.fitScale*1.4){
      const ctx=this.staticCtx;
      ctx.save();ctx.resetTransform();ctx.lineWidth=2*r;
      const nearBorder=ctx.isPointInStroke(this.provinceOutline,x,y);
      ctx.restore();
      if(nearBorder)return {key:'territory',item:{name_i18n:f.i18n_labels.provincial_border}};
    }
  }
  drawCities(ctx) {
    const c=this.camera,zoom=c.scale/c.fitScale;
    for(const city of this.data.cities) {
      const [x,y]=c.toScreen(city.x,city.y);
      if(x<0||x>c.w||y<0||y>c.h) continue;
      const large=city.population>5e6,medium=city.population>=1e6;
      if(zoom<1.6 && !city.provincial_capital && !city.capital && !large) {
        ctx.fillStyle='#bda578';ctx.fillRect(x-1,y-1,2,2);continue;
      }
      ctx.save();ctx.translate(x,y);const size=Math.min(1.65,zoom*.60)*(large?1.3:medium?1:.72);
      ctx.scale(size,size);ctx.fillStyle='#26382e';ctx.fillRect(-8,-2,17,4);
      if(city.capital&&city.id==='110000'){
        ctx.fillStyle='#b74335';ctx.fillRect(-7,-12,14,10);ctx.fillRect(-9,-14,18,2);
        ctx.fillStyle='#f3d78f';ctx.fillRect(-9,-16,18,2);ctx.fillRect(-1,-19,3,3);
      }
      for(const [dx,h] of [[-7,5],[-2,10],[4,7]]) {
        ctx.fillStyle=large?'#92553c':'#a88851';ctx.fillRect(dx,-h,4,h);
        ctx.fillStyle='#f2d49a';ctx.fillRect(dx-1,-h,6,1.5);ctx.fillRect(dx+1,-h+3,1,2);
      }
      ctx.restore();
      const cityIndex=this.data.world.prefectures.findIndex(prefecture=>prefecture.code===city.id);
      if(large&&cityIndex>=0){
        const same=this.hexGrid.neighbors(city.cell).filter(cell=>this.data.world.prefecture[cell]===cityIndex);
        if(same.length>=3){ctx.globalAlpha=.3;ctx.fillStyle='#c4b59a';for(const cell of same){const p=this.hexGrid.center(cell);const [sx,sy]=c.toScreen(p.x,p.y);ctx.fillRect(sx-2,sy-2,4,4);}ctx.globalAlpha=1;}
      }
    }
  }
  drawSites(ctx,key,icon,color,list=[]) {
    const c=this.camera;ctx.textAlign='center';ctx.font='bold 12px "Segoe UI Symbol","Microsoft YaHei",sans-serif';
    for(const item of list) {
      const [x,y]=c.toScreen(item.x,item.y);
      if(x<0||y<0||x>c.w||y>c.h) continue;
      ctx.fillStyle='#18333b';ctx.strokeStyle=color;ctx.lineWidth=1;ctx.fillRect(x-6,y-6,12,12);ctx.strokeRect(x-6.5,y-6.5,13,13);
      ctx.fillStyle=color;
      const type=key==='resources'?this.data.resources.types.find(t=>t.id===item.type):null;
      const plant=type?.category==='energy'?(type.id.includes('coal')||type.id.includes('fire')?'▥':type.id.includes('hydro')?'╧':type.id.includes('nuclear')?'☢':type.id.includes('wind')?'✣':'▦'):null;
      const wonder=key==='wonders'?({'文明古迹':'◆','山河名胜':'△','大国重器':'⚙','科教重地':'✣','人文与工业遗产':'▤'}[item.kind]||icon):null;
      ctx.fillText(plant||wonder||(type&&type.category!=='energy'?type.emoji||'◆':icon),x,y+4);
      this.siteHits.push({x,y,item,key});
    }
  }
  drawFog(ctx) {
    const {w,h}=this.camera;
    for(const [x0,y0,x1,y1] of [[0,0,72,0],[w,0,w-72,0],[0,0,0,68],[0,h,0,h-68]]) {
      const g=ctx.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'rgba(10,27,41,.55)');g.addColorStop(1,'rgba(10,27,41,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
  }
  drawLabels(ctx,occupied) {
    const c=this.camera;
    for(const p of this.data.provinces) {
      if(!p.label) continue;
      const [x,y]=c.toScreen(p.label.x,p.label.y);
      const fullName=localized(p);
      const name=fullName.replace(/(?:特[別别]行政[區区]|(?:維吾爾|维吾尔|[壯壮]族|回族)?自治[區区]|省|市|\s+(?:Autonomous Region|Province|Municipality|SAR))$/i,'').trim();
      ctx.font=currentLocale()==='en'?'600 12px "Segoe UI",sans-serif':'bold 17px '+serif;
      const width=ctx.measureText(name).width, box={x:x-width/2-3,y:y-13,w:width+6,h:22};
      if(x<0||x>c.w||y<0||y>c.h||occupied.some(b=>overlaps(box,b)))continue;
      occupied.push(box);ctx.save();ctx.translate(x,y);ctx.rotate(-.10);ctx.textAlign='center';
      ctx.strokeStyle='rgba(24,46,42,.87)';ctx.lineWidth=3;ctx.strokeText(name,0,0);ctx.fillStyle=GOLD;ctx.fillText(name,0,0);ctx.restore();
    }
  }
  drawOverlay(ctx) {
    const c=this.camera;this.map(ctx);
    const focus=this.selectedCity;
    if(focus) {
      ctx.fillStyle='rgba(248,207,105,.23)';
      for(const i of focus.anchor_footprint_only?[]:focus.footprint||[]){const {x,y}=this.hexGrid.center(i);hex(ctx,x,y,this.hexGrid.radius);ctx.fill();}
      ctx.strokeStyle='#fff4bc';ctx.lineWidth=2.5/c.scale;
      ctx.beginPath();ctx.arc(focus.x,focus.y,10/c.scale,0,Math.PI*2);ctx.stroke();
    }
    const highlight=typeof this.app?.highlight==='string'?this.app.cities.get(this.app.highlight):this.app?.highlight;
    if(highlight&&(highlight.x!==undefined||highlight.cell!==undefined)){
      const point=highlight.cell!==undefined?this.hexGrid.center(highlight.cell):highlight;
      ctx.strokeStyle='#f7dc94';ctx.lineWidth=3/c.scale;ctx.beginPath();ctx.arc(point.x,point.y,13/c.scale,0,Math.PI*2);ctx.stroke();
    }
    if(this.hoveredCell>=0) {const {x,y}=this.hexGrid.center(this.hoveredCell);hex(ctx,x,y,this.hexGrid.radius);ctx.strokeStyle='#fff2bc';ctx.lineWidth=1.7/c.scale;ctx.stroke();}
    this.screen(ctx);
    this.banners=planBanners(ctx,this,this.reserved);
    if(this.layers.labels){
      const occupied=[...this.banners,...this.reserved];
      this.drawLabels(ctx,occupied);
      ctx.font='11px sans-serif';ctx.fillStyle='#acb7ad';ctx.textAlign='center';
      for(const label of this.data.world.public_boundaries?.labels||[]){
        const [x,y]=this.camera.toScreen(label.x,label.y),name=localized(label);
        const w=ctx.measureText(name).width;
        if(x>w/2&&x<this.camera.w-w/2&&y>12&&y<this.camera.h&&
           !occupied.some(r=>overlaps({x:x-w/2,y:y-10,w,h:12},r))) ctx.fillText(name,x,y);
      }
    }
    drawBanners(ctx,this.banners);
    this.drawMaritime(ctx);
    this.app?.api?.drawOverlays(ctx);
  }
  drawMaritime(ctx){
    this.maritimeHits=[];
    if(!this.layers.maritime)return;
    const c=this.camera,detail=c.scale>=c.fitScale*2.3;
    const occupied=[...this.reserved,...this.banners];
    ctx.save();ctx.font='600 11px sans-serif';ctx.textBaseline='middle';
    for(const marker of this.maritime){
      if(!marker.overview&&!detail)continue;
      const [x,y]=c.toScreen(marker.x,marker.y);
      if(x<3||x>c.w-3||y<3||y>c.h-3)continue;
      this.maritimeHits.push({x,y,item:marker,key:'maritime'});
      const size=marker.overview?4:2.5;
      ctx.beginPath();
      ctx.moveTo(x,y-size);ctx.lineTo(x+size,y);ctx.lineTo(x,y+size);ctx.lineTo(x-size,y);ctx.closePath();
      ctx.fillStyle=marker.baseline?'#18333b':MARITIME;ctx.fill();
      ctx.strokeStyle=marker.baseline?MARITIME:'#18333b';ctx.lineWidth=1;ctx.stroke();
      const label=localized(marker,'label'),w=ctx.measureText(label).width+4;
      const candidates=[{x:x+8,y:y-7,w,h:14},{x:x-8-w,y:y-7,w,h:14}];
      const box=candidates.find(b=>b.x>=0&&b.x+b.w<=c.w&&!occupied.some(r=>overlaps(b,r)));
      if(!box)continue;
      ctx.fillStyle='#1c3941';ctx.fillRect(box.x,box.y,box.w,box.h);
      ctx.fillStyle=MARITIME;ctx.textAlign='left';ctx.fillText(label,box.x+2,y);
      occupied.push(box);
    }
    ctx.restore();
  }
  render() {
    if(this.staticDirty)this.drawStatic();
    const ctx=this.ctx;ctx.resetTransform();ctx.drawImage(this.staticCanvas,0,0);
    this.drawOverlay(ctx);
  }
  invalidate(){this.staticDirty=true;}
}
export default MapRenderer;
