import { Directive, ElementRef, effect, inject, input, output } from '@angular/core';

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
  readonly ocNumChange = output<number | null>();

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      const value = this.ocNum();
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
    if (Number.isFinite(n)) this.ocNumChange.emit(n);
  }

  protected render(value: number | null): void {
    this.el.value = value === null || value === undefined ? '' : String(value).replace('.', ',');
  }
}
