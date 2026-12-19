import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

export type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'offline';

/** Wspólny pasek edytora 1D/2D: nazwa, zapis, cofnij/ponów, projekty, szablony, import/eksport, Oblicz. */
@Component({
  selector: 'app-editor-head',
  imports: [RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatMenuModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="head panel no-print">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="head__name">
        <mat-label>Nazwa projektu</mat-label>
        <input matInput [value]="name()" (input)="rename.emit($any($event.target).value)" maxlength="80" />
      </mat-form-field>

      <div class="head__group">
        <button mat-icon-button type="button" (click)="undo.emit()" [disabled]="!canUndo()" matTooltip="Cofnij (Ctrl+Z)" aria-label="Cofnij">
          <mat-icon>undo</mat-icon>
        </button>
        <button mat-icon-button type="button" (click)="redo.emit()" [disabled]="!canRedo()" matTooltip="Ponów (Ctrl+Y)" aria-label="Ponów">
          <mat-icon>redo</mat-icon>
        </button>
      </div>

      @if (loggedIn()) {
        <span class="save-state save-state--{{ saveState() }}">
          @switch (saveState()) {
            @case ('saved') { <mat-icon>cloud_done</mat-icon> Zapisano }
            @case ('pending') { <mat-icon>edit</mat-icon> Zmiany… }
            @case ('saving') { <mat-icon>cloud_upload</mat-icon> Zapisywanie… }
            @case ('error') { <mat-icon>cloud_off</mat-icon> Błąd zapisu }
            @case ('offline') { <mat-icon>wifi_off</mat-icon> Offline — zapiszę po połączeniu }
          }
        </span>
        <button mat-stroked-button type="button" (click)="projects.emit()" [disabled]="busy()">
          <mat-icon>folder_open</mat-icon> Projekty ({{ projectsCount() }})
        </button>
        <button mat-icon-button type="button" (click)="share.emit()" [matTooltip]="shared() ? 'Udostępniony linkiem' : 'Udostępnij linkiem'"
          aria-label="Udostępnij" [class.shared]="shared()">
          <mat-icon>{{ shared() ? 'link' : 'share' }}</mat-icon>
        </button>
      } @else {
        <button mat-stroked-button type="button" [matMenuTriggerFor]="tpl"><mat-icon>auto_awesome</mat-icon> Szablony</button>
        <mat-menu #tpl="matMenu">
          @for (t of templateNames(); track t.name; let i = $index) {
            <button mat-menu-item type="button" (click)="template.emit(i)">
              <span class="tpl"><b>{{ t.name }}</b><span class="dim">{{ t.description }}</span></span>
            </button>
          }
        </mat-menu>
      }

      <button mat-stroked-button type="button" [matMenuTriggerFor]="io"><mat-icon>swap_vert</mat-icon> Import / eksport</button>
      <mat-menu #io="matMenu">
        <button mat-menu-item type="button" (click)="import.emit()"><mat-icon>upload_file</mat-icon> Importuj z pliku CSV…</button>
        <button mat-menu-item type="button" (click)="export.emit()"><mat-icon>download</mat-icon> Eksportuj do CSV</button>
      </mat-menu>

      <button mat-flat-button type="button" class="head__calc" (click)="calculate.emit()" [disabled]="calculating() || loading()">
        <mat-icon>play_arrow</mat-icon> Oblicz
      </button>

      @if (!loggedIn()) {
        <span class="dim hint">
          <mat-icon>info</mat-icon>
          Bez konta projekt zostaje w tej przeglądarce. <a routerLink="/register">Załóż konto</a> — 5 projektów, więcej pozycji, dokładniejsze metody.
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
