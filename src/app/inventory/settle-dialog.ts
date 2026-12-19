import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { UNIT_PIPES } from '../core/units';
import { InventoryStore, InventoryUsage, Offcut, OffcutKind } from './inventory.store';
import { TPipe } from '../core/i18n';

export interface SettleDialogData {
  kind: OffcutKind;
  used: (InventoryUsage & { label: string })[];
  proposals: Offcut[];
  /** Po udanym rozliczeniu — oznacz wynik jako rozliczony. */
  done(): void;
}

/** Rozliczenie cięcia z magazynem: zdejmij zużyte resztki, dodaj nowe użyteczne. */
@Component({
  selector: 'app-settle-dialog',
  imports: [TPipe, MatButtonModule, MatDialogModule, MatIconModule, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'Rozliczenie cięcia z magazynem' | t }}</h2>
    <mat-dialog-content class="content">
      <h3><mat-icon>remove_circle_outline</mat-icon> {{ 'Zużyte resztki z magazynu' | t }}</h3>
      @for (u of data.used; track u.id; let i = $index) {
        <label class="row"><input type="checkbox" [checked]="useOn()[i]" (change)="flip(useOn, i)" /> {{ u.label | t }} × {{ u.quantity }}</label>
      } @empty {
        <p class="dim">{{ 'Do tego cięcia nie użyto resztek z magazynu.' | t }}</p>
      }

      <h3><mat-icon>add_circle_outline</mat-icon> {{ 'Nowe resztki do magazynu' | t }}</h3>
      @for (o of data.proposals; track $index; let i = $index) {
        <label class="row">
          <input type="checkbox" [checked]="addOn()[i]" (change)="flip(addOn, i)" />
          <span class="mono">@if (o.width) { {{ o.length | len: 'bare' }} × {{ o.width | len }} } @else { {{ o.length | len }} }</span>
          × {{ o.quantity }} @if (o.material || o.thickness) { <span class="dim">· {{ o.material ?? '' }} {{ o.thickness ? (o.thickness | len) : '' }}</span> }
        </label>
      } @empty {
        <p class="dim">{{ 'Brak użytecznych resztek — ustaw „minimalną resztkę” w ustawieniach, żeby je wykrywać.' | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>{{ 'Anuluj' | t }}</button>
      <button mat-flat-button type="button" (click)="confirm()" [disabled]="pending()"><mat-icon>inventory</mat-icon> {{ 'Rozlicz' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .content { min-width: min(480px, 85vw); }
    h3 { display: flex; align-items: center; gap: 0.4rem; font-size: 0.92rem; margin: 0.75rem 0 0.4rem; }
    h3 mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--oc-accent-cyan); }
    .row { display: flex; align-items: center; gap: 0.5rem; padding: 0.2rem 0; }
    .row input { width: 17px; height: 17px; accent-color: var(--oc-accent-cyan); }
  `,
})
export class SettleDialog {
  protected readonly data = inject<SettleDialogData>(MAT_DIALOG_DATA);
  private readonly inventory = inject(InventoryStore);
  private readonly ref = inject(MatDialogRef<SettleDialog>);

  protected readonly useOn = signal(this.data.used.map(() => true));
  protected readonly addOn = signal(this.data.proposals.map(() => true));
  protected readonly pending = signal(false);

  protected flip(list: ReturnType<typeof signal<boolean[]>>, i: number): void {
    list.update((v) => v.map((x, k) => (k === i ? !x : x)));
  }

  protected async confirm(): Promise<void> {
    this.pending.set(true);
    const used = this.data.used.filter((_, i) => this.useOn()[i]).map(({ id, quantity }) => ({ id, quantity }));
    const added = this.data.proposals.filter((_, i) => this.addOn()[i]);
    const ok = (await this.inventory.consume(this.data.kind, used)) && (await this.inventory.add(this.data.kind, added));
    this.pending.set(false);
    if (ok) {
      this.data.done();
      this.ref.close(true);
    }
  }
}
