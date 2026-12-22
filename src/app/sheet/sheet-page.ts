import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NumInput } from '../core/num-input';
import { UnitService } from '../core/units';
import { ProjectsDialog, ProjectsDialogData } from '../projects/projects-dialog';
import { FIELDS_2D } from '../shared/csv';
import { EditorHead } from '../shared/editor-head';
import { ShareDialog, ShareDialogData } from '../share/share-dialog';
import { QuoteDialog, QuoteDialogData } from '../quote/quote-dialog';
import { HistoryDialog, HistoryDialogData } from '../shared/history-dialog';
import { InventoryDialog } from '../inventory/inventory-dialog';
import { InventoryStore } from '../inventory/inventory.store';
import { SettleDialog, SettleDialogData } from '../inventory/settle-dialog';
import { metricDefs } from '../shared/metric-defs';
import { ImportDialog, ImportDialogData, ImportDialogResult } from '../shared/import-dialog';
import { enterToNextRow, tabularPaste } from '../shared/quick-entry';
import { SHEET_TEMPLATES } from '../shared/templates';
import { EdgePicker } from './edge-picker';
import { ANON_MAX_PARTS, ANON_MAX_SHEETS, FirstCut, MAX_SHEET_PROJECTS, Part, SheetProject, partColor } from './models';
import { shapeMismatch, svgPoints } from '../shared/shape';
import { SheetResults } from './sheet-results';
import { SheetStore } from './sheet.store';
import { TPipe, t } from '../core/i18n';

