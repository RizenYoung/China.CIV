import { citizenSVG } from '../render/people.js';
import { formatNumber, formatPopulation, localized, t } from '../i18n.js';
import { formatPercentage, metric, yieldLabel } from '../format.js';

export class CityPanel {
  constructor(app) {
    this.app = app;
    this.panel = document.querySelector('#city-panel');
    this.selectedCity = null;
    document.querySelector('#btn-close-city').onclick = () => app.closeCity();
  }

  show(city) {
    this.selectedCity = city;
    const d = this.app.data;
    const age = d.citizens?.cities?.[city.id]?.age;
    const districts = d.districts?.cities?.[city.id];
    const groups = d.citizens?.groups?.age || [];
    const province = this.app.provinces.get(city.province_code);
    document.querySelector('#city-name').textContent = localized(city, 'full') || localized(city);
    document.querySelector('#city-panel').setAttribute('aria-label', t('city_details'));
    const yieldRows = d.nation.yields.map(y => `<div class="yield-row"><span><i style="background:${y.color}"></i>${yieldLabel(y)}</span><b>${metric(city.yields?.[y.key], y)}</b></div>`).join('');
    const ageFigures = age?.figures ? groups.map(group => Array.from(
      { length: age.figures[group.key] || 0 }, (_, i) => citizenSVG(group.icon, { size: 27, title: t(`age_group_${group.key}`), variant: i })
    ).join('')).join('') : '';
    const ageLegend = age ? groups.map(group => `<span>${t(`age_group_${group.key}`)} <b>${formatPercentage(age.shares?.[group.key])}</b></span>`).join('') : '';
    const districtList = (districts?.districts || []).map(row => {
      const definition = d.districts.catalog.find(item => item.id === row.id);
      return `<div>${localized(definition)||definition?.name||row.id} · <b>${formatNumber(row.lq, 2)}</b> · ${formatPercentage(row.share)}</div>`;
    }).join('');
    const hasDistricts = d.prefectures.columns.includes('food') ? city.yields?.food != null && city.yields?.production != null : districts != null;
    const content = document.querySelector('#city-content');
    const caveats = this.app.locale==='en'?city.caveats_en:
      this.app.locale.startsWith('zh-Hant')?city.caveats_zh_hant:city.caveats;
    content.innerHTML = `<div class="city-meta"><button id="city-province-link">${localized(province) || city.province}</button> · ${city.id}</div>
      <section class="pop-stat"><span>${t(this.app.dataLoader.isPublicAtlas?'atlas_metro_population':'population')}</span><strong>${formatPopulation(city.population)}</strong><small>${t('people_unit')}</small></section>
      <section><h3>${t('age_structure')}</h3><div class="people">${ageFigures || t('no_data')}</div><div class="age-legend">${ageLegend}</div></section>
      <section><h3>${t('city_yields')}</h3>${yieldRows}</section>
      <section><h3>${t('specialized_districts')}</h3>${districtList || (hasDistricts ? t('no_districts') : t('no_data'))}<p>${d.districts?.rule?.text || ''}</p></section>
      <details><summary>${t('lens_group_climate')}</summary>${['annual_temp_c','annual_precip_mm'].map(id=>{
        const lens=d.lenses.lenses.find(l=>l.id===id);return lens?`<p>${localized(lens)} · ${metric(city[id],lens)}</p>`:'';
      }).join('')}</details><details><summary>${t('data_notes')}</summary><p>${(caveats||city.caveats||[]).join(' ')}</p></details>`;
    content.querySelector('#city-province-link').onclick = () => { if (province) this.app.openProvince(province); };
    this.panel.hidden = false;
  }

  hide() { this.panel.hidden = true; this.selectedCity = null; }
}
