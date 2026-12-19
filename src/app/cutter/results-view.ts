import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ALGORITHMS, CutResult, Project, ResultBar } from '../core/models';
import { expandBars, groupRemaining, remainingPieceCount } from '../core/results';
import { UNIT_PIPES, UnitService } from '../core/units';
import { OneDDetailsData, OneDDetailsDialog } from './details';
import { anglesFor, times, totals } from './summary';
import { TPipe } from '../core/i18n';

@Component({
  selector: 'app-results-view',
  imports: [TPipe, DecimalPipe, MatButtonModule, MatIconModule, MatTooltipModule, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './results-view.html',
  styleUrl: './results-view.scss',
})
export class ResultsView {
  readonly result = input<CutResult | null>(null);
  readonly project = input.required<Project>();
  readonly currency = input('zł');

  private readonly dialog = inject(MatDialog);

  protected readonly options = computed(() => this.project().cutOptions);
  protected readonly grouped = computed(() => this.options().optionStackResult);
  private readonly kerf = computed(() => this.options().optionSzrank ?? 0);
  protected readonly minOffcut = computed(() => this.options().optionMinOffcut ?? 0);

  protected readonly bars = computed<ResultBar[]>(() => {
    const r = this.result();
    if (!r) return [];
    return this.grouped() ? r.resultBars : expandBars(r.resultBars);
  });

  protected readonly patterns = computed(() => this.result()?.patternCount ?? this.result()?.resultBars.length ?? 0);
  protected readonly barCount = computed(() => (this.result()?.resultBars ?? []).reduce((sum, b) => sum + times(b), 0));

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

  protected readonly totals = computed(() => {
    const r = this.result();
    return r ? totals(r, this.kerf(), this.minOffcut()) : null;
  });

  protected readonly remaining = computed(() => groupRemaining(this.result()?.resultRemainingPieces ?? []));
  protected readonly remainingCount = computed(() => remainingPieceCount(this.result()?.resultRemainingPieces ?? []));

  private readonly units = inject(UnitService);

  protected pieceLabel(pieces: { barText: string }[]): string {
    return pieces.map((p) => this.units.format(Number(p.barText), true)).join(' + ');
  }

  protected kerfPercent(bar: ResultBar): number {
    return bar.onStockLength > 0 ? (this.kerf() / bar.onStockLength) * 100 : 0;
  }

  protected wastePercent(bar: ResultBar): number {
    return bar.onStockLength > 0 ? Math.max(0, (bar.freeSpaceOnStock / bar.onStockLength) * 100) : 0;
  }

  protected isUsable(bar: ResultBar): boolean {
    return this.minOffcut() > 0 && bar.freeSpaceOnStock >= this.minOffcut();
  }

  /** Skośne końce kawałka (trapez) dla cięć pod kątem; pasek ma 28 px wysokości. */
  protected clip(barText: string): string | null {
    const a = anglesFor(this.project(), Number(barText));
    if (!a) return null;
    const l = Math.round(28 * Math.tan((a.left * Math.PI) / 180));
    const r = Math.round(28 * Math.tan((a.right * Math.PI) / 180));
    return `polygon(${l}px 0, calc(100% - ${r}px) 0, 100% 100%, 0 100%)`;
  }

  protected openDetails(): void {
    const r = this.result();
    if (!r) return;
    const data: OneDDetailsData = { result: r, project: this.project(), currency: this.currency() };
    this.dialog.open(OneDDetailsDialog, { data, width: '900px', maxWidth: '95vw', autoFocus: false });
  }
}
