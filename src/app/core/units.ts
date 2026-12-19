import { Injectable, Pipe, PipeTransform, computed, inject, signal } from '@angular/core';
import { t, INTL_LOCALE } from './i18n';

/**
 * Jednostki wyświetlania. Dane (API, baza, CSV, obliczenia) są ZAWSZE w mm — przeliczamy tylko przy
 * pokazywaniu i wpisywaniu, więc zmiana jednostki nie zmienia projektu.
 */
export type Unit = 'mm' | 'cm' | 'm' | 'in';

export interface UnitDef {
  id: Unit;
  label: string;
  symbol: string;
  factor: number;
  decimals: number;
}

export const UNITS: readonly UnitDef[] = [
  { id: 'mm', label: 'Milimetry', symbol: 'mm', factor: 1, decimals: 1 },
  { id: 'cm', label: 'Centymetry', symbol: 'cm', factor: 10, decimals: 2 },
  { id: 'm', label: 'Metry', symbol: 'm', factor: 1000, decimals: 4 },
  { id: 'in', label: 'Cale', symbol: 'in', factor: 25.4, decimals: 3 },
];

const STORAGE_KEY = 'onedcutter-unit';

export function isUnit(v: unknown): v is Unit {
  return UNITS.some((u) => u.id === v);
}

@Injectable({ providedIn: 'root' })
export class UnitService {
  readonly unit = signal<Unit>(readStored());
  readonly def = computed(() => UNITS.find((u) => u.id === this.unit())!);
  readonly symbol = computed(() => this.def().symbol);
  readonly imperial = computed(() => this.unit() === 'in');

  /** Wywoływane przy zmianie przez użytkownika — zapis do profilu robi ProjectStore (listener). */
  readonly changed = signal(0);

  set(unit: Unit, byUser = true): void {
    if (!isUnit(unit)) return;
    this.unit.set(unit);
    try {
      localStorage.setItem(STORAGE_KEY, unit);
    } catch {
      // brak localStorage
    }
    if (byUser) this.changed.update((n) => n + 1);
  }

  toDisplay(mm: number | null | undefined): number | null {
    if (mm === null || mm === undefined) return null;
    const d = this.def();
    return round(mm / d.factor, d.decimals);
  }

  fromDisplay(value: number | null): number | null {
    if (value === null) return null;
    return round(value * this.def().factor, 3);
  }

  /** 720 -> "720 mm" / "72 cm" / "28,346 in". */
  format(mm: number | null | undefined, bare = false): string {
    const v = this.toDisplay(mm);
    if (v === null) return '—';
    const s = numberFormat(this.def().decimals).format(v);
    return bare ? s : `${s} ${this.symbol()}`;
  }

  /** Pole: m² albo ft². */
  formatArea(mm2: number): string {
    return this.imperial()
      ? `${numberFormat(2).format(mm2 / 92_903.04)} ft²`
      : `${numberFormat(2).format(mm2 / 1_000_000)} m²`;
  }

  /** Długość "bieżąca" (cięcia, okleina): mb albo ft. */
  formatRun(mm: number): string {
    return this.imperial() ? `${numberFormat(1).format(mm / 304.8)} ft` : `${numberFormat(1).format(mm / 1000)} ${t('mb')}`;
  }
}

function readStored(): Unit {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isUnit(v) ? v : 'mm';
  } catch {
    return 'mm';
  }
}

function round(v: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

const formats = new Map<number, Intl.NumberFormat>();
function numberFormat(decimals: number): Intl.NumberFormat {
  let f = formats.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat(INTL_LOCALE, { maximumFractionDigits: decimals });
    formats.set(decimals, f);
  }
  return f;
}

/** {{ mm | len }} -> "720 mm"; {{ mm | len: 'bare' }} -> "720". Nieczysty — reaguje na zmianę jednostki. */
@Pipe({ name: 'len', pure: false })
export class LenPipe implements PipeTransform {
  private readonly units = inject(UnitService);
  transform(mm: number | string | null | undefined, mode?: 'bare'): string {
    return this.units.format(mm === null || mm === undefined ? null : Number(mm), mode === 'bare');
  }
}

/** {{ mm2 | area }} -> "1,25 m²" / "13,45 ft²". */
@Pipe({ name: 'area', pure: false })
export class AreaPipe implements PipeTransform {
  private readonly units = inject(UnitService);
  transform(mm2: number | null | undefined): string {
    return mm2 === null || mm2 === undefined ? '—' : this.units.formatArea(mm2);
  }
}

/** {{ mm | run }} -> "12,3 mb" / "40,4 ft". */
@Pipe({ name: 'run', pure: false })
export class RunPipe implements PipeTransform {
  private readonly units = inject(UnitService);
  transform(mm: number | null | undefined): string {
    return mm === null || mm === undefined ? '—' : this.units.formatRun(mm);
  }
}

export const UNIT_PIPES = [LenPipe, AreaPipe, RunPipe] as const;
