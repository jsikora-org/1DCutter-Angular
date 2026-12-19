import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSliderModule } from '@angular/material/slider';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ALGORITHMS, ANON_MAX_CUTS, ANON_MAX_STOCK, MAX_PROJECTS, Project } from '../core/models';
import { NumInput } from '../core/num-input';
import { ProjectStore } from '../core/project.store';
import { UnitService } from '../core/units';
import { ProjectsDialog, ProjectsDialogData } from '../projects/projects-dialog';
import { FIELDS_1D } from '../shared/csv';
import { EditorHead } from '../shared/editor-head';
import { ImportDialog, ImportDialogData, ImportDialogResult } from '../shared/import-dialog';
import { enterToNextRow, tabularPaste } from '../shared/quick-entry';
import { BAR_TEMPLATES } from '../shared/templates';
import { ResultsView } from './results-view';

@Component({
  selector: 'app-cutter-page',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSliderModule,
    MatSlideToggleModule,
    MatTooltipModule,
    ResultsView,
    NumInput,
    EditorHead,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cutter-page.html',
  styleUrl: './cutter-page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class CutterPage {
  protected readonly store = inject(ProjectStore);
  protected readonly units = inject(UnitService);
  private readonly dialog = inject(MatDialog);

  protected readonly anonMaxStock = ANON_MAX_STOCK;
  protected readonly anonMaxCuts = ANON_MAX_CUTS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly templates = BAR_TEMPLATES.map((t) => ({ name: t.name, description: t.description }));

  /** Metoda faktycznie używana (bez konta zaawansowane spadają do First Fit). */
  protected readonly effectiveAlgorithm = computed(() => {
    const id = this.store.project().cutOptions.algorithm;
    const a = ALGORITHMS.find((x) => x.id === id);
    return a && a.loggedOnly && !this.store.loggedIn() ? 'FIRST_FIT' : id;
  });

  protected openProjects(): void {
    const data: ProjectsDialogData<Project> = { title: 'Projekty 1D', max: MAX_PROJECTS, host: this.store, templates: BAR_TEMPLATES };
    this.dialog.open(ProjectsDialog<Project>, { width: '680px', maxWidth: '95vw', autoFocus: false, data });
  }

  protected applyTemplate(index: number): void {
    void this.store.fromTemplate(BAR_TEMPLATES[index].build());
  }

  protected openImport(text?: string): void {
    const data: ImportDialogData = { title: 'Import odcinków', fields: FIELDS_1D, text };
    this.dialog
      .open<ImportDialog, ImportDialogData, ImportDialogResult>(ImportDialog, { data, maxWidth: '95vw', autoFocus: false })
      .afterClosed()
      .subscribe((r) => r && this.store.importCuts(r.rows, r.replace));
  }

  protected onPaste(event: ClipboardEvent): void {
    const text = tabularPaste(event);
    if (text) this.openImport(text);
  }

  protected enter(event: Event, row: number, rows: number, table: 'stock' | 'cut'): void {
    enterToNextRow(event, row, rows, () => (table === 'stock' ? this.store.addStock() : this.store.addCut()));
  }

  /** Ctrl+Z / Ctrl+Y poza polami tekstowymi (w polu działa natywne cofanie tekstu). */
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
