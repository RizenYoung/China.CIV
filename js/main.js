import {loadData,dataLoader} from './data-loader.js';
import {HexGrid} from './hex.js';
import {World,MapProjection} from './world.js';
import {Camera} from './camera.js';
import {MapRenderer,transportInk} from './render/map.js';
import {Lenses} from './ui/lenses.js';
import {Explorer} from './ui/explorer.js';
import {CityPanel} from './ui/cityPanel.js';
import {Tooltip} from './ui/tooltip.js';
import {Pedia} from './ui/pedia.js';
import {TopBar} from './ui/topbar.js';
import {ProvincePanel} from './ui/provincePanel.js';
import {YieldReport} from './ui/yieldReport.js';
import {Advisors} from './ext/advisors.js';
import {Minimap} from './ui/minimap.js';
import {createAppApi} from './app/api.js';
import {readInitialUrl} from './app/urlstate.js';
import {clearSprites} from './render/sprites.js';
import {loadMessages,localeFromUrl,localized,setLocale,t} from './i18n.js';
import {downloadSnapshot} from './render/snapshot.js';

const $=id=>document.getElementById(id);
export class ChinaCivApp {
  async init(){
    await loadMessages();this.locale=setLocale(localeFromUrl());
    this.data=await loadData();const w=this.data.world,g=w.grid;
    this.dataLoader=dataLoader;
    this.canvas=$('map');this.hexGrid=new HexGrid(g.cols,g.rows,g.radius);
    this.world=new World(w,this.hexGrid,new MapProjection(w.projection,g));
    this.cities=new Map(this.data.cities.map(c=>[c.id,c]));
    this.provinces=new Map(this.data.provinces.map(p=>[p.code,p]));
    this.camera=new Camera(w.width,w.height);
    this.renderer=new MapRenderer(this.canvas,this.world,this.hexGrid,this.camera,this.data);
    for(const marker of this.renderer.maritime)
      this.camera.worldH=Math.max(this.camera.worldH,marker.y);
    this.renderer.app=this;
    this.lenses=new Lenses(this);this.cityPanel=new CityPanel(this);this.explorer=new Explorer(this);
    this.provincePanel=new ProvincePanel(this);this.yieldReport=new YieldReport(this);this.advisors=new Advisors(this);
    this.tooltip=new Tooltip(this);this.pedia=new Pedia(this);this.topbar=new TopBar(this);
    this.api=createAppApi(this);
    for(const name of ['registerStaticLayer','registerOverlay','registerMode','loadData','setHighlight'])this[name]=this.api[name];
    this.ui=this.api.ui;this.minimap=new Minimap(this);
    this.resize();this.setupControls();this.mapEvents();this.setLens('');readInitialUrl(this);
    this.renderLocaleUI();
    this.draw(true);window.addEventListener('resize',()=>this.resize());
    this.isInitialized=true;
  }
  resize(){
    const {width,height}=this.canvas.getBoundingClientRect();this.renderer.resizeCanvases(width,height);this.fit();
  }
  fit(){
    const g=this.hexGrid,c=this.camera;
    const xs=[],ys=[];for(const i of this.renderer.land){const p=g.center(i);xs.push(p.x);ys.push(p.y);}
    for(const ring of this.data.world.public_boundaries?.land_rings||[]){
      for(let i=0;i<ring.length;i+=2){xs.push(ring[i]);ys.push(ring[i+1]);}
    }
    if(this.renderer.territorialGeometryAvailable)for(const line of this.data.world.territorial_features.dash_lines){
      for(let i=0;i<line.length;i+=2){xs.push(line[i]);ys.push(line[i+1]);}
    }
    c.fit(Math.min(...xs)-g.W/2,Math.min(...ys)-g.radius,Math.max(...xs)+g.W/2,Math.max(...ys)+g.radius,Math.min(c.w,c.h)*.04);
    this.draw(true);
  }
  draw(staticDirty=false){
    if(staticDirty)this.renderer.invalidate();
    if(this.frame)return;
    this.frame=requestAnimationFrame(frameTime=>{
      this.frame=null;const c=this.camera,moving=c.moving;
      if(moving){c.step((frameTime-(this.lastFrame||frameTime-16))/1000);this.renderer.invalidate();}
      this.lastFrame=frameTime;
      const top=this.canvas.getBoundingClientRect().top;
      this.renderer.reserved=[...document.querySelectorAll('#map-tools,#atlas-heading,.tool-panel,#city-panel,#explorer-panel,#legend,#map-controls,#minimap-wrap')].filter(e=>e.offsetWidth).map(e=>{
        const b=e.getBoundingClientRect();return {x:b.left,y:b.top-top,w:b.width,h:b.height};
      });
      this.renderer.render();this.minimap.draw();const km=10**Math.floor(Math.log10(120/c.scale)),n=[5,2,1].find(k=>k*km*c.scale<=120);
      $('scale-bar').style.width=n*km*c.scale+'px';$('scale-bar').textContent=t('scale_bar',{value:n*km});
      if(c.moving)this.draw();
    });
  }
  closePopovers(){
    for(const id of ['search-results','share-popover','yield-report'])$(id).hidden=true;
  }
  closeCity(){this.cityPanel.hide();this.provincePanel.hide();this.renderer.selectedCity=null;this.draw();}
  openProvince(province){
    this.tool(null);this.cityPanel.hide();this.renderer.selectedCity=null;this.provincePanel.show(province);
    const city=this.data.cities.find(item=>item.province_code===province.code);
    const point=province.label||city;
    if(point){const scale=Math.max(this.camera.fitScale*1.8,this.camera.scale);this.camera.flyTo(point.x,point.y,scale,380);}
    this.draw(true);
  }
  setLanguage(locale){
    this.locale=setLocale(locale);
    try{localStorage.setItem('cnciv.lang',this.locale);}catch{}
    const url=new URL(location.href);url.searchParams.set('lang',this.locale);history.replaceState(null,'',url);
    clearSprites();this.renderLocaleUI();this.draw(true);
  }
  renderLocaleUI(){
    document.title=t('app_title');
    $('brand-short').textContent=t('brand_short');
    $('year-prefix').textContent=t('stat_year_prefix');
    $('turn-info').hidden=dataLoader.isDevMode||dataLoader.isPublicAtlas;
    $('compass-north').textContent=t('compass_north');
    $('map').setAttribute('aria-label',t('map_canvas'));
    $('btn-lenses').textContent=`◈　${t('filter_heading')}`;
    $('btn-layers').textContent=`▤　${t('map_layers_menu')}`;
    $('layers-panel').querySelector('h2').textContent=t('map_layers_menu');
    $('btn-explorer').textContent=`▦　${t('data_explorer')}`;
    $('explorer-panel').setAttribute('aria-label',t('data_explorer'));
    $('explorer-panel').querySelector('.exp-header h2').textContent=t('data_explorer');
    $('btn-advisors').textContent=`◉　${t('advisors')}`;
    $('btn-info').replaceChildren($('btn-info').querySelector('svg'),document.createTextNode(` ${t('btn_almanac_short')}`));
    $('btn-info').setAttribute('aria-label',t('btn_almanac'));
    $('btn-share').setAttribute('aria-label',t('btn_share'));
    $('btn-close-city').setAttribute('aria-label',t('panel_close'));
    $('btn-close-lenses').setAttribute('aria-label',t('panel_close'));
    $('btn-close-lenses').parentElement.querySelector('h2').textContent=t('filter_heading');
    $('btn-close-explorer').setAttribute('aria-label',t('panel_close'));
    $('btn-close-almanac').setAttribute('aria-label',t('panel_close'));
    $('btn-close-almanac').parentElement.querySelector('h2').textContent=t('almanac_title');
    $('atlas-heading').querySelector('h1').textContent=this.world.currentLens?localized(this.world.currentLens,'name'):t('terrain_map');
    $('atlas-edition').textContent=t(dataLoader.isPublicAtlas?'atlas_public':dataLoader.isDevMode?'atlas_sample':'atlas_edition');
    $('atlas-scale-info').textContent=t('atlas_scale',{provinces:this.data.provinces.length,cities:this.data.cities.length});
    $('map-mode').textContent=t('map_mode',{mode:t(dataLoader.isPublicAtlas?'atlas_public_short':dataLoader.isDevMode?'map_mode_sample':'map_mode_national')});
    const local=this.renderer.territorialGeometryAvailable;
    $('territory-status').textContent=dataLoader.isDevMode?'':t(dataLoader.isPublicAtlas?'atlas_public_boundary':local?'territory_local':'territory_unavailable');
    $('territory-status').title=local?Object.values(this.data.world.territorial_features.i18n_labels)
      .map(row=>row[this.locale]).join(' · '):$('territory-status').textContent;
    $('legend').querySelector('h3').textContent=t('legend_title');
    $('minimap-title').textContent=t('minimap');$('minimap-wrap').setAttribute('aria-label',t('minimap'));
    $('btn-minimap').setAttribute('aria-label',t('minimap_toggle'));
    $('map-tools').setAttribute('aria-label',t('map_tools'));
    $('city-panel').setAttribute('aria-label',t('city_details'));
    $('lenses-panel').setAttribute('aria-label',t('filter_heading'));
    $('explorer-panel').setAttribute('aria-label',t('data_explorer'));
    $('btn-share').title=t('btn_share');$('btn-info').title=t('btn_almanac');
    $('share-url').querySelector('.share-label').textContent=t('share_url');
    $('share-image').querySelector('.share-label').textContent=t('share_image');
    this.topbar.render();this.lenses.render(this.world.currentLens);this.renderLayerList();
    this.renderMapKey();
    if(this.cityPanel.selectedCity)this.cityPanel.show(this.cityPanel.selectedCity);
    else if(this.provincePanel.selectedProvince)this.provincePanel.show(this.provincePanel.selectedProvince);
    if(!$('explorer-panel').hidden)this.explorer.show();
    if(!$('advisors-panel').hidden)this.advisors.show();
    this.minimap.rebuild();
  }
  renderMapKey(){
    const lens=this.world.currentLens;
    this.lenses.mapKey(lens);
    const entries=$('legend-entries');
    if(!lens){
      $('legend').querySelector('h3').textContent=t('legend_title');
      if(dataLoader.isPublicAtlas){
        const legend=[[3,'cover_forest'],[5,'public_grass_shrub'],[6,'public_pasture'],
          [7,'cover_crop'],[9,'public_urban'],[10,'cover_barren'],[0,'no_data']];
        entries.replaceChildren(...legend.map(([id,key])=>{
          const item=document.createElement('span'),chip=document.createElement('i');
          chip.style.background=this.data.world.tables.cover[id].color;
          item.append(chip,t(key));return item;
        }));
        return;
      }
      const landNames=['cover_forest','cover_grass','cover_crop','cover_barren','cover_ice','cover_water'];
      const landIds=[2,5,7,10,11,0,8,9];entries.replaceChildren();
      landIds.forEach((id,index)=>{
        const cover=this.data.world.tables.cover[id],item=document.createElement('span');
        const swatch=document.createElement('i');swatch.style.background=cover.color;
        item.append(swatch,landNames[index]?t(landNames[index]):localized(cover));entries.append(item);
      });
    }
    for(const id of ['roads','rail'])if(this.renderer.layers[id])entries.append(this.transportLabel(id));
  }
  transportLabel(id){
    const infra=this.data.infrastructure,span=document.createElement('span');
    span.className='transport-mark '+id;
    span.style.setProperty('--line-ink',transportInk[id]);
    span.textContent=t('layer_'+id);
    if(id==='rail' && infra?.rail_unclassified?.length && !infra.rail?.length)span.textContent=t('rail_unclassified');
    if(id==='roads' && infra?.roads?.length && infra.roads.every(edge=>edge[2]==='expressway')){
      const grade=infra.road_classes?.find(item=>item.id==='expressway');
      if(grade)span.textContent=localized(grade);
    }
    return span;
  }
  renderLayerList(){
    const definitions=[
      ['borders','layer_borders'],['labels','layer_labels'],['banners','layer_banners'],
      ['resources','layer_resources',this.data.resources?.items],['ports','layer_ports',this.data.infrastructure?.ports],
      ['airports','layer_airports',this.data.infrastructure?.airports],['wonders','layer_wonders',this.data.wonders?.wonders],
      ['roads','layer_roads',this.renderer.transport.roads],['rail','layer_rail',this.renderer.transport.rail],
      ...(this.renderer.maritime.length?[['maritime','layer_public_maritime',this.renderer.maritime]]:[]),
      ['trade',this.data.trade?.flows?.length?'trade_od':'layer_trade',this.data.trade?.flows?.length?this.data.trade.flows:this.data.trade?.routes],
      ['official','official_outlines',this.data.world.territorial_features?.province_outlines],
      ['dashes','official_dashes',this.data.world.territorial_features?.dash_lines],
      ['markers','official_markers',this.data.world.territorial_features?.maritime_markers]
    ];
    const list=$('layer-list');list.replaceChildren();
    for(const [id,key,items] of definitions){
      const row=document.createElement('label');row.className='layer-row';
      const input=document.createElement('input');input.type='checkbox';input.id=`layer-${id}`;input.checked=this.renderer.layers[id];
      if(!['labels','borders','banners'].includes(id)&&!items?.length)input.disabled=true;
      input.onchange=()=>{this.renderer.layers[id]=input.checked;if(id in transportInk)this.renderMapKey();this.minimap.rebuild();this.draw(true);};
      const title=id in transportInk?this.transportLabel(id):document.createElement('span');
      if(!(id in transportInk))title.textContent=t(key);
      const qty=document.createElement('small');qty.textContent=items?.length??(input.disabled?'0':'');
      row.append(input,title,qty);list.append(row);
    }
    for(const toggle of this.api.toggles){
      const row=document.createElement('label');row.className='layer-row plugin-toggle';row.dataset.plugin=toggle.id;
      const input=document.createElement('input');input.type='checkbox';input.checked=!!toggle.get?.();input.onchange=()=>{toggle.set?.(input.checked);this.draw(true);};
      const title=document.createElement('span');title.textContent=toggle.label;row.append(input,title);list.append(row);
    }
  }
  tool(name){
    this.closePopovers();this.cityPanel.hide();this.tooltip.hide();
    this.provincePanel.hide();
    for(const id of ['lenses','layers','explorer','advisors']){
      const panel=$(id+'-panel'),active=id===name&&panel.hidden;
      panel.hidden=!active;$('btn-'+id).setAttribute('aria-expanded',active);
      if(active&&id==='explorer')this.explorer.show();
      if(active&&id==='advisors')this.advisors.show();
    }
    this.draw();
  }
  setLens(id){
    const lens=this.data.lenses.lenses.find(l=>l.id===id)||null;
    if(lens&&!this.lenses.isAvailable(lens))return;
    this.lenses.remember(lens);
    this.world.applyLens(lens,lens?.values||[]);this.renderer.band=null;this.renderer.hoverBand=null;
    this.lenses.render(lens);$('map-title').textContent=lens?localized(lens,'name'):t('terrain_map');
    this.renderMapKey();
    this.lenses.box.scrollTop=0;
    this.minimap?.rebuild();
    this.draw(true);
  }
  focusCity(city,withDrawer=true){
    this.renderer.selectedCity=city;this.renderer.hoverCity=null;
    const c=this.camera,scale=Math.max(c.fitScale*(dataLoader.isDevMode?1.15:2.1),c.scale);
    const dx=withDrawer&&c.w>850?Math.min(195,c.w*.13):0;
    c.flyTo(city.x+dx/scale,city.y,scale,380);this.draw(true);
  }
  openCity(city){
    this.tool(null);this.provincePanel.hide();this.cityPanel.show(city);this.focusCity(city);
  }
  focusMaritime(marker){
    this.tool(null);this.closeCity();
    this.renderer.layers.maritime=true;this.renderLayerList();this.minimap.rebuild();
    this.camera.flyTo(marker.x,marker.y,Math.max(this.camera.fitScale*3,this.camera.scale),380);
    this.setHighlight({x:marker.x,y:marker.y});this.draw(true);
  }
  setupControls(){
    $('turn-year').textContent=this.data.nation.year;
    for(const id of ['lenses','layers','explorer','advisors'])$('btn-'+id).onclick=()=>this.tool(id);
    $('btn-close-lenses').onclick=()=>this.tool(null);
    $('btn-close-explorer').onclick=()=>this.tool(null);
    $('btn-info').onclick=()=>this.pedia.show();
    this.renderLayerList();
    for(const [id,factor] of [['zoom-in',1.4],['zoom-out',1/1.4]])$(id).onclick=()=>{this.camera.zoomBy(this.camera.w/2,this.camera.h/2,factor);this.draw();};
    $('home').onclick=()=>{this.closeCity();this.setHighlight(null);this.fit();};
    $('btn-share').onclick=()=>{const show=$('share-popover').hidden;this.closePopovers();$('share-popover').hidden=!show;};
    $('share-url').onclick=async()=>{
      const url=new URL(location.href),c=this.camera,r=this.renderer;for(const k of ['city','province','lens','mx','my','zoom','range'])url.searchParams.delete(k);
      if(r.selectedCity)url.searchParams.set('city',r.selectedCity.id);
      if(this.provincePanel.selectedProvince)url.searchParams.set('province',this.provincePanel.selectedProvince.code);
      if(this.world.currentLens)url.searchParams.set('lens',this.world.currentLens.id);
      url.searchParams.set('lang',this.locale);
      if(r.band)url.searchParams.set('range',r.band.join(','));
      for(const [k,n] of [['mx',c.x],['my',c.y],['zoom',c.scale/c.fitScale]])url.searchParams.set(k,n.toFixed(4));
      try{await navigator.clipboard.writeText(url.href);$('share-url-status').textContent=t('link_copied');}
      catch{const input=$('share-url-input');input.parentElement.hidden=false;input.value=url.href;input.select();}
    };
    $('share-image').onclick=async()=>{
      try{await downloadSnapshot(this);$('share-status').textContent=t('snapshot_done');}
      catch(error){$('share-status').textContent=error.message;}
    };
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){if(!$('almanac-modal').hidden)this.pedia.hide();else{this.tool(null);this.closeCity();}this.closePopovers();return;}
      const target=e.target;
      if(!target.closest('input,textarea,select,[contenteditable="true"]')&&!e.ctrlKey&&!e.metaKey){
        if(e.key==='?'){e.preventDefault();this.pedia.show();document.querySelector('#atlas-help').open=true;return;}
      }
      if(e.key.toLowerCase()!=='l'||e.altKey||e.ctrlKey||e.metaKey||target.isContentEditable||target.closest('input,textarea,select,[contenteditable="true"]')||!$('almanac-modal').hidden)return;
      const available=[null,...this.data.lenses.lenses.filter(item=>this.lenses.isAvailable(item))];
      const index=available.findIndex(item=>(item?.id||'')===(this.world.currentLens?.id||''));
      e.preventDefault();this.setLens(available[(index+1)%available.length]?.id||'');
    });
    document.addEventListener('click',e=>{if(!e.target.closest('#topbar,#share-popover,#yield-report'))this.closePopovers();});
    new ResizeObserver(()=>this.draw()).observe($('lenses-panel'));
  }
  pick(e){
    const rect=this.canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const [mx,my]=this.camera.toWorld(x,y),cell=this.hexGrid.cellAt(mx,my);
    const banner=this.renderer.banners.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    const maritime=this.renderer.maritimeHits.reduce((hit,p)=>{
      const distance=Math.hypot(p.x-x,p.y-y);
      return distance<(hit?.distance??9)?{...p,distance}:hit;
    },null);
    const site=maritime||this.renderer.siteHits.findLast(p=>Math.hypot(p.x-x,p.y-y)<=8)||this.renderer.territoryAt(mx,my);
    const city=banner?.city||this.data.cities.find(c=>c.cell===cell);
    return {x,y,cell,mx,my,city,site};
  }
  mapEvents(){
    const el=this.canvas,c=this.camera,r=this.renderer;
    let drag=null;
    const clear=()=>{this.tooltip.hide();r.hoveredCell=-1;r.hoverCity=null;this.draw();};
    el.onpointerdown=e=>{if(e.button!==0)return;this.closePopovers();drag={x:e.clientX,y:e.clientY,moved:false};el.setPointerCapture(e.pointerId);c.stop();clear();};
    el.onpointermove=e=>{
      if(drag){
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(drag.moved||Math.hypot(dx,dy)>3){drag.moved=true;c.panBy(dx,dy);drag.x=e.clientX;drag.y=e.clientY;this.draw(true);}
        return;
      }
      const p=this.pick(e);r.hoveredCell=p.site?.key==='maritime'?-1:p.cell;r.hoverCity=p.city;
      if(p.cell>=0||p.site||p.city){this.tooltip.show(p.city?.cell??p.cell,e.clientX,e.clientY,p.site,p.city);
        if(!dataLoader.isDevMode){
          const ll=this.world.projection.unprojectMapKm(p.mx,p.my);$('status-position').textContent=ll.lon.toFixed(2)+'° E　'+ll.lat.toFixed(2)+'° N';
        }
      }else clear();
      el.style.cursor=p.city||p.site?'pointer':'grab';this.draw();
    };
    el.onpointerup=e=>{
      if(!drag)return;const click=!drag.moved;drag=null;
      if(click){const p=this.pick(e),pref=this.data.world.prefectures[this.data.world.prefecture[p.cell]];
        if(p.site?.key==='maritime'){this.tooltip.show(p.cell,e.clientX,e.clientY,p.site);return;}
        const city=p.city||this.cities.get(pref?.code);if(city)this.openCity(city);}
    };
    el.onpointercancel=()=>{drag=null;clear();};
    el.onpointerleave=()=>{if(!drag)clear();};
    el.onwheel=e=>{e.preventDefault();clear();const rect=el.getBoundingClientRect();c.zoomBy(e.clientX-rect.left,e.clientY-rect.top,Math.exp(-Math.sign(e.deltaY)*.23));this.draw();};
  }
}
const app=new ChinaCivApp();
app.init().then(()=>{window.__app=app;document.body.dataset.ready='true';})
.catch(err=>{console.error(err);$('toast').hidden=false;$('toast').textContent='地图加载失败　'+err.message;});
export {app};
