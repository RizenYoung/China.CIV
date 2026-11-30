import { M2_3C_MESSAGES } from './i18n/m2_3c.js';

const LOCALES = ['zh-Hans', 'zh-Hant-CN', 'zh-Hant-TW', 'en'];
let dictionary;
let locale = 'zh-Hans';

export async function loadMessages() {
  if (!dictionary) {
    const response = await fetch('./js/i18n/messages.json');
    if (!response.ok) throw new Error(`UI messages unavailable: HTTP ${response.status}`);
    dictionary = await response.json();
  }
  return dictionary;
}

export function supportedLocales() { return LOCALES; }
export function currentLocale() { return locale; }

export function setLocale(value) {
  locale = LOCALES.includes(value) ? value : 'zh-Hans';
  document.documentElement.lang = locale;
  return locale;
}

export function localeFromUrl() {
  const requested = new URLSearchParams(location.search).get('lang');
  if (LOCALES.includes(requested)) return requested;
  try {
    const saved = localStorage.getItem('cnciv.lang');
    if (LOCALES.includes(saved)) return saved;
  } catch {}
  return 'zh-Hans';
}

export function t(key, values = {}) {
  const row = dictionary?.ui?.[key] || M2_3C_MESSAGES[key];
  let text = row?.[locale] || row?.['zh-Hans'] || key;
  for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

export function localized(item, field = 'name') {
  if (!item) return '';
  const translated = item[`${field}_i18n`]?.[locale];
  if (translated) return translated;
  if (locale === 'en') return item[`${field}_en`] || item[`${field}_i18n`]?.en || item[field] || '';
  return item[field] || '';
}

export function formatNumber(value, digits = 0) {
  if (!Number.isFinite(value)) return t('no_data');
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  }).format(value);
}

export function formatMoney(value) {
  if (!Number.isFinite(value)) return t('no_data');
  return `¥${formatNumber(value / 1e8, 2)} ${t('money_100m')}`;
}

export function formatPopulation(value) {
  if (!Number.isFinite(value)) return t('no_data');
  if (locale === 'en') return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  if (value >= 1e8) return `${formatNumber(value / 1e8, 1)}${t('population_100m')}`;
  if (value >= 1e4) return `${formatNumber(value / 1e4, 1)}${t('population_10k')}`;
  return formatNumber(value);
}
