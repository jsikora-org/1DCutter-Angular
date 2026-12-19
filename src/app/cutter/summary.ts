import { ALGORITHMS, CutResult, Project, ResultBar } from '../core/models';
import { Metrics } from '../shared/calc-history';
import { t } from '../core/i18n';

/** Zestawienia wyniku 1D (czyste funkcje — wspólne dla widoku, szczegółów i wydruku). */

export interface StockRow {
  length: number;
  used: number;
  available: number | null;
  price: number | null;
}

export interface PieceRow {
  length: number;
  ordered: number;
  cut: number;
  missing: number;
}

export interface CutPlanRow {
  no: number;
  stockLength: number;
  times: number;
  layout: { length: number; count: number }[];
  pieces: number;
  offcut: number;
}

export interface Totals {
  material: number;
  net: number;
  pieces: number;
  kerfLoss: number;
  offcuts: number;
  /** Resztki ≥ minimalnej długości (do wykorzystania). */
  usableOffcuts: number;
  usableCount: number;
}

const EPS = 1e-6;

export function times(b: ResultBar): number {
  return Math.max(1, b.stackCount || 1);
}

export function totals(r: CutResult, kerf: number, minOffcut: number): Totals {
  let net = 0;
  let pieces = 0;
  let usable = 0;
  let usableCount = 0;
  for (const b of r.resultBars) {
    let barNet = 0;
    for (const p of b.resultBarPieces) barNet += Number(p.barText);
    net += barNet * times(b);
    pieces += b.resultBarPieces.length * times(b);
    const offcut = Math.max(0, b.onStockLength - barNet - b.resultBarPieces.length * kerf);
    if (minOffcut > 0 && offcut >= minOffcut) {
      usable += offcut * times(b);
      usableCount += times(b);
    }
  }
  const kerfLoss = pieces * kerf;
  const offcuts = Math.max(0, r.resultUsed - net - kerfLoss);
  return { material: r.resultUsed, net, pieces, kerfLoss, offcuts, usableOffcuts: usable, usableCount };
}

export function stockRows(r: CutResult, project: Project): StockRow[] {
  const byLength = new Map<number, StockRow>();
  for (const s of project.stockList) {
    if (s.stockLength === null) continue;
    const row = byLength.get(s.stockLength) ?? { length: s.stockLength, used: 0, available: 0, price: s.stockPrice };
    row.available = (row.available ?? 0) + (s.stockPcs ?? 0);
    byLength.set(s.stockLength, row);
  }
  for (const b of r.resultBars) {
    const row = byLength.get(b.onStockLength) ?? { length: b.onStockLength, used: 0, available: null, price: null };
    row.used += times(b);
    byLength.set(b.onStockLength, row);
  }
  return [...byLength.values()].sort((a, b) => b.length - a.length);
}

export function pieceRows(r: CutResult, project: Project): PieceRow[] {
  const rows: PieceRow[] = [];
  const row = (len: number) => {
    let x = rows.find((k) => Math.abs(k.length - len) < EPS);
    if (!x) {
      x = { length: len, ordered: 0, cut: 0, missing: 0 };
      rows.push(x);
    }
    return x;
  };
  for (const c of project.cutList) {
    if (c.cutLength !== null) row(c.cutLength).ordered += c.cutPcs ?? 0;
  }
  for (const b of r.resultBars) {
    for (const p of b.resultBarPieces) row(Number(p.barText)).cut += times(b);
  }
  for (const b of r.resultRemainingPieces) {
    for (const p of b.resultBarPieces) row(Number(p.barText)).missing += 1;
  }
  return rows.sort((a, b) => b.length - a.length);
}

/** Lista cięć: każdy unikalny rozkrój raz, z krotnością (najczęstsze na górze). */
export function cutPlan(r: CutResult, kerf: number): CutPlanRow[] {
  return [...r.resultBars]
    .sort((a, b) => times(b) - times(a))
    .map((b, i) => {
      const counts = new Map<number, number>();
      for (const p of b.resultBarPieces) {
        const len = Number(p.barText);
        counts.set(len, (counts.get(len) ?? 0) + 1);
      }
      const used = b.resultBarPieces.reduce((s, p) => s + Number(p.barText), 0);
      return {
        no: i + 1,
        stockLength: b.onStockLength,
        times: times(b),
        layout: [...counts.entries()].sort((a, c) => c[0] - a[0]).map(([length, count]) => ({ length, count })),
        pieces: b.resultBarPieces.length,
        offcut: Math.max(0, b.onStockLength - used - b.resultBarPieces.length * kerf),
      };
    });
}

export function metrics1D(r: CutResult): Metrics {
  const missing = r.resultRemainingPieces.reduce((s, b) => s + b.resultBarPieces.length, 0);
  return {
    units: r.resultBars.reduce((s, b) => s + times(b), 0),
    material: r.resultUsed,
    utilization: r.resultUsedProcent,
    waste: r.resultWaste,
    cost: r.resultCostOveral ?? 0,
    cuts: r.resultCutCount,
    patterns: r.patternCount ?? r.resultBars.length,
    missing,
  };
}

export function label1D(p: Project, r: CutResult): string {
  const algo = t(ALGORITHMS.find((a) => a.id === (r.algorithm ?? p.cutOptions.algorithm))?.label ?? 'First Fit');
  const kerf = p.cutOptions.optionSzrank ? ` · ${t('rzaz')} ${p.cutOptions.optionSzrank}` : '';
  const stock = p.stockList.map((s) => s.stockLength).filter(Boolean).join('/');
  return `${algo}${kerf} · ${t('surowiec')} ${stock}`;
}

/** Kąty cięcia dla długości (pierwsza pozycja listy o tej długości); null = proste końce. */
export function anglesFor(project: Project, length: number): { left: number; right: number } | null {
  const c = project.cutList.find((x) => x.cutLength !== null && Math.abs(x.cutLength - length) < 1e-6);
  const left = c?.angleLeft ?? 0;
  const right = c?.angleRight ?? 0;
  return left || right ? { left, right } : null;
}
