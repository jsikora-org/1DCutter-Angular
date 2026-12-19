import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../core/api';
import { TPipe } from '../core/i18n';

@Component({
  selector: 'app-register-page',
  imports: [TPipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card panel" (ngSubmit)="submit()">
      <h1>{{ 'Załóż konto' | t }}</h1>
      <p class="dim">{{ 'Konto daje do 5 zapisanych projektów, więcej pozycji surowca i odcinków oraz dokładniejszy algorytm.' | t }}</p>
      @if (error()) {
        <p class="error">{{ error() | t }}</p>
      }
      <mat-form-field appearance="outline">
        <mat-label>{{ 'Nazwa użytkownika' | t }}</mat-label>
        <input matInput name="username" [(ngModel)]="username" autocomplete="username" required minlength="3" />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ 'E-mail' | t }}</mat-label>
        <input matInput type="email" name="email" [(ngModel)]="email" autocomplete="email" required />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ 'Hasło (min. 6 znaków)' | t }}</mat-label>
        <input matInput type="password" name="password" [(ngModel)]="password" autocomplete="new-password" required minlength="6" />
      </mat-form-field>
      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="pending() || !username || !email || !password">{{ 'Załóż konto' | t }}</button>
        <span class="dim">{{ 'Masz już konto?' | t }} <a routerLink="/login">{{ 'Zaloguj się' | t }}</a></span>
      </div>
    </form>
  `,
  styleUrl: './auth-page.scss',
})
export class RegisterPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  protected username = '';
  protected email = '';
  protected password = '';
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async submit(): Promise<void> {
    this.pending.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.register(this.username.trim(), this.password, this.email.trim()));
      this.router.navigate(['/login'], { queryParams: { registered: 1 } });
    } catch (e) {
      this.error.set(errorMessage(e, 'Nie udało się założyć konta.'));
    } finally {
      this.pending.set(false);
    }
  }
}
