/** Historia obliczeń projektu: migawka wejścia + wynik + metryki do porównania wariantów. */

export const MAX_HISTORY = 6;

export interface Metrics {
  /** Liczba prętów/płyt. */
  units: number;
  /** Zużyty materiał: długość (1D, mm) albo pole (2D, mm²). */
  material: number;
  /** Wykorzystanie 0–100. */
  utilization: number;
  /** Odpad: długość (1D) albo pole (2D). */
  waste: number;
  cost: number;
  cuts: number;
  /** Różne rozkroje (1D) / różne układy płyt (2D). */
  patterns: number;
  missing: number;
}

export interface HistoryEntry<TInput> {
  id: string;
  at: number;
  label: string;
  metrics: Metrics;
  inputs: TInput;
  result: string;
}

export function parseHistory<T>(json: string | null | undefined): HistoryEntry<T>[] {
  if (!json) return [];
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter((e) => e && e.id && e.metrics && e.result) : [];
  } catch {
    return [];
  }
}

/** Nowy wpis na początek, maks. MAX_HISTORY. */
export function pushHistory<T>(json: string | null | undefined, entry: HistoryEntry<T>): string {
  return JSON.stringify([entry, ...parseHistory<T>(json)].slice(0, MAX_HISTORY));
}

export function removeHistory(json: string | null | undefined, id: string): string {
  return JSON.stringify(parseHistory(json).filter((e) => e.id !== id));
}

export function newEntryId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Dla każdej metryki: indeks najlepszego wariantu (min/max), null gdy wszystkie równe. */
export function bestIndex(values: number[], better: 'min' | 'max'): number | null {
  if (values.length < 2 || values.every((v) => v === values[0])) return null;
  let best = 0;
  values.forEach((v, i) => {
    if (better === 'min' ? v < values[best] : v > values[best]) best = i;
  });
  return best;
}
