import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { CutResult, Project } from '../core/models';
import { PrintService } from '../shared/print.service';
import { UNIT_PIPES, UnitService } from '../core/units';
import { anglesFor, cutPlan, pieceRows, stockRows, totals } from './summary';
import { TPipe } from '../core/i18n';

/** Zestawienia 1D (surowiec, odcinki, lista cięć) — w dialogu i na wydruku. */
@Component({
  selector: 'app-oned-details',
  imports: [TPipe, DatePipe, DecimalPipe, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = result();
    <div class="details">
      <header class="print-only">
        <h1>{{ project().projectName }}</h1>
        <p>{{ 'Rozkrój 1D ·' | t }} {{ today | date: 'dd.MM.yyyy' }}</p>
      </header>

      <div class="tables">
        <section>
          <h3>{{ 'Surowiec' | t }}</h3>
          <table class="tbl">
            <thead><tr><th>{{ 'Długość [' | t }}{{ units.symbol() }}]</th><th>{{ 'Zużyte' | t }}</th><th>{{ 'Dostępne' | t }}</th><th>{{ 'Zostaje' | t }}</th>@if (price()) { <th>{{ 'Koszt' | t }}</th> }</tr></thead>
            <tbody>
              @for (s of stock(); track s.length) {
                <tr [class.muted]="s.used === 0">
                  <td class="mono">{{ s.length | len: 'bare' }}</td>
                  <td class="mono"><b>{{ s.used }}</b></td>
                  <td class="mono">{{ s.available ?? '—' }}</td>
                  <td class="mono">{{ s.available === null ? '—' : s.available - s.used }}</td>
                  @if (price()) { <td class="mono">{{ (s.price ?? 0) * s.used | number: '1.2-2' }} {{ currency() }}</td> }
                </tr>
              }
            </tbody>
          </table>
        </section>
        <section>
          <h3>{{ 'Odcinki' | t }}</h3>
          <table class="tbl">
            <thead><tr><th>{{ 'Długość [' | t }}{{ units.symbol() }}]</th>@if (hasAngles()) { <th>{{ 'Kąty' | t }}</th> }<th>{{ 'Zamówione' | t }}</th><th>{{ 'Wycięte' | t }}</th><th>{{ 'Brakuje' | t }}</th></tr></thead>
            <tbody>
              @for (p of pieces(); track p.length) {
                <tr [class.warn]="p.missing > 0">
                  <td class="mono">{{ p.length | len: 'bare' }}</td>
                  @if (hasAngles()) { <td class="mono">@if (angles(p.length); as a) { ∠{{ a.left }}°/{{ a.right }}° } @else { — }</td> }
                  <td class="mono">{{ p.ordered }}</td>
                  <td class="mono"><b>{{ p.cut }}</b></td>
                  <td class="mono">{{ p.missing || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      </div>

      <section>
        <h3>{{ 'Lista cięć' | t }} <span class="dim">{{ '— każdy rozkrój raz, z liczbą powtórzeń' | t }}</span></h3>
        <table class="tbl">
          <thead><tr><th>#</th><th>{{ 'Pręt [' | t }}{{ units.symbol() }}]</th><th>{{ 'Ile razy' | t }}</th><th>{{ 'Rozkrój' | t }}</th><th>{{ 'Resztka / pręt' | t }}</th><th class="print-only">✓</th></tr></thead>
          <tbody>
            @for (row of plan(); track row.no) {
              <tr>
                <td class="mono dim">{{ row.no }}</td>
                <td class="mono">{{ row.stockLength | len: 'bare' }}</td>
                <td class="mono"><b>{{ row.times }}×</b></td>
                <td class="mono">
                  @for (l of row.layout; track l.length; let last = $last) {
                    <span class="nowrap">{{ l.count }} × {{ l.length | len: 'bare' }}</span>@if (!last) { <span class="dim"> + </span> }
                  }
                </td>
                <td class="mono">{{ row.offcut | len: 'bare' }}</td>
                <td class="print-only box"></td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <p class="dim foot">
        {{ 'Materiał' | t }} {{ t().material | len }} {{ '· odcinki' | t }} {{ t().net | len }} {{ '· rzaz' | t }} {{ t().kerfLoss | len }}
        {{ '· resztki' | t }} {{ t().offcuts | len }} {{ '· cięć' | t }} {{ r.resultCutCount }}
      </p>
    </div>
  `,
  styleUrl: './details.scss',
})
export class OneDDetails {
  readonly result = input.required<CutResult>();
  readonly project = input.required<Project>();
  readonly currency = input('zł');

  protected readonly today = new Date();
  protected readonly units = inject(UnitService);
  protected readonly price = computed(() => this.project().cutOptions.optionPrice);
  private readonly kerf = computed(() => this.project().cutOptions.optionSzrank ?? 0);
  protected readonly stock = computed(() => stockRows(this.result(), this.project()));
  protected readonly pieces = computed(() => pieceRows(this.result(), this.project()));
  protected readonly plan = computed(() => cutPlan(this.result(), this.kerf()));
  protected readonly hasAngles = computed(() => this.project().cutList.some((c) => (c.angleLeft ?? 0) > 0 || (c.angleRight ?? 0) > 0));

  protected angles(length: number) {
    return anglesFor(this.project(), length);
  }

  protected readonly t = computed(() => totals(this.result(), this.kerf(), this.project().cutOptions.optionMinOffcut));
}

export interface OneDDetailsData {
  result: CutResult;
  project: Project;
  currency: string;
}

@Component({
  selector: 'app-oned-details-dialog',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, OneDDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Szczegóły i lista cięć</h2>
    <mat-dialog-content>
      <app-oned-details [result]="data.result" [project]="data.project" [currency]="data.currency" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Zamknij</button>
      <button mat-flat-button type="button" (click)="print()"><mat-icon>print</mat-icon> Drukuj / PDF</button>
    </mat-dialog-actions>
  `,
})
export class OneDDetailsDialog {
  protected readonly data = inject<OneDDetailsData>(MAT_DIALOG_DATA);
  private readonly printer = inject(PrintService);

  protected print(): void {
    this.printer.print(OneDDetails, { result: this.data.result, project: this.data.project, currency: this.data.currency });
  }
}
