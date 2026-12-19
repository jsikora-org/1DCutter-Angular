import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TPipe, t } from '../core/i18n';

export interface ShareDialogData {
  projectName: string;
  token: () => string | null;
  create(): Promise<string | null>;
  revoke(): Promise<boolean>;
}

/** Link tylko do odczytu: utwórz, skopiuj, cofnij. */
@Component({
  selector: 'app-share-dialog',
  imports: [TPipe, MatButtonModule, MatDialogModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'Udostępnij „' | t }}{{ data.projectName }}”</h2>
    <mat-dialog-content class="content">
      <p class="dim">
        {{ 'Każdy, kto ma link, zobaczy dane wejściowe i ostatni wynik (bez konta, bez możliwości edycji).
        Historia obliczeń i postęp warsztatowy nie są udostępniane.' | t }}
      </p>
      @if (link(); as l) {
        <div class="link">
          <input readonly [value]="l" (focus)="$any($event.target).select()" [attr.aria-label]="'Link do projektu' | t" />
          <button mat-flat-button type="button" (click)="copy(l)"><mat-icon>content_copy</mat-icon> {{ 'Kopiuj' | t }}</button>
        </div>
        <p class="dim small">{{ 'Zmiany w projekcie są od razu widoczne pod tym samym linkiem.' | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (link()) {
        <button mat-button type="button" class="danger" (click)="revoke()" [disabled]="pending()"><mat-icon>link_off</mat-icon> {{ 'Wyłącz link' | t }}</button>
      } @else {
        <button mat-flat-button type="button" (click)="create()" [disabled]="pending()"><mat-icon>link</mat-icon> {{ 'Utwórz link' | t }}</button>
      }
      <button mat-button type="button" mat-dialog-close>{{ 'Zamknij' | t }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .content { min-width: min(520px, 85vw); }
    .link { display: flex; gap: 0.5rem; align-items: center; }
    .link input { flex: 1; padding: 0.55rem 0.7rem; border-radius: 10px; border: 1px solid var(--oc-glass-border);
      background: var(--oc-field-bg); color: var(--oc-text); font-family: var(--oc-font-mono); font-size: 0.82rem; }
    .small { font-size: 0.8rem; }
    .danger { color: #f43f5e !important; }
  `,
})
export class ShareDialog {
  protected readonly data = inject<ShareDialogData>(MAT_DIALOG_DATA);
  private readonly snack = inject(MatSnackBar);

  private readonly token = signal<string | null>(this.data.token());
  protected readonly link = computed(() => (this.token() ? `${location.origin}/share/${this.token()}` : null));
  protected readonly pending = signal(false);

  protected async create(): Promise<void> {
    this.pending.set(true);
    this.token.set(await this.data.create());
    this.pending.set(false);
  }

  protected async revoke(): Promise<void> {
    if (!confirm(t('Wyłączyć link? Osoby, które go mają, stracą dostęp.'))) return;
    this.pending.set(true);
    if (await this.data.revoke()) this.token.set(null);
    this.pending.set(false);
  }

  protected async copy(link: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(link);
      this.snack.open(t('Skopiowano link.'), undefined, { duration: 2000 });
    } catch {
      this.snack.open(t('Nie udało się skopiować — zaznacz link i skopiuj ręcznie.'), t('OK'), { duration: 4000 });
    }
  }
}
