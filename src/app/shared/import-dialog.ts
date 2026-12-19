import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  FieldDef,
  FieldId,
  ImportedRow,
  Mapping,
  applyMapping,
  guessMapping,
  hasHeader,
  loadProfile,
  parseCsv,
  saveProfile,
} from './csv';

export interface ImportDialogData {
  title: string;
  fields: readonly FieldDef[];
  /** Tekst wklejony do tabeli (Ctrl+V z Excela) — od razu w podglądzie. */
  text?: string;
}

export interface ImportDialogResult {
  rows: ImportedRow[];
  replace: boolean;
}

const PREVIEW_ROWS = 8;

@Component({
  selector: 'app-import-dialog',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatSlideToggleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './import-dialog.html',
  styleUrl: './import-dialog.scss',
})
export class ImportDialog {
  protected readonly data = inject<ImportDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ImportDialog, ImportDialogResult>);

  protected readonly fileName = signal<string | null>(null);
  protected readonly rows = signal<string[][]>([]);
  protected readonly header = signal(false);
  protected readonly mapping = signal<Mapping>([]);
  protected readonly replace = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly columns = computed(() => Math.max(0, ...this.rows().map((r) => r.length)));
  protected readonly columnIndexes = computed(() => Array.from({ length: this.columns() }, (_, i) => i));
  protected readonly preview = computed(() => this.rows().slice(0, PREVIEW_ROWS + (this.header() ? 1 : 0)));
  protected readonly result = computed(() => applyMapping(this.rows(), this.mapping(), this.header(), this.data.fields));
  protected readonly missingRequired = computed(() =>
    this.data.fields.filter((f) => f.required && !this.mapping().includes(f.id)).map((f) => f.label),
  );

  constructor() {
    if (this.data.text) this.load(this.data.text);
  }

  protected async onFile(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      this.error.set('Plik jest za duży (maks. 2 MB).');
      return;
    }
    this.fileName.set(file.name);
    this.load(await file.text());
  }

  protected onPaste(event: Event): void {
    this.load((event.target as HTMLTextAreaElement).value);
  }

  protected setHeader(value: boolean): void {
    this.header.set(value);
    this.mapping.set(guessMapping(this.rows(), this.data.fields, value));
  }

  protected setColumn(index: number, value: string): void {
    const field = (value || null) as FieldId | null;
    this.mapping.update((m) => m.map((f, i) => (i === index ? field : f === field && field !== null ? null : f)));
  }

  protected confirm(): void {
    if (this.header()) saveProfile(this.rows()[0], this.mapping());
    this.ref.close({ rows: this.result().rows, replace: this.replace() });
  }

  private load(text: string): void {
    this.error.set(null);
    const rows = parseCsv(text);
    if (rows.length === 0) {
      this.error.set('Nie znaleziono danych.');
      this.rows.set([]);
      return;
    }
    const header = hasHeader(rows);
    this.rows.set(rows);
    this.header.set(header);
    this.mapping.set((header && loadProfile(rows[0])) || guessMapping(rows, this.data.fields, header));
  }
}
