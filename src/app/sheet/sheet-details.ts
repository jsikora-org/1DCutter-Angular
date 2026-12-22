import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { UNIT_PIPES, UnitService } from '../core/units';
import { PrintService } from '../shared/print.service';
import { PlacedPart, Result2D, SheetLayout, SheetProject, partColor } from './models';
import { SheetSvg } from './sheet-svg';
import { TPipe, t } from '../core/i18n';
import { shapeOf } from '../shared/shape';
import { ShapeDrawing } from './shape-drawing';

interface PartGroup {
  partIndex: number;
  name: string;
  length: number;
  width: number;
  count: number;
  rotated: boolean;
}

/** Formatki zgrupowane w obrębie płyty (ta sama pozycja i orientacja). */
export function groupParts(parts: PlacedPart[]): PartGroup[] {
  const map = new Map<string, PartGroup>();
  for (const p of parts) {
    const key = `${p.partIndex}|${p.rotated}`;
    const g = map.get(key);
    if (g) g.count++;
    else map.set(key, { partIndex: p.partIndex, name: p.name || t('Formatka {0}', p.partIndex + 1), length: p.length, width: p.width, count: 1, rotated: p.rotated });
  }
  return [...map.values()].sort((a, b) => a.partIndex - b.partIndex);
}

/** Szczegóły 2D: każda płyta z podglądem, listą formatek i kolejnością cięć — w dialogu i na wydruku. */
@Component({
  selector: 'app-sheet-details',
  imports: [TPipe, DatePipe, DecimalPipe, SheetSvg, ShapeDrawing, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet-details.html',
  styleUrl: './sheet-details.scss',
})
export class SheetDetails {
  readonly result = input.required<Result2D>();
  readonly project = input.required<SheetProject>();
  readonly currency = input('zł');

  protected readonly today = new Date();
  protected readonly units = inject(UnitService);
  protected readonly groups = computed(() => this.result().sheets.map((s) => groupParts(s.parts)));
  protected readonly firstNo = computed(() => {
    let n = 1;
    return this.result().sheets.map((s) => {
      const first = n;
      n += s.count;
      return first;
    });
  });

  /** Ułożone formatki, które po rozcięciu płyty trzeba jeszcze dociąć do kształtu. */
  protected readonly shaped = computed(() => {
    const placed = new Set(this.result().sheets.flatMap((s) => s.parts.map((p) => p.partIndex)));
    return this.project().parts.flatMap((p, index) => {
      const outline = shapeOf(p);
      return outline && placed.has(index) ? [{ index, outline, name: p.name || t('Formatka {0}', index + 1), length: p.length!, width: p.width!, quantity: p.quantity }] : [];
    });
  });

  protected color(i: number): string {
    return partColor(i);
  }

  protected direction(c: { x1: number; x2: number }): string {
    return c.x1 === c.x2 ? t('pionowe') : t('poziome');
  }

  protected position(c: { x1: number; y1: number; x2: number }): number {
    return c.x1 === c.x2 ? c.x1 : c.y1;
  }

  protected range(l: SheetLayout, i: number): string {
    const first = this.firstNo()[i];
    return l.count > 1 ? `${first}–${first + l.count - 1}` : `${first}`;
  }
}

export interface SheetDetailsData {
  result: Result2D;
  project: SheetProject;
  currency: string;
}

@Component({
  selector: 'app-sheet-details-dialog',
  imports: [TPipe, MatButtonModule, MatDialogModule, MatIconModule, SheetDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'Szczegóły i lista cięć' | t }}</h2>
    <mat-dialog-content>
      <app-sheet-details [result]="data.result" [project]="data.project" [currency]="data.currency" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>{{ 'Zamknij' | t }}</button>
      <button mat-flat-button type="button" (click)="print()"><mat-icon>print</mat-icon> {{ 'Drukuj / PDF' | t }}</button>
    </mat-dialog-actions>
  `,
})
export class SheetDetailsDialog {
  protected readonly data = inject<SheetDetailsData>(MAT_DIALOG_DATA);
  private readonly printer = inject(PrintService);

  protected print(): void {
    this.printer.print(SheetDetails, { result: this.data.result, project: this.data.project, currency: this.data.currency });
  }
}
