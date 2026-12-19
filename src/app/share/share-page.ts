import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, normalizeProject } from '../core/api';
import { Project } from '../core/models';
import { parseResults } from '../core/results';
import { UNIT_PIPES } from '../core/units';
import { ResultsView } from '../cutter/results-view';
import { SheetProject } from '../sheet/models';
import { SheetDetailsData, SheetDetailsDialog } from '../sheet/sheet-details';
import { normalizeSheetProject, parseResult2D } from '../sheet/sheet-api';
import { SheetSvg } from '../sheet/sheet-svg';
import { TPipe } from '../core/i18n';

interface Shared {
  mode: '1D' | '2D';
  project: unknown;
}

/** Publiczny podgląd udostępnionego projektu (tylko do odczytu). */
@Component({
  selector: 'app-share-page',
  imports: [TPipe, DatePipe, DecimalPipe, RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, ResultsView, SheetSvg, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './share-page.html',
  styleUrl: './share-page.scss',
})
export class SharePage {
  readonly token = input.required<string>();

  private readonly http = inject(HttpClient);
  private readonly dialog = inject(MatDialog);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly oneD = signal<Project | null>(null);
  protected readonly twoD = signal<SheetProject | null>(null);
  protected readonly highlighted = signal<number | null>(null);

  protected readonly result1D = computed(() => parseResults(this.oneD()?.projectResults ?? null));
  protected readonly result2D = computed(() => parseResult2D(this.twoD()?.projectResults ?? null));

  async ngOnInit(): Promise<void> {
    try {
      const shared = await firstValueFrom(this.http.get<Shared>(`${API}/share/${encodeURIComponent(this.token())}`));
      if (shared.mode === '1D') this.oneD.set(normalizeProject(shared.project as Project));
      else this.twoD.set(normalizeSheetProject(shared.project as SheetProject));
    } catch {
      this.error.set('Link jest nieprawidłowy albo został wyłączony.');
    } finally {
      this.loading.set(false);
    }
  }

  protected details2D(): void {
    const p = this.twoD();
    const r = this.result2D();
    if (!p || !r) return;
    const data: SheetDetailsData = { result: r, project: p, currency: 'zł' };
    this.dialog.open(SheetDetailsDialog, { data, width: '1000px', maxWidth: '96vw', autoFocus: false });
  }
}