@Component({
  selector: 'app-sheet-page',
  imports: [TPipe, 
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
    NumInput,
    EditorHead,
    EdgePicker,
    SheetResults,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet-page.html',
  styleUrl: './sheet-page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class SheetPage {
  protected readonly store = inject(SheetStore);
  protected readonly units = inject(UnitService);
  protected readonly inventory = inject(InventoryStore);
  protected readonly inventoryCount = computed(() => this.inventory.items['2D']().reduce((s, o) => s + o.quantity, 0));
  protected readonly canSettle = computed(() => {
    const r = this.store.results();
    return !!r && this.store.loggedIn() && !r.inventorySettled;
  });
  private readonly dialog = inject(MatDialog);

  protected readonly anonMaxSheets = ANON_MAX_SHEETS;
  protected readonly anonMaxParts = ANON_MAX_PARTS;
  protected readonly templates = SHEET_TEMPLATES.map((t) => ({ name: t.name, description: t.description }));
  protected readonly firstCuts: { id: FirstCut; label: string }[] = [
    { id: 'AUTO', label: t('Automatycznie (najlepszy wynik)') },
    { id: 'LENGTH', label: t('Pasy wzdłuż długości płyty') },
    { id: 'WIDTH', label: t('Pasy w poprzek płyty') },
  ];

  /** Kolumny materiał/grubość — widoczne, gdy któraś płyta/formatka je ma albo użytkownik je włączył. */
  private readonly materialsToggle = signal(false);
  protected readonly showMaterials = computed(() => {
    const p = this.store.project();
    return (
      this.materialsToggle() ||
      p.sheets.some((s) => s.material || s.thickness) ||
      p.parts.some((x) => x.material || x.thickness)
    );
  });

  protected color(i: number): string {
    return partColor(i);
  }

  protected mismatch(p: Part): boolean {
    return shapeMismatch(p);
  }

  protected shapePoints(p: Part): string {
    return svgPoints(p.outline ?? []);
  }

  protected shapeBox(p: Part): string {
    const o = p.outline ?? [];
    return `0 0 ${Math.max(...o.map((c) => c[0]))} ${Math.max(...o.map((c) => c[1]))}`;
  }

  protected toggleMaterials(): void {
    this.materialsToggle.update((v) => !v);
  }

  protected text(event: Event): string | null {
    const v = (event.target as HTMLInputElement).value.trim();
    return v === '' ? null : v;
  }

  protected openProjects(): void {
    const data: ProjectsDialogData<SheetProject> = {
      title: t('Projekty 2D'),
      max: MAX_SHEET_PROJECTS,
      host: this.store,
      templates: SHEET_TEMPLATES,
    };
    this.dialog.open(ProjectsDialog<SheetProject>, { width: '680px', maxWidth: '95vw', autoFocus: false, data });
  }

  constructor() {
    void this.inventory.ensure('2D');
  }

  protected openInventory(): void {
    this.dialog.open(InventoryDialog, { data: { kind: '2D' }, width: '900px', maxWidth: '96vw', autoFocus: false });
  }

  protected settle(): void {
    const r = this.store.results();
    if (!r) return;
    const data: SettleDialogData = {
      kind: '2D',
      used: r.inventoryUsage ?? [],
      proposals: this.store.offcutProposals(),
      done: () => this.store.markSettled(),
    };
    this.dialog.open(SettleDialog, { data, maxWidth: '95vw', autoFocus: false });
  }

  protected openQuote(): void {
    const r = this.store.results();
    if (!r) return;
    const offcuts = new Set((r.inventoryUsage ?? []).length ? r.stock.slice(0, r.stock.length - this.store.project().sheets.length).map((s) => s.stockIndex) : []);
    const data: QuoteDialogData = {
      projectName: this.store.project().projectName,
      source: {
        mode: '2D',
        material: r.stock
          .filter((s) => s.used > 0)
          .map((s) => ({
            name: `${offcuts.has(s.stockIndex) ? t('Resztka') : s.name || t('Płyta')} ${this.units.format(s.length, true)} × ${this.units.format(s.width)}`,
            qty: s.used,
            unit: t('szt.'),
            price: offcuts.has(s.stockIndex) ? 0 : s.used ? Math.round((s.cost / s.used) * 100) / 100 : 0,
          })),
        edgeMeters: r.summary.edgeBanding / 1000,
        cutMeters: r.summary.cutLength / 1000,
        cuts: r.summary.cuts,
      },
    };
    this.dialog.open(QuoteDialog, { data, maxWidth: '96vw', autoFocus: false });
  }

  protected openShare(): void {
    const data: ShareDialogData = {
      projectName: this.store.project().projectName,
      token: () => this.store.project().shareToken ?? null,
      create: () => this.store.share(),
      revoke: () => this.store.unshare(),
    };
    this.dialog.open(ShareDialog, { data, maxWidth: '95vw', autoFocus: false });
  }

  protected openHistory(): void {
    const data: HistoryDialogData = {
      title: t('Historia obliczeń 2D'),
      entries: this.store.history,
      metrics: metricDefs('2D', this.units, this.store.currency),
      restore: (id) => this.store.restoreHistory(id),
      remove: (id) => this.store.removeHistory(id),
    };
    this.dialog.open(HistoryDialog, { data, width: '820px', maxWidth: '96vw', autoFocus: false });
  }

  protected applyTemplate(index: number): void {
    void this.store.fromTemplate(SHEET_TEMPLATES[index].build());
  }

  protected openImport(text?: string): void {
    const data: ImportDialogData = { title: t('Import formatek'), fields: FIELDS_2D, text };
    this.dialog
      .open<ImportDialog, ImportDialogData, ImportDialogResult>(ImportDialog, { data, maxWidth: '95vw', autoFocus: false })
      .afterClosed()
      .subscribe((r) => r && this.store.importParts(r.rows, r.replace));
  }

  protected onPaste(event: ClipboardEvent): void {
    const text = tabularPaste(event);
    if (text) this.openImport(text);
  }

  protected enter(event: Event, row: number, rows: number, table: 'sheet' | 'part'): void {
    enterToNextRow(event, row, rows, () => (table === 'sheet' ? this.store.addSheet() : this.store.addPart()));
  }

  protected onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (!(e.ctrlKey || e.metaKey) || target.closest('input, textarea, select, .cdk-overlay-container')) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      this.store.undo();
    } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault();
      this.store.redo();
    }
  }
}
