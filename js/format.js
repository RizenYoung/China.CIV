import { formatMoney, formatNumber as localeNumber, formatPopulation as localePopulation, localized, t, currentLocale } from './i18n.js';

/**
 * 格式化工具函数
 * 数值、货币、百分比、日期等
 */

export function formatNumber(value, decimals = 0) {
  if (!Number.isFinite(value)) return t('no_data');

  const factor = Math.pow(10, decimals);
  return localeNumber(Math.round(value * factor) / factor, decimals);
}

export function formatCurrency(value) {
  if (!Number.isFinite(value)) return t('no_data');
  if (value >= 1e12) return localeNumber(value / 1e12, 2) + (currentLocale() === 'en' ? 'T' : t('money_trillion'));
  if (value >= 1e8) return localeNumber(value / 1e8, 1) + (currentLocale() === 'en' ? ' hundred million' : t('money_100m'));
  if (value >= 1e4) return localeNumber(value / 1e4, 1) + (currentLocale() === 'en' ? ' ten thousand' : t('money_10k'));
  return formatNumber(value, 0);
}

export function formatPercentage(value) {
  if (!Number.isFinite(value)) return t('no_data');
  return localeNumber(value * 100, 1) + '%';
}

export function formatPopulation(value) {
  return localePopulation(value);
}

/**
 * 根据契约中的 format 字段应用格式化
 */
export function formatByType(value, format = 'numeric') {
  if (!Number.isFinite(value)) return t('no_data');

  switch (format) {
    case 'currency':
      return formatCurrency(value);
    case 'percentage':
      return formatPercentage(value);
    case 'population':
      return formatPopulation(value);
    case 'integer':
      return formatNumber(value, 0);
    case 'numeric':
    default:
      return formatNumber(value, 1);
  }
}

export function metric(value, field={}) {
  if (!Number.isFinite(value)) return t('no_data');
  if (field.format==='category') {
    const category=field.categories?.find(c=>String(c.id)===String(value));
    return category?.name_i18n?.[currentLocale()] || category?.name || t('no_data');
  }
  if (field.format==='pct') return formatPercentage(value);
  if (field.format==='cny' || field.unit==='cny' || field.unit==='元') return formatMoney(value);
  const unit=field.unit_i18n?.[currentLocale()]||field.unit||'';
  return (Math.abs(value)>=10000 ? formatPopulation(value) : formatNumber(value,field.format==='int'?0:2))+(unit&&currentLocale()==='en'?' ':'')+unit;
}

export function yieldLabel(definition, short=true) {
  if(definition.key==='food')return t(short?'yield_primary_short':'yield_primary_full');
  return localized(definition,short?'short_label':'label')||definition.label;
}

export default {
  formatNumber,
  formatCurrency,
  formatPercentage,
  formatPopulation,
  formatByType
};
