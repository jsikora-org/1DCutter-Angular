import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { QuoteTotals } from './quote';

export interface QuoteDocument {
  number: string;
  date: Date;
  validUntil: Date;
  projectName: string;
  company: { name: string; details: string; logo: string | null };
  client: string;
  notes: string;
  currency: string;
  marginPct: number;
  vatPct: number;
  totals: QuoteTotals;
}

/** Wydruk wyceny (A4) — renderowany przez PrintService. Marża wliczona w ceny pozycji. */
@Component({
  selector: 'app-quote-print',
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let q = doc();
    <article class="quote">
      <header>
        <div class="company">
          @if (q.company.logo) { <img [src]="q.company.logo" alt="" class="logo" /> }
          <div>
            <b>{{ q.company.name }}</b>
            <pre>{{ q.company.details }}</pre>
          </div>
        </div>
        <div class="meta">
          <h1>Wycena</h1>
          <div>nr {{ q.number }}</div>
          <div>z dnia {{ q.date | date: 'dd.MM.yyyy' }}</div>
          <div>ważna do {{ q.validUntil | date: 'dd.MM.yyyy' }}</div>
        </div>
      </header>

      <section class="parties">
        <div><span class="label">Dla:</span><pre>{{ q.client || '—' }}</pre></div>
        <div><span class="label">Projekt:</span> {{ q.projectName }}</div>
      </section>

      <table>
        <thead><tr><th>#</th><th>Pozycja</th><th class="r">Ilość</th><th>j.m.</th><th class="r">Cena netto</th><th class="r">Wartość netto</th></tr></thead>
        <tbody>
          @for (l of q.totals.lines; track $index) {
            <tr>
              <td>{{ $index + 1 }}</td>
              <td>{{ l.name }}</td>
              <td class="r">{{ l.qty | number: '1.0-2' }}</td>
              <td>{{ l.unit }}</td>
              <td class="r">{{ withMargin(l.price) | number: '1.2-2' }}</td>
              <td class="r">{{ withMargin(l.qty * l.price) | number: '1.2-2' }}</td>
            </tr>
          }
        </tbody>
      </table>

      <table class="sum">
        <tr><td>Razem netto</td><td class="r">{{ q.totals.net | number: '1.2-2' }} {{ q.currency }}</td></tr>
        <tr><td>VAT {{ q.vatPct }}%</td><td class="r">{{ q.totals.vat | number: '1.2-2' }} {{ q.currency }}</td></tr>
        <tr class="gross"><td>Do zapłaty brutto</td><td class="r">{{ q.totals.gross | number: '1.2-2' }} {{ q.currency }}</td></tr>
      </table>

      @if (q.notes) {
        <section class="notes"><span class="label">Uwagi:</span><pre>{{ q.notes }}</pre></section>
      }
    </article>
  `,
  styles: `
    @page { size: A4; margin: 15mm; }
    .quote { color: #000; font-size: 10pt; font-family: 'Space Grotesk', sans-serif; }
    header { display: flex; justify-content: space-between; gap: 10mm; margin-bottom: 8mm; }
    .company { display: flex; gap: 4mm; align-items: flex-start; }
    .logo { max-width: 40mm; max-height: 22mm; object-fit: contain; }
    pre { font-family: inherit; white-space: pre-wrap; margin: 1mm 0 0; }
    .meta { text-align: right; }
    .meta h1 { margin: 0 0 2mm; font-size: 18pt; }
    .parties { display: flex; justify-content: space-between; gap: 10mm; margin-bottom: 6mm; }
    .label { color: #555; font-size: 8.5pt; display: block; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 4mm; }
    th, td { padding: 1.6mm 2mm; border-bottom: 0.2mm solid #bbb; text-align: left; }
    th { font-weight: 600; background: #f2f2f2; }
    .r { text-align: right; }
    .sum { width: 70mm; margin-left: auto; }
    .gross td { font-weight: 700; font-size: 11.5pt; border-top: 0.4mm solid #000; }
    .notes { margin-top: 6mm; }
  `,
})
export class QuotePrint {
  readonly doc = input.required<QuoteDocument>();

  /** Ceny na wydruku z doliczoną marżą (klient nie widzi marży osobno). */
  protected withMargin(v: number): number {
    return v * (1 + this.doc().marginPct / 100);
  }
}
