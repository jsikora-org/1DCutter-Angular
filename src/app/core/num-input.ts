import { Directive, ElementRef, effect, inject, input, output } from '@angular/core';
import { UnitService } from './units';

/**
 * Pole liczbowe zbindowane do number|null: `<input [ocNum]="v" (ocNumChange)="set($event)">`.
 * Model nie nadpisuje pola, gdy użytkownik w nim pisze (inaczej "12," zamieniałoby się w "12" w trakcie
 * wpisywania), akceptuje przecinek jako separator, a po wyjściu z pola pokazuje znormalizowaną wartość.
 */
@Directive({
  selector: 'input[ocNum]',
  host: {
    type: 'text',
    autocomplete: 'off',
    '(input)': 'onInput()',
    '(blur)': 'render(ocNum())',
  },
})
export class NumInput {
  readonly ocNum = input<number | null>(null);
  /** Wartość to długość w mm — wyświetlana i wpisywana w jednostce użytkownika (UnitService). */
  readonly ocLength = input(false);
  readonly ocNumChange = output<number | null>();

  private readonly units = inject(UnitService);

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      const value = this.ocNum();
      this.units.unit(); // przeliczenie po zmianie jednostki
      if (document.activeElement !== this.el) this.render(value);
    });
  }

  protected onInput(): void {
    const raw = this.el.value.trim().replace(',', '.');
    if (raw === '') {
      this.ocNumChange.emit(null);
      return;
    }
    const n = Number(raw);
    if (Number.isFinite(n)) this.ocNumChange.emit(this.ocLength() ? this.units.fromDisplay(n) : n);
  }

  protected render(value: number | null): void {
    const shown = this.ocLength() ? this.units.toDisplay(value) : value;
    this.el.value = shown === null || shown === undefined ? '' : String(shown).replace('.', ',');
  }
}
