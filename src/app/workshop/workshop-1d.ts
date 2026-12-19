import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ProjectStore } from '../core/project.store';
import { UNIT_PIPES } from '../core/units';
import { cutPlan } from '../cutter/summary';
import { ScreenWakeLock, setDone, toggle } from './progress';
import { TPipe, t } from '../core/i18n';

interface WorkBar {
  key: string;
  no: number;
  stockLength: number;
  layout: { length: number; count: number }[];
  offcut: number;
  /** Ten sam rozkrój co poprzedni pręt (bez przestawiania ogranicznika). */
  same: boolean;
}

/** Tryb warsztatowy 1D: pręt po pręcie, duże kafelki, odhaczanie dotknięciem. */
@Component({
  selector: 'app-workshop-1d',
  imports: [TPipe, RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workshop-1d.html',
  styleUrls: ['./workshop.scss', './workshop-1d.scss'],
})
export class Workshop1D implements OnDestroy {
  protected readonly store = inject(ProjectStore);
  private readonly wake = new ScreenWakeLock();
  protected readonly awake = signal(false);
  protected readonly hideDone = signal(false);

  protected readonly bars = computed<WorkBar[]>(() => {
    const r = this.store.results();
    if (!r) return [];
    const out: WorkBar[] = [];
    let no = 0;
    cutPlan(r, this.store.project().cutOptions.optionSzrank ?? 0).forEach((row) => {
      for (let k = 0; k < row.times; k++) {
        no++;
        out.push({ key: `b${no}`, no, stockLength: row.stockLength, layout: row.layout, offcut: row.offcut, same: k > 0 });
      }
    });
    return out;
  });

  protected readonly done = computed(() => new Set(this.store.progress().done));
  protected readonly doneCount = computed(() => this.bars().filter((b) => this.done().has(b.key)).length);
  protected readonly current = computed(() => this.bars().find((b) => !this.done().has(b.key))?.key ?? null);
  protected readonly visible = computed(() => (this.hideDone() ? this.bars().filter((b) => !this.done().has(b.key)) : this.bars()));

  /** Kąty z listy odcinków (pierwsza pozycja o tej długości). */
  protected angles(length: number): string | null {
    const c = this.store.project().cutList.find((x) => x.cutLength !== null && Math.abs(x.cutLength - length) < 1e-6);
    const l = c?.angleLeft ?? 0;
    const r = c?.angleRight ?? 0;
    return l || r ? `∠${l}°/${r}°` : null;
  }

  constructor() {
    void this.toggleAwake();
  }

  ngOnDestroy(): void {
    void this.wake.disable();
    void this.store.flush();
  }

  protected tap(key: string): void {
    this.store.updateProgress((p) => toggle(p, key));
  }

  protected reset(): void {
    if (confirm(t('Wyzerować postęp?'))) this.store.updateProgress(() => ({ done: [] }));
  }

  protected all(): void {
    this.store.updateProgress((p) => setDone(p, this.bars().map((b) => b.key), true));
  }

  protected async toggleAwake(): Promise<void> {
    if (this.awake()) {
      await this.wake.disable();
      this.awake.set(false);
    } else {
      this.awake.set(await this.wake.enable());
    }
  }
}
