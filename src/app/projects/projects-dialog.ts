import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MAX_PROJECTS, Project } from '../core/models';
import { ProjectStore } from '../core/project.store';

@Component({
  selector: 'app-projects-dialog',
  imports: [DatePipe, MatButtonModule, MatDialogModule, MatIconModule, MatProgressBarModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Projekty <span class="dim count">{{ store.projects().length }} / {{ max }}</span></h2>
    <mat-dialog-content>
      @if (store.busy()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <ul class="list">
        @for (p of store.projects(); track p.id) {
          @let active = p.id === store.project().id;
          <li class="item" [class.item--active]="active">
            <button type="button" class="item__main" (click)="open(p)" [disabled]="store.busy()">
              <span class="item__name">
                @if (active) { <mat-icon>radio_button_checked</mat-icon> } @else { <mat-icon>radio_button_unchecked</mat-icon> }
                {{ active ? store.project().projectName : p.projectName }}
              </span>
              <span class="dim item__date">zmieniony {{ p.projectModified | date: 'dd.MM.yyyy HH:mm' }}</span>
            </button>
            <button mat-icon-button type="button" (click)="remove(p)" aria-label="Usuń projekt"
              [disabled]="store.busy() || store.projects().length === 1"
              [matTooltip]="store.projects().length === 1 ? 'Ostatniego projektu nie można usunąć' : 'Usuń'">
              <mat-icon>delete_outline</mat-icon>
            </button>
          </li>
        }
      </ul>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Zamknij</button>
      <button mat-flat-button type="button" (click)="add()" [disabled]="store.busy() || !store.canAddProject()">
        <mat-icon>add</mat-icon> Nowy projekt
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .count { font-size: 0.9rem; font-weight: 400; margin-left: 0.5rem; }
    .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
    .item { display: flex; align-items: center; gap: 0.25rem; border-radius: 12px; border: 1px solid var(--oc-glass-border); }
    .item--active { border-color: var(--oc-accent-cyan); }
    .item__main {
      flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 0.1rem;
      padding: 0.6rem 0.75rem; background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer;
    }
    .item__main:disabled { cursor: default; }
    .item__name { display: flex; align-items: center; gap: 0.4rem; font-weight: 500; }
    .item__name mat-icon { font-size: 18px; width: 18px; height: 18px; color: var(--oc-accent-cyan); }
    .item__date { font-size: 0.8rem; padding-left: 1.6rem; }
  `,
})
export class ProjectsDialog {
  protected readonly store = inject(ProjectStore);
  private readonly ref = inject(MatDialogRef<ProjectsDialog>);
  protected readonly max = MAX_PROJECTS;

  protected async open(p: Project): Promise<void> {
    await this.store.switchTo(p.id!);
    this.ref.close();
  }

  protected async add(): Promise<void> {
    await this.store.addProject();
    this.ref.close();
  }

  protected async remove(p: Project): Promise<void> {
    if (!confirm(`Usunąć projekt „${p.projectName}”?`)) return;
    await this.store.removeProject(p.id!);
  }
}
