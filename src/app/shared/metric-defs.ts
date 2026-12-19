import { Signal } from '@angular/core';
import { UnitService } from '../core/units';
import { MetricDef } from './history-dialog';

const pct = (v: number) => `${v.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%`;
const int = (v: number) => v.toLocaleString('pl-PL');

/** Metryki porównania wariantów (kolejność = kolejność wierszy; pierwsze 4 widać na liście historii). */
export function metricDefs(mode: '1D' | '2D', units: UnitService, currency: Signal<string>): MetricDef[] {
  const material = mode === '1D' ? (v: number) => units.format(v) : (v: number) => units.formatArea(v);
  return [
    { key: 'units', label: mode === '1D' ? 'Pręty' : 'Płyty', better: 'min', format: int },
    { key: 'utilization', label: 'Wykorzystanie', better: 'max', format: pct },
    { key: 'waste', label: 'Odpad', better: 'min', format: material },
    { key: 'patterns', label: mode === '1D' ? 'Rozkroje' : 'Układy płyt', better: 'min', format: int },
    { key: 'material', label: 'Materiał', better: 'min', format: material },
    { key: 'cuts', label: 'Cięcia', better: 'min', format: int, hideZero: true },
    { key: 'cost', label: 'Koszt', better: 'min', format: (v) => `${v.toLocaleString('pl-PL', { maximumFractionDigits: 2 })} ${currency()}`, hideZero: true },
    { key: 'missing', label: 'Brakujące', better: 'min', format: int, hideZero: true },
  ];
}
