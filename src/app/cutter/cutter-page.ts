import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSliderModule } from '@angular/material/slider';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { NumInput } from '../core/num-input';
import { ALGORITHMS, ANON_MAX_CUTS, ANON_MAX_STOCK } from '../core/models';
import { ProjectStore } from '../core/project.store';
import { ProjectsDialog } from '../projects/projects-dialog';
import { ResultsView } from './results-view';

@Component({
  selector: 'app-cutter-page',
  imports: [
    RouterLink,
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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cutter-page.html',
  styleUrl: './cutter-page.scss',
})
export class CutterPage {
  protected readonly store = inject(ProjectStore);
  private readonly dialog = inject(MatDialog);

  protected readonly anonMaxStock = ANON_MAX_STOCK;
  protected readonly anonMaxCuts = ANON_MAX_CUTS;
  protected readonly algorithms = ALGORITHMS;

  protected text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected openProjects(): void {
    this.dialog.open(ProjectsDialog, { width: '640px', maxWidth: '95vw', autoFocus: false });
  }
}
