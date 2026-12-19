import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NumInput } from '../core/num-input';
import { UNIT_PIPES, UnitService } from '../core/units';
import { InventoryStore, Offcut, OffcutKind } from './inventory.store';
import { TPipe } from '../core/i18n';

/** Podgląd i edycja magazynu resztek (1D albo 2D). */
@Component({
  selector: 'app-inventory-dialog',
  imports: [TPipe, DatePipe, MatButtonModule, MatDialogModule, MatIconModule, MatTooltipModule, NumInput, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inventory-dialog.html',
  styleUrl: './inventory-dialog.scss',
})
export class InventoryDialog {
  protected readonly kind = inject<{ kind: OffcutKind }>(MAT_DIALOG_DATA).kind;
  protected readonly store = inject(InventoryStore);
  protected readonly units = inject(UnitService);

  protected readonly items = this.store.items[this.kind];
  protected readonly filter = signal('');
  protected readonly visible = computed(() => {
    const f = this.filter().trim().toLowerCase();
    return f ? this.items().filter((o) => [o.name, o.material, o.note, o.sourceProject].some((v) => v?.toLowerCase().includes(f))) : this.items();
  });
  protected readonly total = computed(() => this.items().reduce((s, o) => s + o.quantity, 0));

  // nowa pozycja
  protected newLength: number | null = null;
  protected newWidth: number | null = null;
  protected newThickness: number | null = null;
  protected newQty: number | null = 1;
  protected newName = '';
  protected newMaterial = '';

  constructor() {
    void this.store.ensure(this.kind);
  }

  protected async add(): Promise<void> {
    if (!this.newLength || (this.kind === '2D' && !this.newWidth) || !this.newQty) return;
    const ok = await this.store.add(this.kind, [
      {
        kind: this.kind,
        name: this.newName.trim() || null,
        length: this.newLength,
        width: this.kind === '2D' ? this.newWidth : null,
        thickness: this.newThickness,
        material: this.newMaterial.trim() || null,
        quantity: this.newQty,
        note: null,
        sourceProject: null,
      },
    ]);
    if (ok) {
      this.newLength = this.newWidth = null;
      this.newQty = 1;
    }
  }

  protected setQty(o: Offcut, qty: number | null): void {
    if (qty && qty >= 1 && qty !== o.quantity) void this.store.update({ ...o, quantity: Math.round(qty) });
  }

  protected setNote(o: Offcut, event: Event): void {
    const note = (event.target as HTMLInputElement).value.trim() || null;
    if (note !== o.note) void this.store.update({ ...o, note });
  }

  protected remove(o: Offcut): void {
    void this.store.remove(o);
  }

  protected text(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }
}
