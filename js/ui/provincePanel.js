import { formatMoney, formatNumber, formatPopulation, localized, t } from '../i18n.js';
import { yieldLabel } from '../format.js';

export class ProvincePanel {
  constructor(app) {
    this.app = app;
    this.selectedProvince = null;
  }

  show(province) {
    this.selectedProvince = province;
    const d = this.app.data;
    const cities = d.cities.filter(city => city.province_code === province.code)
      .sort((a, b) => (b.population || 0) - (a.population || 0));
    const yieldRows = d.nation.yields.map(yieldDef => {
      const value = province.yields?.[yieldDef.key];
      const valueText = yieldDef.format === 'cny' ? formatMoney(value) : formatNumber(value);
      const rank = province.ranks?.[yieldDef.key];
      return `<div class="yield-row"><span><i style="background:${yieldDef.color}"></i>${yieldLabel(yieldDef)}</span><b>${valueText}</b>${rank ? `<small>${t('rank')} ${rank}</small>` : ''}</div>`;
    }).join('');
    const cityRows = cities.slice(0, 12).map(city =>
      `<button class="province-city-row" data-city="${city.id}" title="${localized(city,'full')||localized(city)}"><span>${localized(city,'full')||localized(city)}</span><b>${formatPopulation(city.population)}</b></button>`
    ).join('');
    const indicators = [
      ['avg_education', province.avg_education_years == null ? t('no_data') : `${formatNumber(province.avg_education_years, 2)} ${t('years')}`],
      ['urbanization', province.urbanization_rate == null ? t('no_data') : `${formatNumber(province.urbanization_rate * 100, 1)}%`],
      ['elderly_share', province.elderly_65_pct == null ? t('no_data') : `${formatNumber(province.elderly_65_pct * 100, 1)}%`],
      ['annual_temp', province.annual_temp_c == null ? t('no_data') : `${formatNumber(province.annual_temp_c, 1)} °C`],
      ['annual_precip', province.annual_precip_mm == null ? t('no_data') : `${formatNumber(province.annual_precip_mm)} mm`]
    ].map(([key, value]) => `<div class="province-indicator"><span>${t(key)}</span><b>${value}</b></div>`).join('');
    const content = document.querySelector('#city-content');
    content.innerHTML = `<div class="city-meta">${province.code}</div>
      <section><h3>${t('province_rank')}</h3><div class="yield-list">${yieldRows}</div></section>
      <section><h3>${t('top_cities')}</h3><div class="province-city-list">${cityRows}</div></section>
      <section><h3>${t('population')}</h3><strong class="province-population">${formatPopulation(province.population)}</strong></section>
      <section><h3>${t('province_indicators')}</h3><div class="province-indicators">${indicators}</div></section>`;
    content.querySelectorAll('[data-city]').forEach(button => {
      button.onclick = () => {
        const city = this.app.cities.get(button.dataset.city);
        if (city) this.app.openCity(city);
      };
    });
    document.querySelector('#city-name').textContent = localized(province);
    document.querySelector('#city-panel').setAttribute('aria-label', t('province_details'));
    this.app.cityPanel.selectedCity = null;
    document.querySelector('#city-panel').hidden = false;
  }

  hide() { this.selectedProvince = null; }
}
