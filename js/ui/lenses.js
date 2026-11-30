import {lensValueAt,rampColor,rampGradient} from '../world.js';
import {metric} from '../format.js';
import {localized,t} from '../i18n.js';

const RECENT_KEY='cnciv.recentLenses';
function categories(lens){
  const list=document.createElement('div');list.className='lens-categories';
  for(const category of lens.categories||[]){
    const row=document.createElement('span'),chip=document.createElement('i');
    chip.style.background=category.color;row.append(chip,localized(category));list.append(row);
  }
  return list;
}

function missingKey(){
  const row=document.createElement('div');row.className='missing-key';
  row.append(document.createElement('i'),document.createTextNode(t('no_data')));return row;
}

function gradient(lens){
  const ramp=document.createElement('div');ramp.className='lens-gradient';
  ramp.style.background=rampGradient(lens);ramp.setAttribute('aria-label',t('lens_gradient'));return ramp;
}

function ticks(lens,fractions){
  const row=document.createElement('div');row.className='lens-ticks';
  for(const f of fractions){
    const tick=document.createElement('span'),v=lensValueAt(lens,f);
    tick.textContent=metric(v,lens);tick.title=String(v)+' '+localized(lens,'unit');row.append(tick);
  }
  return row;
}

export class Lenses {
  constructor(app) {
    this.app=app;this.box=document.querySelector('#lenses-container');
    try { this.recent=JSON.parse(localStorage.getItem(RECENT_KEY)||'[]').filter(id=>typeof id==='string'); }
    catch { this.recent=[]; }
  }
  isAvailable(lens) { return !lens||lens.values.some(Number.isFinite); }
  remember(lens) {
    if(!lens||!this.isAvailable(lens))return;
    this.recent=[lens.id,...this.recent.filter(id=>id!==lens.id)].slice(0,3);
    try { localStorage.setItem(RECENT_KEY,JSON.stringify(this.recent)); } catch {}
  }
  render(lens) {
    this.box.replaceChildren();
    this.renderQuick(lens);
    if(!lens){this.renderGroups(lens);return;}
    const units=lens.admin_level==='province'?this.app.data.provinces:this.app.data.cities;
    const values=lens.admin_level?units.map(u=>u.yields?.[lens.indicator]??u[lens.indicator]).filter(Number.isFinite):
      lens.values.filter((v,i)=>this.app.world.isLand(i)&&Number.isFinite(v));
    const total=lens.admin_level?units.length:this.app.renderer.land.length;
    const summary=document.createElement('section');summary.className='lens-summary';
    const title=document.createElement('h3');title.textContent=localized(lens,'name');summary.append(title);
    const coverage=document.createElement('div');coverage.className='range-meta';
    coverage.textContent=lens.admin_level?localized(lens,'note'):t('range_meta',{valid:values.length.toLocaleString(),missing:(total-values.length).toLocaleString()});summary.append(coverage);
    this.box.append(summary);
    if(lens.format==='category')this.box.append(categories(lens));
    else this.renderDistribution(lens,values);
    this.box.append(missingKey());
    const note=document.createElement('details');note.id='lens-note';
    const noteTitle=document.createElement('summary');noteTitle.textContent=t('lens_note');note.append(noteTitle);
    const description=document.createElement('p');description.textContent=localized(lens,'note')||lens.note||localized(lens,'description');note.append(description);
    if(lens.color_breaks){
      const scale=document.createElement('p'),id=lens.indicator||lens.id;
      const key=['annual_temp_c','growth'].includes(id)?'scale_zero':id==='earthquake_events'?'scale_count':'scale_quantile';
      scale.textContent=t(key)+' '+lens.color_breaks.map(v=>metric(v,lens)).join(' · ');note.append(scale);
    }
    if(lens.admin_level){
      const land=this.app.renderer.land,world=this.app.data.world;
      const owner=lens.admin_level==='province'?world.owner:world.prefecture;
      const mapped=land.filter(i=>Number.isFinite(lens.values[i])).length;
      const unmatched=land.filter(i=>owner[i]<0).length;
      const counts=document.createElement('p');counts.textContent=t('lens_cell_coverage',{
        mapped,total:land.length,unmatched,missing:land.length-mapped-unmatched});note.append(counts);
    }
    const record=lens.admin_level==='prefecture'?this.app.data.prefectures.source_by_indicator?.[lens.indicator]:null;
    const sourceIds=new Set([lens.source,...Object.values(record||{}).map(ref=>ref.split(':')[0])]);
    for(const source of this.app.data.sources.filter(item=>sourceIds.has(item.id))){
      const sourceLine=document.createElement('p');
      sourceLine.textContent=[localized(source,'title')||source.title,source.publisher,source.vintage].filter(Boolean).join(' · ');note.append(sourceLine);
      const link=document.createElement('button');link.textContent=t('source_details');link.onclick=()=>this.app.pedia.show(source.id);note.append(link);
    }
    this.box.append(note);
    this.renderGroups(lens);
  }
  mapKey(lens){
    const box=document.querySelector('#legend');
    box.classList.toggle('lens-map-key',!!lens);
    if(!lens)return;
    box.querySelector('h3').textContent=localized(lens);
    const entries=box.querySelector('#legend-entries');
    if(lens.format==='category')entries.replaceChildren(categories(lens));
    else {
      const bar=gradient(lens);bar.className='map-gradient';entries.replaceChildren(bar,ticks(lens,[0,.5,1]));
    }
    entries.append(missingKey());
  }
  renderQuick(active) {
    const quick=document.createElement('div');quick.className='lens-quick';
    const label=document.createElement('span');label.className='lens-quick-label';label.textContent=t('lens_quick');quick.append(label);
    const byId=new Map(this.app.data.lenses.lenses.map(item=>[item.id,item]));
    const recent=this.recent.map(id=>byId.get(id)).filter(item=>item&&this.isAvailable(item));
    const buttons=[{id:'',name:t('lens_terrain')},...recent.map(item=>({id:item.id,name:localized(item,'name')}))];
    for(const item of buttons){
      const button=document.createElement('button');button.className='lens-quick-button';button.textContent=item.name;
      button.dataset.lensId=item.id;
      button.setAttribute('aria-pressed',String((active?.id||'')===item.id));
      button.onclick=()=>this.app.setLens(item.id);quick.append(button);
    }
    this.box.append(quick);
  }
  renderGroups(active) {
    const lenses=this.app.data.lenses.lenses;
    for(const group of this.app.data.lenses.groups){
      const items=lenses.filter(item=>item.group===group.id);if(!items.length)continue;
      const section=document.createElement('section');section.className='lens-group';
      const heading=document.createElement('h3');heading.textContent=localized(group);section.append(heading);
      const cards=document.createElement('div');cards.className='lens-cards';
      for(const item of items){
        const available=this.isAvailable(item),button=document.createElement('button');
        button.className='lens-card';button.disabled=!available;button.setAttribute('aria-pressed',String(active?.id===item.id));
        button.dataset.lensId=item.id;
        const name=document.createElement('span');name.className='lens-card-name';name.textContent=localized(item,'name');button.append(name);
        const ramp=document.createElement('i');ramp.className='lens-card-ramp';ramp.style.background=rampGradient(item);button.append(ramp);
        const meta=document.createElement('span');meta.className='lens-card-meta';
        meta.textContent=available?(item.admin_level?t('level_'+item.admin_level)+' · '+item.year:localized(item,'unit')):t('lens_unavailable_sparse');button.append(meta);
        button.title=meta.textContent;
        if(available)button.onclick=()=>this.app.setLens(item.id);
        cards.append(button);
      }
      section.append(cards);this.box.append(section);
    }
  }
  renderDistribution(lens,values) {
    const bins=new Array(40).fill(0);
    const edges=Array.from({length:41},(_,i)=>lensValueAt(lens,i/40));
    const valueBin=v=>{
      const i=edges.findIndex((edge,k)=>k>0 && v<edge);
      return i<0?39:i-1;
    };
    values.forEach(value=>bins[valueBin(value)]++);
    const peak=Math.max(1,...bins);
    const hist=document.createElement('div');hist.className='histogram';hist.setAttribute('aria-label',t('histogram_label'));
    bins.forEach((count,index)=>{
      const bar=document.createElement('i');bar.className='histogram-bar';bar.dataset.count=count;
      bar.style.height=(100*count/peak)+'%';bar.style.backgroundColor=rampColor(lens,(index+.5)/40);
      bar.title=`${metric(lensValueAt(lens,index/40),lens)}–${metric(lensValueAt(lens,(index+1)/40),lens)} · ${count}`;hist.append(bar);
    });
    this.box.append(hist);
    const ramp=gradient(lens);this.box.append(ramp,ticks(lens,[0,.5,1]));
    const ordered=values.slice().sort((a,b)=>a-b);
    const quantile=q=>{
      const p=(ordered.length-1)*q,i=Math.floor(p);
      return ordered[i]+(ordered[Math.ceil(p)]-ordered[i])*(p-i);
    };
    const stats=document.createElement('div');stats.className='lens-quartiles';
    for(const [key,value] of [['min',ordered[0]],['q1',quantile(.25)],['median',quantile(.5)],['q3',quantile(.75)],['max',ordered.at(-1)]]){
      const item=document.createElement('span');item.title=t(`lens_${key}`);item.innerHTML=`<small>${t(`lens_${key}`)}</small><b>${metric(value,lens)}</b>`;stats.append(item);
    }
    this.box.append(stats);
    const live=document.createElement('output');live.className='range-live';live.setAttribute('aria-live','polite');this.box.append(live);
    const readout=document.createElement('button');readout.className='range-reset';readout.hidden=true;readout.title=t('clear_range');this.box.append(readout);
    const binAt=event=>{
      const rect=event.currentTarget.getBoundingClientRect();
      return Math.min(39,Math.max(0,Math.floor((event.clientX-rect.left)/rect.width*40)));
    };
    let start=null,selectedBins=null;
    const markBins=(first,last)=>{
      for(const [index,bar] of [...hist.children].entries())bar.classList.toggle('out-band',first!==null&&(index<first||index>last));
    };
    const showBand=(first,last,persistent)=>{
      const a=Math.min(first,last),b=Math.max(first,last),band=[edges[a],edges[b+1]];
      // Histogram bins are half open. Shared URLs store inclusive raw-value ranges.
      if(b<39 && band[1]>band[0]){
        const upper=new Float64Array([band[1]||-0]),bits=new BigUint64Array(upper.buffer);
        bits[0]+=upper[0]>0?-1n:1n;
        band[1]=upper[0];
      }
      markBins(a,b);
      live.textContent=`${metric(band[0],lens)} ${t('range_to')} ${metric(band[1],lens)}`;
      if(persistent){selectedBins=[a,b];this.app.renderer.band=band;readout.hidden=false;readout.textContent=`${live.textContent}　×`;}
      else this.app.renderer.hoverBand=band;
      this.app.draw(true);
    };
    if(this.app.renderer.band){
      const [lo,hi]=this.app.renderer.band;
      selectedBins=[valueBin(lo),valueBin(hi)];
      markBins(...selectedBins);readout.hidden=false;readout.textContent=metric(lo,lens)+' – '+metric(hi,lens)+' ×';
    }
    const clearHover=()=>{
      if(start!==null)return;
      this.app.renderer.hoverBand=null;live.textContent='';markBins(selectedBins?.[0]??null,selectedBins?.[1]);this.app.draw(true);
    };
    for(const surface of [hist,ramp]){
      surface.onpointerdown=event=>{
        start=binAt(event);surface.setPointerCapture(event.pointerId);this.app.renderer.hoverBand=null;showBand(start,start,true);
      };
      surface.onpointermove=event=>{
        const current=binAt(event);showBand(start??current,current,start!==null);
      };
      surface.onpointerup=surface.onpointercancel=()=>{start=null;clearHover();};
      surface.onpointerleave=clearHover;
    }
    readout.onclick=()=>{
      selectedBins=null;this.app.renderer.band=null;this.app.renderer.hoverBand=null;readout.hidden=true;live.textContent='';
      markBins(null,null);this.app.draw(true);
    };
  }
}
