import { metric, yieldLabel } from '../format.js';
import { localized, t } from '../i18n.js';

export class YieldReport {
  constructor(app) { this.app = app; this.order = 'province'; this.direction = -1; }

  show(yieldDef) {
    this.yieldDef = yieldDef;
    this.render();
  }

  render() {
    const { data, locale } = this.app;
    const yieldDef = this.yieldDef;
    const report = document.querySelector('#yield-report');
    const key = yieldDef.key;
    const total = data.nation.nation.yields?.[key];
    const source = data.sources.find(item => item.id === 'economy');
    const description = key === 'food' ? t('yield_primary_full') : yieldDef.label_i18n?.[locale] || yieldDef.description || '';
    const sourceText = source ? [localized(source, 'title') || source.title, source.publisher, source.vintage].filter(Boolean).join(' · ') : t('no_data');
    report.dataset.key = key;
    report.innerHTML = `<header class="yield-report-head"><h2>${yieldLabel(yieldDef)}</h2>
      <button class="icon-btn" id="btn-close-yield" aria-label="${t('panel_close')}">×</button></header>
      <strong>${metric(total, yieldDef)}</strong><p>${description}</p>
      <p class="yield-source">${t('source_label')}　${sourceText}</p>
      ${key === 'gold' ? this.structure(data) : ''}
      <div class="yield-controls"><div class="yield-scope" role="group" aria-label="${t('yield_scope')}">
        <button data-scope="province" aria-pressed="${this.order === 'province'}">${t('yield_provinces')}</button>
        <button data-scope="city" aria-pressed="${this.order === 'city'}">${t('yield_cities')}</button></div>
        <div class="yield-direction" role="group" aria-label="${t('yield_sort')}">
        <button data-direction="-1" aria-pressed="${this.direction < 0}">${t('yield_high_to_low')}</button>
        <button data-direction="1" aria-pressed="${this.direction > 0}">${t('yield_low_to_high')}</button></div></div>
      <section><h3>${this.order === 'province' ? t('yield_provinces') : t('yield_cities')}</h3><div class="yield-rank-list"></div></section>
      ${key === 'gold' ? `<button class="yield-related" id="yield-advisor">${t('yield_related_trade')}</button>` : ''}`;
    report.querySelector('#btn-close-yield').onclick = () => { report.hidden = true; };
    report.querySelectorAll('[data-scope]').forEach(button => button.onclick = () => {
      this.order = button.dataset.scope; this.render();
    });
    report.querySelectorAll('[data-direction]').forEach(button => button.onclick = () => {
      this.direction = Number(button.dataset.direction); this.render();
    });
    report.querySelector('#yield-advisor')?.addEventListener('click', () => {
      this.app.tool('advisors');
      this.app.advisors.show();
    });
    this.renderRows(report);
    report.hidden = false;
  }

  structure(data) {
    const yields = data.nation.nation.yields || {};
    const total = yields.gold, primary = yields.food, secondary = yields.production;
    const tertiary = total - primary - secondary;
    if (![total, primary, secondary, tertiary].every(Number.isFinite) || tertiary < 0 || total <= 0) return '';
    const sectors = [
      ['yield_primary_full', primary], ['yield_secondary', secondary], ['yield_tertiary', tertiary]
    ];
    return `<section class="yield-structure"><h3>${t('yield_structure')}</h3>
      ${sectors.map(([label, value]) => `<div class="yield-sector"><span>${t(label)}</span><b>${metric(value, {format:'cny'})}</b><small>${(value / total * 100).toFixed(1)}%</small>
        <i><span style="width:${value / total * 100}%"></span></i></div>`).join('')}
      <p>${t('yield_structure_note')}</p></section>`;
  }

  renderRows(report) {
    const yieldDef = this.yieldDef;
    const key = yieldDef.key;
    const isProvince = this.order === 'province';
    const rows = (isProvince ? this.app.data.provinces : this.app.data.cities).slice().sort((a, b) => {
      const left = a.yields?.[key], right = b.yields?.[key];
      if (!Number.isFinite(left) || !Number.isFinite(right)) return Number(!Number.isFinite(left)) - Number(!Number.isFinite(right));
      return this.direction * (left - right);
    });
    const list = report.querySelector('.yield-rank-list');
    rows.forEach((row, index) => {
      const name = isProvince ? localized(row) : localized(row, 'full') || localized(row);
      const button = document.createElement('button');
      button.className = 'yield-rank-row';button.dataset.code = row.code || row.id;button.dataset.province = String(isProvince);
      const rank = document.createElement('span');rank.textContent=String(index+1);
      const label = document.createElement('span');label.textContent=name;label.title=name;
      const amount = document.createElement('b');amount.textContent=metric(row.yields?.[key],yieldDef);
      button.append(rank,label,amount);
      button.onclick = () => {
        const item = isProvince ? this.app.provinces.get(button.dataset.code) : this.app.cities.get(button.dataset.code);
        if (item) isProvince ? this.app.openProvince(item) : this.app.openCity(item);
      };
      list.append(button);
    });
  }
}
