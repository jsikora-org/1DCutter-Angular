import { Signal } from '@angular/core';
import { UnitService } from '../core/units';
import { MetricDef } from './history-dialog';
import { t, INTL_LOCALE } from '../core/i18n';

const pct = (v: number) => `${v.toLocaleString(INTL_LOCALE, { maximumFractionDigits: 1 })}%`;
const int = (v: number) => v.toLocaleString(INTL_LOCALE);

/** Metryki porównania wariantów (kolejność = kolejność wierszy; pierwsze 4 widać na liście historii). */
export function metricDefs(mode: '1D' | '2D', units: UnitService, currency: Signal<string>): MetricDef[] {
  const material = mode === '1D' ? (v: number) => units.format(v) : (v: number) => units.formatArea(v);
  return [
    { key: 'units', label: t(mode === '1D' ? 'Pręty' : 'Płyty'), better: 'min', format: int },
    { key: 'utilization', label: t('Wykorzystanie'), better: 'max', format: pct },
    { key: 'waste', label: t('Odpad'), better: 'min', format: material },
    { key: 'patterns', label: t(mode === '1D' ? 'Rozkroje' : 'Układy płyt'), better: 'min', format: int },
    { key: 'material', label: t('Materiał'), better: 'min', format: material },
    { key: 'cuts', label: t('Cięcia'), better: 'min', format: int, hideZero: true },
    { key: 'cost', label: t('Koszt'), better: 'min', format: (v) => `${v.toLocaleString(INTL_LOCALE, { maximumFractionDigits: 2 })} ${currency()}`, hideZero: true },
    { key: 'missing', label: t('Brakujące'), better: 'min', format: int, hideZero: true },
  ];
}
