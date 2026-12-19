import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { API, errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { t } from '../core/i18n';

export type OffcutKind = '1D' | '2D';

export interface Offcut {
  id?: number;
  kind: OffcutKind;
  name: string | null;
  length: number;
  width: number | null;
  thickness: number | null;
  material: string | null;
  quantity: number;
  note: string | null;
  sourceProject: string | null;
  created?: string;
}

export interface InventoryUsage {
  id: number;
  quantity: number;
}

const USE_KEY = 'onedcutter-use-inventory-';

/** Magazyn resztek (tylko z kontem). Ładowany leniwie przy pierwszym użyciu danego rodzaju. */
@Injectable({ providedIn: 'root' })
export class InventoryStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);

  readonly items = { '1D': signal<Offcut[]>([]), '2D': signal<Offcut[]>([]) };
  readonly loaded = { '1D': signal(false), '2D': signal(false) };
  readonly use = { '1D': signal(readUse('1D')), '2D': signal(readUse('2D')) };
  readonly loggedIn = this.auth.isLoggedIn;

  constructor() {
    effect(() => {
      if (!this.loggedIn()) {
        untracked(() => {
          this.items['1D'].set([]);
          this.items['2D'].set([]);
          this.loaded['1D'].set(false);
          this.loaded['2D'].set(false);
        });
      }
    });
  }

  setUse(kind: OffcutKind, value: boolean): void {
    this.use[kind].set(value);
    localStorage.setItem(USE_KEY + kind, value ? '1' : '0');
  }

  async ensure(kind: OffcutKind): Promise<void> {
    if (!this.loggedIn() || this.loaded[kind]()) return;
    await this.reload(kind);
  }

  async reload(kind: OffcutKind): Promise<void> {
    if (!this.loggedIn()) return;
    try {
      this.items[kind].set(await firstValueFrom(this.http.get<Offcut[]>(`${API}/user/offcuts`, { params: { kind } })));
      this.loaded[kind].set(true);
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się wczytać magazynu.'));
    }
  }

  async add(kind: OffcutKind, items: Offcut[]): Promise<boolean> {
    if (items.length === 0) return true;
    try {
      this.items[kind].set(await firstValueFrom(this.http.post<Offcut[]>(`${API}/user/offcuts`, items)));
      this.loaded[kind].set(true);
      return true;
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się dodać do magazynu.'));
      return false;
    }
  }

  async update(item: Offcut): Promise<void> {
    try {
      const saved = await firstValueFrom(this.http.put<Offcut>(`${API}/user/offcuts/${item.id}`, item));
      this.items[item.kind].update((list) => list.map((x) => (x.id === saved.id ? saved : x)));
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się zapisać resztki.'));
    }
  }

  async remove(item: Offcut): Promise<void> {
    try {
      await firstValueFrom(this.http.delete(`${API}/user/offcuts/${item.id}`));
      this.items[item.kind].update((list) => list.filter((x) => x.id !== item.id));
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się usunąć resztki.'));
    }
  }

  async consume(kind: OffcutKind, used: InventoryUsage[]): Promise<boolean> {
    if (used.length === 0) return true;
    try {
      await firstValueFrom(this.http.post(`${API}/user/offcuts/consume`, used));
      await this.reload(kind);
      return true;
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się zdjąć resztek z magazynu.'));
      return false;
    }
  }

  private toast(message: string): void {
    this.snack.open(t(message), t('OK'), { duration: 5000 });
  }
}

function readUse(kind: OffcutKind): boolean {
  try {
    return localStorage.getItem(USE_KEY + kind) !== '0';
  } catch {
    return true;
  }
}

/**
 * 1D: które resztki z magazynu zużyto. Wynik zna tylko długość pręta, więc pręty o długości resztki
 * przypisujemy najpierw resztkom (optymalizator i tak bierze je w pierwszej kolejności).
 */
export function usage1D(inventory: Offcut[], barsByLength: Map<number, number>): InventoryUsage[] {
  const left = new Map(barsByLength);
  const out: InventoryUsage[] = [];
  for (const item of inventory) {
    const key = [...left.keys()].find((k) => Math.abs(k - item.length) < 1e-6);
    if (key === undefined || item.id === undefined) continue;
    const used = Math.min(item.quantity, left.get(key)!);
    if (used > 0) {
      out.push({ id: item.id, quantity: used });
      left.set(key, left.get(key)! - used);
    }
  }
  return out;
}
