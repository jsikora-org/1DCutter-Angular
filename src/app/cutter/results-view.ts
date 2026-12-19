import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CutOptions, CutResult, ResultBar, ResultPiece } from '../core/models';
import { expandBars, groupRemaining, remainingPieceCount } from '../core/results';

@Component({
  selector: 'app-results-view',
  imports: [DecimalPipe, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './results-view.html',
  styleUrl: './results-view.scss',
})
export class ResultsView {
  readonly result = input<CutResult | null>(null);
  readonly options = input.required<CutOptions>();

  protected readonly grouped = computed(() => this.options().optionStackResult);

  protected readonly bars = computed<ResultBar[]>(() => {
    const r = this.result();
    if (!r) return [];
    return this.grouped() ? r.resultBars : expandBars(r.resultBars);
  });

  protected readonly patterns = computed(() => this.result()?.resultBars.length ?? 0);

  protected readonly barCount = computed(() =>
    (this.result()?.resultBars ?? []).reduce((sum, b) => sum + Math.max(1, b.stackCount || 1), 0),
  );

  protected readonly neededStock = computed(() =>
    Object.entries(this.result()?.resultNeededStock ?? {})
      .map(([length, count]) => ({ length: Number(length), count }))
      .sort((a, b) => b.length - a.length),
  );

  protected readonly remaining = computed(() => groupRemaining(this.result()?.resultRemainingPieces ?? []));
  protected readonly remainingCount = computed(() => remainingPieceCount(this.result()?.resultRemainingPieces ?? []));

  protected pieceLabel(pieces: ResultPiece[]): string {
    return pieces.map((p) => p.barText).join(' + ');
  }

  /** Szerokość rzazu w % długości pręta (odstęp między kawałkami). */
  protected kerfPercent(bar: ResultBar): number {
    const kerf = this.options().optionSzrank ?? 0;
    return bar.onStockLength > 0 ? (kerf / bar.onStockLength) * 100 : 0;
  }

  protected wastePercent(bar: ResultBar): number {
    return bar.onStockLength > 0 ? Math.max(0, (bar.freeSpaceOnStock / bar.onStockLength) * 100) : 0;
  }
}
