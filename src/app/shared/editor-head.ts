import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { TPipe } from '../core/i18n';

export type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'offline';

/** Wspólny pasek edytora 1D/2D: nazwa, zapis, cofnij/ponów, projekty, szablony, import/eksport, Oblicz. */
@Component({
  selector: 'app-editor-head',
  imports: [TPipe, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatMenuModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="head panel no-print">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="head__name">
        <mat-label>{{ 'Nazwa projektu' | t }}</mat-label>
        <input matInput [value]="name()" (input)="rename.emit($any($event.target).value)" maxlength="80" />
      </mat-form-field>

      <div class="head__group">
        <button mat-icon-button type="button" (click)="undo.emit()" [disabled]="!canUndo()" [matTooltip]="'Cofnij (Ctrl+Z)' | t" [attr.aria-label]="'Cofnij' | t">
          <mat-icon>undo</mat-icon>
        </button>
        <button mat-icon-button type="button" (click)="redo.emit()" [disabled]="!canRedo()" [matTooltip]="'Ponów (Ctrl+Y)' | t" [attr.aria-label]="'Ponów' | t">
          <mat-icon>redo</mat-icon>
        </button>
      </div>

      @if (loggedIn()) {
        <span class="save-state save-state--{{ saveState() }}">
          @switch (saveState()) {
            @case ('saved') { <mat-icon>cloud_done</mat-icon> {{ 'Zapisano' | t }} }
            @case ('pending') { <mat-icon>edit</mat-icon> {{ 'Zmiany…' | t }} }
            @case ('saving') { <mat-icon>cloud_upload</mat-icon> {{ 'Zapisywanie…' | t }} }
            @case ('error') { <mat-icon>cloud_off</mat-icon> {{ 'Błąd zapisu' | t }} }
            @case ('offline') { <mat-icon>wifi_off</mat-icon> {{ 'Offline — zapiszę po połączeniu' | t }} }
          }
        </span>
        <button mat-stroked-button type="button" (click)="projects.emit()" [disabled]="busy()">
          <mat-icon>folder_open</mat-icon> {{ 'Projekty (' | t }}{{ projectsCount() }})
        </button>
        <button mat-icon-button type="button" (click)="share.emit()" [matTooltip]="shared() ? ('Udostępniony linkiem' | t) : ('Udostępnij linkiem' | t)"
          [attr.aria-label]="'Udostępnij' | t" [class.shared]="shared()">
          <mat-icon>{{ shared() ? 'link' : 'share' }}</mat-icon>
        </button>
      } @else {
        <button mat-stroked-button type="button" [matMenuTriggerFor]="tpl"><mat-icon>auto_awesome</mat-icon> {{ 'Szablony' | t }}</button>
        <mat-menu #tpl="matMenu">
          @for (t of templateNames(); track t.name; let i = $index) {
            <button mat-menu-item type="button" (click)="template.emit(i)">
              <span class="tpl"><b>{{ t.name | t }}</b><span class="dim">{{ t.description | t }}</span></span>
            </button>
          }
        </mat-menu>
      }

      <button mat-stroked-button type="button" [matMenuTriggerFor]="io"><mat-icon>swap_vert</mat-icon> {{ 'Import / eksport' | t }}</button>
      <mat-menu #io="matMenu">
        <button mat-menu-item type="button" (click)="import.emit()"><mat-icon>upload_file</mat-icon> {{ 'Importuj z pliku CSV…' | t }}</button>
        <button mat-menu-item type="button" (click)="export.emit()"><mat-icon>download</mat-icon> {{ 'Eksportuj do CSV' | t }}</button>
      </mat-menu>

      <button mat-flat-button type="button" class="head__calc" (click)="calculate.emit()" [disabled]="calculating() || loading()">
        <mat-icon>play_arrow</mat-icon> {{ 'Oblicz' | t }}
      </button>

      @if (!loggedIn()) {
        <span class="dim hint">
          <mat-icon>info</mat-icon>
          {{ 'Bez konta projekt zostaje w tej przeglądarce.' | t }} <a routerLink="/register">{{ 'Załóż konto' | t }}</a> {{ '— 5 projektów, więcej pozycji, dokładniejsze metody.' | t }}
        </span>
      }
    </section>
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.9rem; margin-bottom: 1rem; }
    .head__name { flex: 1 1 240px; max-width: 380px; }
    .head__group { display: flex; }
    .head__calc { margin-left: auto; }
    .hint { flex-basis: 100%; display: flex; align-items: center; gap: 0.35rem; font-size: 0.85rem; }
    .hint a { color: var(--oc-accent-cyan); }
    .hint mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .save-state { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.85rem; color: var(--oc-text-dim); }
    .save-state mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .save-state--saved mat-icon { color: var(--oc-ok); }
    .save-state--error { color: #f43f5e; }
    .save-state--offline { color: var(--oc-warn); }
    .tpl { display: flex; flex-direction: column; line-height: 1.25; }
    .shared { color: var(--oc-accent-cyan); }
    .tpl .dim { font-size: 0.8rem; }
  `,
})
export class EditorHead {
  readonly name = input.required<string>();
  readonly loggedIn = input.required<boolean>();
  readonly saveState = input<SaveState>('saved');
  readonly busy = input(false);
  readonly loading = input(false);
  readonly calculating = input(false);
  readonly canUndo = input(false);
  readonly canRedo = input(false);
  readonly projectsCount = input(0);
  readonly templateNames = input<{ name: string; description: string }[]>([]);
  readonly shared = input(false);

  readonly rename = output<string>();
  readonly undo = output<void>();
  readonly redo = output<void>();
  readonly projects = output<void>();
  readonly template = output<number>();
  readonly import = output<void>();
  readonly export = output<void>();
  readonly calculate = output<void>();
  readonly share = output<void>();
}
