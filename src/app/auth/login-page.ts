import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card panel" (ngSubmit)="submit()">
      <h1>Logowanie</h1>
      @if (auth.sessionExpired()) {
        <p class="info">Sesja wygasła — zaloguj się ponownie.</p>
      }
      @if (registered()) {
        <p class="info">Konto założone — możesz się zalogować.</p>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      <mat-form-field appearance="outline">
        <mat-label>Nazwa użytkownika</mat-label>
        <input matInput name="username" [(ngModel)]="username" autocomplete="username" required />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Hasło</mat-label>
        <input matInput type="password" name="password" [(ngModel)]="password" autocomplete="current-password" required />
      </mat-form-field>
      <div class="actions">
        <button mat-flat-button type="submit" [disabled]="pending() || !username || !password">Zaloguj</button>
        <span class="dim">Nie masz konta? <a routerLink="/register">Zarejestruj się</a></span>
      </div>
    </form>
  `,
  styleUrl: './auth-page.scss',
})
export class LoginPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?registered=1 po rejestracji (withComponentInputBinding). */
  readonly registered = input<string>();

  protected username = '';
  protected password = '';
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async submit(): Promise<void> {
    this.pending.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.auth.login(this.username.trim(), this.password));
      this.router.navigate(['/']);
    } catch (e) {
      this.error.set(errorMessage(e, 'Nie udało się zalogować.'));
    } finally {
      this.pending.set(false);
    }
  }
}
