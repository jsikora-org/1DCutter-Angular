import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Signal, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Template } from '../shared/templates';
import { TPipe, t } from '../core/i18n';

interface ProjectLike {
  id?: number;
  projectName: string;
  projectModified?: string;
}

/** Wspólny interfejs ProjectStore (1D) i SheetStore (2D) dla dialogu projektów. */
export interface ProjectsHost<T extends ProjectLike> {
  projects: Signal<T[]>;
  project: Signal<T>;
  busy: Signal<boolean>;
  canAddProject: Signal<boolean>;
  switchTo(id: number): Promise<void>;
  addProject(): Promise<void>;
  duplicate(): Promise<void>;
  fromTemplate(t: T): Promise<void>;
  removeProject(id: number): Promise<void>;
}

export interface ProjectsDialogData<T extends ProjectLike> {
  title: string;
  max: number;
  host: ProjectsHost<T>;
  templates: Template<T>[];
}

@Component({
  selector: 'app-projects-dialog',
  imports: [TPipe, DatePipe, MatButtonModule, MatDialogModule, MatIconModule, MatMenuModule, MatProgressBarModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.title | t }} <span class="dim count">{{ host.projects().length }} / {{ data.max }}</span></h2>
    <mat-dialog-content>
      @if (host.busy()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <ul class="list">
        @for (p of host.projects(); track p.id) {
          @let active = p.id === host.project().id;
          <li class="item" [class.item--active]="active">
            <button type="button" class="item__main" (click)="open(p)" [disabled]="host.busy()">
              <span class="item__name">
                <mat-icon>{{ active ? 'radio_button_checked' : 'radio_button_unchecked' }}</mat-icon>
                {{ active ? host.project().projectName : p.projectName }}
              </span>
              <span class="dim item__date">{{ 'zmieniony' | t }} {{ p.projectModified | date: 'dd.MM.yyyy HH:mm' }}</span>
            </button>
            <button mat-icon-button type="button" (click)="remove(p)" [attr.aria-label]="'Usuń projekt' | t"
              [disabled]="host.busy() || host.projects().length === 1"
              [matTooltip]="host.projects().length === 1 ? ('Ostatniego projektu nie można usunąć' | t) : ('Usuń' | t)">
              <mat-icon>delete_outline</mat-icon>
            </button>
          </li>
        }
      </ul>
      @if (!host.canAddProject()) {
        <p class="dim limit">{{ 'Osiągnięto limit' | t }} {{ data.max }} {{ 'projektów — usuń któryś, żeby dodać nowy.' | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>{{ 'Zamknij' | t }}</button>
      <button mat-stroked-button type="button" (click)="duplicate()" [disabled]="host.busy() || !host.canAddProject()">
        <mat-icon>content_copy</mat-icon> {{ 'Duplikuj bieżący' | t }}
      </button>
      <button mat-stroked-button type="button" [matMenuTriggerFor]="tpl" [disabled]="host.busy() || !host.canAddProject()">
        <mat-icon>auto_awesome</mat-icon> {{ 'Z szablonu' | t }}
      </button>
      <mat-menu #tpl="matMenu">
        @for (t of data.templates; track t.name) {
          <button mat-menu-item type="button" (click)="template(t)">
            <span class="tpl"><b>{{ t.name | t }}</b><span class="dim">{{ t.description | t }}</span></span>
          </button>
        }
      </mat-menu>
      <button mat-flat-button type="button" (click)="add()" [disabled]="host.busy() || !host.canAddProject()">
        <mat-icon>add</mat-icon> {{ 'Nowy' | t }}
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
    .limit { font-size: 0.85rem; margin: 0.75rem 0 0; }
    .tpl { display: flex; flex-direction: column; line-height: 1.25; }
    .tpl .dim { font-size: 0.8rem; }
  `,
})
export class ProjectsDialog<T extends ProjectLike> {
  protected readonly data = inject<ProjectsDialogData<T>>(MAT_DIALOG_DATA);
  protected readonly host = this.data.host;
  private readonly ref = inject(MatDialogRef<ProjectsDialog<T>>);

  protected async open(p: T): Promise<void> {
    await this.host.switchTo(p.id!);
    this.ref.close();
  }

  protected async add(): Promise<void> {
    await this.host.addProject();
    this.ref.close();
  }

  protected async duplicate(): Promise<void> {
    await this.host.duplicate();
    this.ref.close();
  }

  protected async template(t: Template<T>): Promise<void> {
    await this.host.fromTemplate(t.build());
    this.ref.close();
  }

  protected async remove(p: T): Promise<void> {
    if (!confirm(t('Usunąć projekt „{0}”?', p.projectName))) return;
    await this.host.removeProject(p.id!);
  }
}
