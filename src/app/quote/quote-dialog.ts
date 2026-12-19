import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../core/api';
import { ProjectStore } from '../core/project.store';
import { PrintService } from '../shared/print.service';
import { QuoteLine, QuoteSettings, QuoteSource, autoLines, parseSettings, quoteNumber, totals } from './quote';
import { QuotePrint, QuoteDocument } from './quote-print';
import { TPipe, t } from '../core/i18n';

export interface QuoteDialogData {
  projectName: string;
  source: QuoteSource;
}

const LOCAL_SETTINGS = 'onedcutter-quote-settings';
const LOCAL_COMPANY = 'onedcutter-quote-company';

@Component({
  selector: 'app-quote-dialog',
  imports: [TPipe, DecimalPipe, FormsModule, MatButtonModule, MatDialogModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quote-dialog.html',
  styleUrl: './quote-dialog.scss',
})
export class QuoteDialog {
  protected readonly data = inject<QuoteDialogData>(MAT_DIALOG_DATA);
  private readonly store = inject(ProjectStore);
  private readonly api = inject(Api);
  private readonly printer = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

  protected readonly loggedIn = this.store.loggedIn;
  protected readonly currency = this.store.currency;
  protected readonly s = signal<QuoteSettings>(
    parseSettings(this.loggedIn() ? this.store.user()?.quoteSettings : localStorage.getItem(LOCAL_SETTINGS)),
  );

  protected companyName = '';
  protected companyDetails = '';
  protected readonly logo = signal<string | null>(null);
  protected client = '';
  protected readonly number = quoteNumber();
  protected readonly pending = signal(false);

  /** Pozycje automatyczne (edytowalne ceny) + własne. */
  protected readonly lines = signal<QuoteLine[]>([]);
  protected readonly result = computed(() => totals(this.lines(), this.s().marginPct, this.s().vatPct));

  constructor() {
    const u = this.store.user();
    if (this.loggedIn()) {
      this.companyName = u?.companyName ?? '';
      this.companyDetails = u?.companyDetails ?? '';
      if (u?.hasLogo) firstValueFrom(this.api.getLogo()).then((l) => this.logo.set(l)).catch(() => undefined);
    } else {
      try {
        const c = JSON.parse(localStorage.getItem(LOCAL_COMPANY) ?? '{}');
        this.companyName = c.name ?? '';
        this.companyDetails = c.details ?? '';
        this.logo.set(c.logo ?? null);
      } catch {
        // brak zapisanych danych
      }
    }
    this.rebuild();
  }

  /** Przelicza pozycje automatyczne po zmianie stawek (własne pozycje zostają). */
  protected rebuild(): void {
    this.lines.set([...autoLines(this.data.source, this.s()), ...this.s().extraLines.map((l) => ({ ...l }))]);
  }

  protected setRate(key: keyof QuoteSettings, value: string): void {
    const n = Number(value.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return;
    this.s.update((s) => ({ ...s, [key]: n }));
    if (key === 'edgePricePerM' || key === 'cutPricePerM' || key === 'cutPricePerCut') this.rebuild();
  }

  protected setNotes(value: string): void {
    this.s.update((s) => ({ ...s, notes: value }));
  }

  protected updateLine(i: number, key: keyof QuoteLine, value: string): void {
    this.lines.update((ls) =>
      ls.map((l, k) => (k !== i ? l : { ...l, [key]: key === 'name' || key === 'unit' ? value : Number(value.replace(',', '.')) || 0 })),
    );
  }

  protected addLine(): void {
    this.lines.update((ls) => [...ls, { name: t('Robocizna'), qty: 1, unit: 'h', price: 0 }]);
  }

  protected removeLine(i: number): void {
    this.lines.update((ls) => ls.filter((_, k) => k !== i));
  }

  protected async onLogo(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      this.snack.open(t('Logo jest za duże (maks. 400 kB).'), t('OK'), { duration: 4000 });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => this.logo.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  /** Stawki, marża, VAT, uwagi, własne pozycje (bez automatycznych) i dane firmy jako domyślne. */
  protected async saveDefaults(): Promise<void> {
    const auto = autoLines(this.data.source, this.s()).length;
    const settings: QuoteSettings = { ...this.s(), extraLines: this.lines().slice(auto) };
    this.pending.set(true);
    try {
      if (this.loggedIn()) {
        const u = await firstValueFrom(
          this.api.updateUser({ quoteSettings: JSON.stringify(settings), companyName: this.companyName, companyDetails: this.companyDetails }),
        );
        await firstValueFrom(this.api.setLogo(this.logo()));
        this.store.user.set({ ...u, hasLogo: !!this.logo() });
      } else {
        localStorage.setItem(LOCAL_SETTINGS, JSON.stringify(settings));
        localStorage.setItem(LOCAL_COMPANY, JSON.stringify({ name: this.companyName, details: this.companyDetails, logo: this.logo() }));
      }
      this.snack.open(t('Zapisano jako domyślne.'), undefined, { duration: 2500 });
    } catch (e) {
      this.snack.open(t(errorMessage(e)), t('OK'), { duration: 5000 });
    } finally {
      this.pending.set(false);
    }
  }

  protected print(): void {
    const date = new Date();
    const doc: QuoteDocument = {
      number: this.number,
      date,
      validUntil: new Date(date.getTime() + this.s().validityDays * 86_400_000),
      projectName: this.data.projectName,
      company: { name: this.companyName, details: this.companyDetails, logo: this.logo() },
      client: this.client,
      notes: this.s().notes,
      currency: this.currency(),
      marginPct: this.s().marginPct,
      vatPct: this.s().vatPct,
      totals: this.result(),
    };
    this.printer.print(QuotePrint, { doc });
  }

  protected val(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
}
