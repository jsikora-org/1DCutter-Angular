import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Signal, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { HistoryEntry, Metrics, bestIndex } from './calc-history';
import { TPipe } from '../core/i18n';

export interface MetricDef {
  key: keyof Metrics;
  label: string;
  better: 'min' | 'max';
  format: (v: number) => string;
  /** Ukryj, gdy we wszystkich wariantach 0 (np. koszt bez cen). */
  hideZero?: boolean;
}

export interface HistoryDialogData {
  title: string;
  entries: Signal<HistoryEntry<unknown>[]>;
  metrics: MetricDef[];
  restore(id: string): void;
  remove(id: string): void;
}

/** Historia obliczeń: lista, przywracanie i porównanie do 3 wariantów obok siebie. */
@Component({
  selector: 'app-history-dialog',
  imports: [TPipe, DatePipe, MatButtonModule, MatDialogModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './history-dialog.html',
  styleUrl: './history-dialog.scss',
})
export class HistoryDialog {
  protected readonly data = inject<HistoryDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<HistoryDialog>);

  protected readonly selected = signal<string[]>([]);
  protected readonly comparing = signal(false);

  protected readonly compared = computed(() =>
    this.selected()
      .map((id) => this.data.entries().find((e) => e.id === id))
      .filter((e): e is HistoryEntry<unknown> => !!e)
      .sort((a, b) => a.at - b.at),
  );

  protected readonly rows = computed(() => {
    const entries = this.compared();
    return this.data.metrics
      .filter((m) => !m.hideZero || entries.some((e) => e.metrics[m.key] !== 0))
      .map((m) => {
        const values = entries.map((e) => e.metrics[m.key]);
        return { def: m, values, best: bestIndex(values, m.better) };
      });
  });

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? [...s.slice(1), id] : [...s, id]));
  }

  protected restore(id: string): void {
    this.data.restore(id);
    this.ref.close();
  }

  protected remove(id: string): void {
    this.data.remove(id);
    this.selected.update((s) => s.filter((x) => x !== id));
  }
}
