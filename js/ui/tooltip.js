import {metric} from '../format.js';
import {localized,t} from '../i18n.js';
export class Tooltip {
  constructor(app){this.app=app;this.el=document.querySelector('#tooltip');}
  show(cell,x,y,site,city) {
    const {data,world}=this.app, w=data.world,l=world.currentLens;
    const prefecture=w.prefectures[w.prefecture[cell]];
    const province=data.provinces[w.owner[cell]];
    const pname=localized(this.app.cities.get(prefecture?.code),'full')||localized(prefecture)||localized(province);
    const record=l && data.prefectures.source_by_indicator?.[l.indicator||l.id];
    const cityUnit=this.app.cities.get(prefecture?.code);
    const provinceUnit=province;
    const code=provinceUnit?.code;
    const srcid=l?.admin_level==='prefecture' && record &&
      (record[code]||((cityUnit?.admin_level==='municipality')&&record.municipality)||record.prefecture||record.default);
    const source=l&&data.sources.find(item=>item.id===(srcid?srcid.split(':')[0]:l.source));
    const zh=this.app.locale!=='en';
    const climate=zh&&l?.source==='m2_chelsa';
    const valueField=climate?{...l,unit_i18n:{[this.app.locale]:t(l.id==='annual_temp_c'?'tooltip_deg':'tooltip_mm')}}:l;
    const sourceName=climate?t('climate_source'):zh&&l?.source==='m2_usgs'?t('quake_source'):localized(source,'title');
    const details=climate?t('climate_details'):localized(l,'note');
    const value=l?.values[cell];
    const lensLines=l?[
      t('tooltip_view')+'　'+localized(l),
      t('tooltip_value')+'　'+metric(value,valueField),
      source && t('source_label')+'　'+sourceName,
      t('source_details')+'　'+details
    ]:[];
    const water=['','tooltip_deep','tooltip_coast','tooltip_lake'][w.water[cell]];
    const marker=site?.key==='maritime'?site.item:null;
    const parts=marker?[localized(marker,'label'),t(marker.baseline?'public_maritime_baseline':
      marker.group?'public_maritime_group':'public_maritime_toponym'),
      marker.group&&(this.app.locale==='en'?marker.en:marker.name),t('no_data')]:[
      (l?.admin_level==='province'?localized(provinceUnit):'')||localized(city,'full')||pname||(water?t(water):'')];
    if(site&&!marker){
      parts.push(localized(site.item),localized(site.item,'description'));
      if(site.key==='territory')parts.push(t('territory_local'));
      if(site.key==='resources'){
        const type=data.resources.types.find(item=>item.id===site.item.type);
        parts.push(localized(type),metric(site.item.value,type));
      }
    }
    if(!marker) parts.push(...(l?lensLines:[water?'':localized(w.tables.cover[w.cover[cell]])]),
      t('tooltip_elevation')+'　'+metric(w.elev[cell],{unit:t('tooltip_metre'),format:'int'}));
    this.el.textContent=parts.filter(Boolean).join('\n');this.el.hidden=false;
    this.el.style.left=Math.max(4,Math.min(x+16,innerWidth-this.el.offsetWidth-8))+'px';
    this.el.style.top=Math.min(y+16,innerHeight-this.el.offsetHeight-8)+'px';
  }
  hide(){this.el.hidden=true;}
}
