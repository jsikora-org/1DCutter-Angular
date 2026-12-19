import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ALGORITHMS, CutResult, Project, ResultBar } from '../core/models';
import { expandBars, groupRemaining, remainingPieceCount } from '../core/results';

interface StockRow {
  length: number;
  used: number;
  available: number | null;
  price: number | null;
}

interface PieceRow {
  length: number;
  ordered: number;
  cut: number;
  missing: number;
}

interface CutPlanRow {
  no: number;
  stockLength: number;
  times: number;
  /** "2 × 1180 + 1 × 970" */
  layout: { length: number; count: number }[];
  pieces: number;
  offcut: number;
}

const EPS = 1e-6;

@Component({
  selector: 'app-results-view',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './results-view.html',
  styleUrl: './results-view.scss',
})
export class ResultsView {
  readonly result = input<CutResult | null>(null);
  readonly project = input.required<Project>();

  protected readonly options = computed(() => this.project().cutOptions);
  protected readonly grouped = computed(() => this.options().optionStackResult);
  private readonly kerf = computed(() => this.options().optionSzrank ?? 0);

  protected readonly bars = computed<ResultBar[]>(() => {
    const r = this.result();
    if (!r) return [];
    return this.grouped() ? r.resultBars : expandBars(r.resultBars);
  });

  protected readonly patterns = computed(() => this.result()?.patternCount ?? this.result()?.resultBars.length ?? 0);

  protected readonly barCount = computed(() =>
    (this.result()?.resultBars ?? []).reduce((sum, b) => sum + times(b), 0),
  );

  protected readonly algorithmLabel = computed(() => {
    const id = this.result()?.algorithm ?? 'FIRST_FIT';
    return ALGORITHMS.find((a) => a.id === id)?.label ?? id;
  });

  /** Ile % wynik jest powyżej dolnej granicy LP (materiał albo koszt). */
  protected readonly gapPercent = computed(() => {
    const r = this.result();
    if (!r?.lowerBound || r.lowerBound <= 0) return null;
    const value = r.lowerBoundKind === 'cost' ? r.resultCostOveral : r.resultUsed;
    return Math.max(0, (value / r.lowerBound - 1) * 100);
  });

  /** Bilans długości: materiał = odcinki netto + rzazy + resztki. */
  protected readonly totals = computed(() => {
    const r = this.result();
    if (!r) return null;
    let net = 0;
    let pieces = 0;
    for (const b of r.resultBars) {
      for (const p of b.resultBarPieces) {
        net += Number(p.barText) * times(b);
      }
      pieces += b.resultBarPieces.length * times(b);
    }
    const kerfLoss = pieces * this.kerf();
    const offcuts = Math.max(0, r.resultUsed - net - kerfLoss);
    return { material: r.resultUsed, net, pieces, kerfLoss, offcuts };
  });

  protected readonly stockRows = computed<StockRow[]>(() => {
    const r = this.result();
    if (!r) return [];
    const byLength = new Map<number, StockRow>();
    for (const s of this.project().stockList) {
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
  });

  protected readonly pieceRows = computed<PieceRow[]>(() => {
    const r = this.result();
    if (!r) return [];
    const rows = new Map<number, PieceRow>();
    const row = (len: number) => {
      const key = [...rows.keys()].find((k) => Math.abs(k - len) < EPS) ?? len;
      let x = rows.get(key);
      if (!x) {
        x = { length: key, ordered: 0, cut: 0, missing: 0 };
        rows.set(key, x);
      }
      return x;
    };
    for (const c of this.project().cutList) {
      if (c.cutLength !== null) row(c.cutLength).ordered += c.cutPcs ?? 0;
    }
    for (const b of r.resultBars) {
      for (const p of b.resultBarPieces) row(Number(p.barText)).cut += times(b);
    }
    for (const b of r.resultRemainingPieces) {
      for (const p of b.resultBarPieces) row(Number(p.barText)).missing += 1;
    }
    return [...rows.values()].sort((a, b) => b.length - a.length);
  });

  /** Lista cięć: każdy unikalny rozkrój raz, z krotnością — do wydruku na warsztat. */
  protected readonly cutPlan = computed<CutPlanRow[]>(() => {
    const r = this.result();
    if (!r) return [];
    return [...r.resultBars]
      .sort((a, b) => times(b) - times(a))
      .map((b, i) => {
        const counts = new Map<number, number>();
        for (const p of b.resultBarPieces) {
          const len = Number(p.barText);
          counts.set(len, (counts.get(len) ?? 0) + 1);
        }
        const layout = [...counts.entries()].sort((a, c) => c[0] - a[0]).map(([length, count]) => ({ length, count }));
        const used = b.resultBarPieces.reduce((s, p) => s + Number(p.barText), 0);
        const pieces = b.resultBarPieces.length;
        return {
          no: i + 1,
          stockLength: b.onStockLength,
          times: times(b),
          layout,
          pieces,
          offcut: Math.max(0, b.onStockLength - used - pieces * this.kerf()),
        };
      });
  });

  protected readonly remaining = computed(() => groupRemaining(this.result()?.resultRemainingPieces ?? []));
  protected readonly remainingCount = computed(() => remainingPieceCount(this.result()?.resultRemainingPieces ?? []));

  protected pieceLabel(pieces: { barText: string }[]): string {
    return pieces.map((p) => p.barText.replace(/\.0$/, '')).join(' + ');
  }

  /** Szerokość rzazu w % długości pręta (odstęp między kawałkami). */
  protected kerfPercent(bar: ResultBar): number {
    return bar.onStockLength > 0 ? (this.kerf() / bar.onStockLength) * 100 : 0;
  }

  protected wastePercent(bar: ResultBar): number {
    return bar.onStockLength > 0 ? Math.max(0, (bar.freeSpaceOnStock / bar.onStockLength) * 100) : 0;
  }

  protected print(): void {
    window.print();
  }
}

function times(b: ResultBar): number {
  return Math.max(1, b.stackCount || 1);
}
