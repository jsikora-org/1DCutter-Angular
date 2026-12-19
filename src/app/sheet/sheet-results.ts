import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UNIT_PIPES } from '../core/units';
import { PrintService } from '../shared/print.service';
import { SheetLabels } from './labels';
import { partColor } from './models';
import { SheetDetailsData, SheetDetailsDialog } from './sheet-details';
import { SheetSvg } from './sheet-svg';
import { SheetStore } from './sheet.store';
import { TPipe } from '../core/i18n';

@Component({
  selector: 'app-sheet-results',
  imports: [TPipe, DecimalPipe, MatButtonModule, MatIconModule, MatSlideToggleModule, MatTooltipModule, SheetSvg, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet-results.html',
  styleUrl: './sheet-results.scss',
})
export class SheetResults {
  protected readonly store = inject(SheetStore);
  private readonly dialog = inject(MatDialog);
  private readonly printer = inject(PrintService);

  protected readonly showCuts = signal(false);
  protected readonly showNumbers = signal(true);

  protected readonly result = this.store.results;
  protected readonly parts = computed(() => this.store.project().parts);
  protected readonly priced = computed(() => this.store.project().options.price);
  protected readonly unplacedCount = computed(() => (this.result()?.unplaced ?? []).reduce((s, u) => s + u.count, 0));
  protected readonly usedStock = computed(() => (this.result()?.stock ?? []).filter((s) => s.used > 0));
  /** Numer pierwszej płyty danego układu (płyty liczone z krotnościami). */
  protected readonly firstSheetNo = computed(() => {
    let n = 1;
    return (this.result()?.sheets ?? []).map((s) => {
      const first = n;
      n += s.count;
      return first;
    });
  });

  protected color(i: number): string {
    return partColor(i);
  }

  protected openDetails(): void {
    const r = this.result();
    if (!r) return;
    const data: SheetDetailsData = { result: r, project: this.store.project(), currency: this.store.currency() };
    this.dialog.open(SheetDetailsDialog, { data, width: '1000px', maxWidth: '96vw', autoFocus: false });
  }

  protected printLabels(): void {
    const r = this.result();
    if (r) this.printer.print(SheetLabels, { result: r, project: this.store.project() });
  }
}
