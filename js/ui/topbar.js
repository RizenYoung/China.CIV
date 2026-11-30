import { currentLocale, localized, supportedLocales, t } from '../i18n.js';
import { yieldLabel } from '../format.js';

export class TopBar {
  constructor(app) {
    this.app = app;
    this.box = document.querySelector('#yields-container');
    this.select = document.querySelector('#language-select');
    const optionKeys = ['lang_zh_hans', 'lang_zh_hant_cn', 'lang_zh_hant_tw', 'lang_en'];
    supportedLocales().forEach((locale, index) => this.select.add(new Option(t(optionKeys[index]), locale)));
    this.select.onchange = () => app.setLanguage(this.select.value);
    this.input = document.querySelector('#search-input');
    this.results = document.querySelector('#search-results');
    this.input.oninput = () => this.search();
    this.input.onkeydown = event => { if (event.key === 'Enter') this.results.querySelector('button')?.click(); };
    document.addEventListener('keydown', event => {
      if (event.key === '/' && !event.target.closest('input,textarea,select,[contenteditable="true"]')) { event.preventDefault(); this.input.focus(); }
    });
    this.render();
  }

  render() {
    this.select.value = currentLocale();
    const optionKeys = ['lang_zh_hans', 'lang_zh_hant_cn', 'lang_zh_hant_tw', 'lang_en'];
    [...this.select.options].forEach((option, index) => { option.textContent = t(optionKeys[index]); });
    this.select.setAttribute('aria-label', t('lang_label'));
    document.querySelector('#lang-label').textContent = t('lang_label');
    this.input.placeholder = t(this.app.renderer.maritime.length?'public_search_placeholder':'search_placeholder');
    this.box.replaceChildren();
    for (const yieldDef of this.app.data.nation.yields) {
      const label = yieldLabel(yieldDef);
      const button = document.createElement('button');
      button.className = 'yield';
      button.innerHTML = `<i class="emoji" style="color:${yieldDef.color}">${yieldDef.emoji}</i><span>${label}</span>`;
      button.onclick = () => this.app.yieldReport.show(yieldDef);
      this.box.append(button);
    }
    this.search();
  }

  search() {
    const query = this.input.value.trim().toLowerCase();
    this.results.replaceChildren();
    this.results.hidden = !query;
    if (!query) return;
    const hits = this.app.data.cities.filter(city => [
      city.name, city.full, city.name_en, city.id,
      localized(city), localized(city, 'full'),
      localized(this.app.provinces.get(city.province_code))
    ].some(value => value?.toLowerCase().includes(query))).slice(0, 12);
    const markers = this.app.renderer.maritime.filter(marker =>
      [marker.name, marker.en, marker.zh_hant, marker.label, localized(marker,'label')]
        .some(value=>value?.toLowerCase().includes(query))).slice(0, 12);
    for (const marker of markers) {
      const button = document.createElement('button');
      button.className = 'sr-item';
      button.textContent = marker.group
        ? `${localized(marker,'label')} · ${this.app.locale==='en'?marker.en:marker.name}`
        : localized(marker,'label');
      button.onclick = () => { this.app.focusMaritime(marker); this.input.value = ''; this.results.hidden = true; this.input.blur(); };
      this.results.append(button);
    }
    for (const city of hits.slice(0,12-markers.length)) {
      const button = document.createElement('button');
      button.className = 'sr-item';
      button.textContent = `${localized(city)}　·　${localized(this.app.provinces.get(city.province_code)) || city.province}`;
      button.onclick = () => { this.app.openCity(city); this.input.value = ''; this.results.hidden = true; this.input.blur(); };
      this.results.append(button);
    }
    if (!hits.length&&!markers.length) this.results.textContent = t('search_none');
  }
}
