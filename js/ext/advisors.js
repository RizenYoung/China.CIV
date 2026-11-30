import { formatMoney, formatNumber, localized, t } from '../i18n.js';

export class Advisors {
  constructor(app) { this.app = app; }

  show() {
    const panel = document.querySelector('#advisors-panel');
    const trade = this.app.data.trade;
    const disasters = this.app.data.disasters;
    const zones = new Map((trade?.zones || []).map(zone => [zone.id, zone]));
    const flows = (trade?.flows || []).map((flow, index) => {
      const sectorRows = flow.sectors.map(sector => `<tr><td>${localized(sector)}</td><td>${formatMoney(sector.value_cny_billion * 1e9)}</td></tr>`).join('');
      const from = localized(zones.get(flow.a));
      const to = localized(zones.get(flow.b));
      return `<details ${index === 0 ? 'open' : ''}><summary>${from} → ${to} · ${formatMoney(flow.value_cny_billion * 1e9)}</summary>
        <table><caption>${t('trade_sectors')}</caption><tbody>${sectorRows}</tbody></table></details>`;
    }).join('');
    const events = (disasters?.events || []).slice().sort((a, b) => b.date.localeCompare(a.date)).map(event =>
      `<tr><td>${event.date}</td><td><button data-event="${event.id}">${event.title}</button></td><td>${event.magnitude.toFixed(1)}</td><td>${localized(this.app.provinces.get(event.province)) || event.province || ''}</td></tr>`
    ).join('');
    panel.innerHTML = `<div class="advisor-head"><h2>${t('advisors')}</h2><button class="icon-btn" id="btn-close-advisors" aria-label="${t('panel_close')}">×</button></div>
      <nav class="advisor-tabs"><button data-advisor="trade" class="active">${t('advisor_trade')}</button><button data-advisor="disasters">${t('advisor_disasters')}</button></nav>
      <section data-advisor-view="trade"><p>${t('trade_flows')} · ${trade?.flows?.length || 0} → ${t('trade_sectors')}</p>${trade?.source ? `<p>${localized(trade, 'rule')} ${localized(trade, 'path_note')}</p>` : ''}${flows || `<p>${t('no_data')}</p>`}</section>
      <section data-advisor-view="disasters" hidden><p>${t('disaster_records')} · ${t('disaster_count', { count: disasters?.events?.length || 0 })}</p><div class="advisor-table"><table><thead><tr><th>${t('date')}</th><th>${t('event')}</th><th>${t('magnitude')}</th><th>${t('province')}</th></tr></thead><tbody>${events}</tbody></table></div></section>`;
    panel.querySelector('#btn-close-advisors').onclick = () => this.app.tool(null);
    const a=this.app;
    const addView=(key,title)=>{
      const view=document.createElement('section');view.dataset.advisorView=key;view.hidden=true;panel.append(view);
      const button=document.createElement('button');button.dataset.advisor=key;button.textContent=title;panel.querySelector('nav').append(button);
      return view;
    };
    const link=(view,title,click)=>{
      const button=document.createElement('button');button.className='advisor-link';button.textContent=title;button.onclick=click;view.append(button);
    };
    const focus=item=>{
      a.tool(null);a.camera.stop();a.camera.scale=Math.max(a.camera.scale,1.4);a.camera.centerOn(item.x,item.y);
      a.setHighlight({x:item.x,y:item.y});a.draw(true);
    };
    panel.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>focus(disasters.events.find(e=>e.id===b.dataset.event)));
    const stat=addView('statistics',t('advisor_stats'));
    for(const lens of a.data.lenses.lenses){
      link(stat,localized(lens)+(lens.coverage?' · '+lens.coverage.available+'/'+lens.coverage.total:''),()=>{
        a.tool('lenses');a.setLens(lens.id);
      });
    }
    link(stat,t('data_explorer'),()=>a.tool('explorer'));
    const sector=a.data.nation.yields.find(y=>y.key==='production');
    if(sector)link(stat,t('yield_structure'),()=>{a.tool(null);document.querySelectorAll('#yields-container .yield')[1]?.click();});
    const sites=addView('sites',t('advisor_sites'));
    for(const [key,title,items] of [['resources','layer_resources',a.data.resources?.items],['ports','layer_ports',a.data.infrastructure?.ports],
      ['airports','layer_airports',a.data.infrastructure?.airports],['wonders','layer_wonders',a.data.wonders?.wonders]]){
      const group=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent=t(title)+' · '+(items?.length||0);group.append(summary);sites.append(group);
      group.ontoggle=()=>{
        if(!group.open||group.childElementCount>1)return;
        for(const item of items||[])link(group,localized(item),()=>{a.renderer.layers[key]=true;a.renderLayerList();focus(item);});
      };
    }
    const sources=addView('sources',t('advisor_sources'));
    for(const s of a.data.sources)link(sources,localized(s,'title'),()=>a.pedia.show(s.id));
    const tradeIntro=panel.querySelector('[data-advisor-view="trade"] p');
    tradeIntro.prepend(String(zones.size)+' '+t('regions_count')+' · ');
    panel.querySelectorAll('[data-advisor]').forEach(button => button.onclick = () => {
      panel.querySelectorAll('[data-advisor]').forEach(tab => tab.classList.toggle('active', tab === button));
      panel.querySelectorAll('[data-advisor-view]').forEach(view => { view.hidden = view.dataset.advisorView !== button.dataset.advisor; });
    });
  }
}
