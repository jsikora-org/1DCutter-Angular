import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { UNIT_PIPES, UnitService } from '../core/units';
import { Cut, SheetLayout, partColor } from '../sheet/models';
import { SheetSvg } from '../sheet/sheet-svg';
import { SheetStore } from '../sheet/sheet.store';
import { ScreenWakeLock, setDone, toggle } from './progress';
import { TPipe, t } from '../core/i18n';

interface WorkSheet {
  no: number;
  layout: SheetLayout;
}

/** Tryb warsztatowy 2D: płyta po płycie, cięcie po cięciu, odhaczanie formatek dotknięciem. */
@Component({
  selector: 'app-workshop-2d',
  imports: [TPipe, RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, SheetSvg, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workshop-2d.html',
  styleUrls: ['./workshop.scss', './workshop-2d.scss'],
})
export class Workshop2D implements OnDestroy {
  protected readonly store = inject(SheetStore);
  private readonly units = inject(UnitService);
  private readonly wake = new ScreenWakeLock();
  protected readonly awake = signal(false);

  protected readonly sheets = computed<WorkSheet[]>(() => {
    const r = this.store.results();
    if (!r) return [];
    const out: WorkSheet[] = [];
    r.sheets.forEach((layout) => {
      for (let k = 0; k < layout.count; k++) out.push({ no: out.length + 1, layout });
    });
    return out;
  });

  protected readonly done = computed(() => new Set(this.store.progress().done));
  protected readonly totalParts = computed(() => this.sheets().reduce((s, x) => s + x.layout.parts.length, 0));
  protected readonly doneParts = computed(() =>
    this.sheets().reduce((s, x) => s + x.layout.parts.filter((_, i) => this.done().has(key(x.no, i))).length, 0),
  );

  protected readonly index = computed(() => {
    const p = this.store.progress();
    const n = this.sheets().length;
    if (n === 0) return 0;
    if (p.sheet !== undefined && p.sheet < n) return p.sheet;
    const firstOpen = this.sheets().findIndex((s) => s.layout.parts.some((_, i) => !this.done().has(key(s.no, i))));
    return firstOpen < 0 ? n - 1 : firstOpen;
  });
  protected readonly sheet = computed(() => this.sheets()[this.index()] ?? null);
  protected readonly cuts = computed<Cut[]>(() => this.sheet()?.layout.cuts ?? []);
  protected readonly cut = computed(() => {
    const c = this.store.progress().cut ?? 1;
    return Math.min(Math.max(1, c), Math.max(1, this.cuts().length));
  });
  protected readonly currentCut = computed(() => this.cuts().find((c) => c.order === this.cut()) ?? null);
  protected readonly sheetDone = computed(() => {
    const s = this.sheet();
    return s ? new Set(s.layout.parts.map((_, i) => i).filter((i) => this.done().has(key(s.no, i)))) : new Set<number>();
  });
  protected readonly sheetComplete = computed(() => !!this.sheet() && this.sheetDone().size === this.sheet()!.layout.parts.length);

  constructor() {
    void this.toggleAwake();
  }

  ngOnDestroy(): void {
    void this.wake.disable();
    void this.store.flush();
  }

  protected color(i: number): string {
    return partColor(i);
  }

  protected describe(c: Cut): string {
    const horizontal = c.y1 === c.y2;
    return horizontal
      ? t('Poziome — {0} od górnej krawędzi płyty, długość {1}', this.units.format(c.y1), this.units.format(c.length))
      : t('Pionowe — {0} od lewej krawędzi płyty, długość {1}', this.units.format(c.x1), this.units.format(c.length));
  }

  protected goSheet(i: number): void {
    const n = this.sheets().length;
    if (i < 0 || i >= n) return;
    this.store.updateProgress((p) => ({ ...p, sheet: i, cut: 1 }));
  }

  protected step(delta: number): void {
    const next = this.cut() + delta;
    if (next < 1 || next > this.cuts().length) return;
    this.store.updateProgress((p) => ({ ...p, sheet: this.index(), cut: next }));
  }

  protected tapPart(i: number): void {
    const s = this.sheet();
    if (s) this.store.updateProgress((p) => ({ ...toggle(p, key(s.no, i)), sheet: this.index() }));
  }

  protected finishSheet(): void {
    const s = this.sheet();
    if (!s) return;
    const keys = s.layout.parts.map((_, i) => key(s.no, i));
    const next = Math.min(this.index() + 1, this.sheets().length - 1);
    this.store.updateProgress((p) => ({ ...setDone(p, keys, true), sheet: next, cut: 1 }));
  }

  protected reset(): void {
    if (confirm(t('Wyzerować postęp?'))) this.store.updateProgress(() => ({ done: [] }));
  }

  protected async toggleAwake(): Promise<void> {
    if (this.awake()) {
      await this.wake.disable();
      this.awake.set(false);
    } else {
      this.awake.set(await this.wake.enable());
    }
  }

  protected partKey(i: number): string {
    return key(this.sheet()?.no ?? 0, i);
  }
}

function key(sheetNo: number, partIndex: number): string {
  return `s${sheetNo}-p${partIndex}`;
}
