import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { Api } from './api';

const TOKEN_KEY = 'onedcutter-token';

interface TokenInfo {
  username: string;
  expiresAt: number;
}

function decode(token: string | null): TokenInfo | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { username: payload.sub, expiresAt: payload.exp * 1000 };
  } catch {
    return null;
  }
}

/**
 * Stan logowania. Wylogowanie dzieje się tylko świadomie: przycisk, wygaśnięcie tokena (timer) albo
 * 401 z API (interceptor). Stara wersja wylogowywała przy każdym sprawdzeniu isLogged() w szablonie
 * i przy samym wejściu na stronę logowania.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  private readonly token = signal<string | null>(this.readStored());
  private readonly info = computed(() => decode(this.token()));
  private expiryTimer?: ReturnType<typeof setTimeout>;

  readonly isLoggedIn = computed(() => this.info() !== null);
  readonly username = computed(() => this.info()?.username ?? null);
  /** Ustawiany, gdy sesja wygasła — strona logowania pokazuje komunikat. */
  readonly sessionExpired = signal(false);

  constructor() {
    this.scheduleExpiry();
  }

  getToken(): string | null {
    return this.isLoggedIn() ? this.token() : null;
  }

  login(username: string, password: string): Observable<string> {
    return this.api.login(username, password).pipe(
      tap((token) => {
        localStorage.setItem(TOKEN_KEY, token);
        this.sessionExpired.set(false);
        this.token.set(token);
        this.scheduleExpiry();
      }),
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    clearTimeout(this.expiryTimer);
    this.token.set(null);
  }

  /** Token odrzucony albo wygasły. */
  expire(): void {
    if (!this.token()) return;
    this.logout();
    this.sessionExpired.set(true);
    this.router.navigate(['/login']);
  }

  private readStored(): string | null {
    const token = localStorage.getItem(TOKEN_KEY);
    const info = decode(token);
    if (!info || info.expiresAt <= Date.now()) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return token;
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const info = this.info();
    if (!info) return;
    // setTimeout przyjmuje max ~24,8 dnia; token żyje 12 h
    this.expiryTimer = setTimeout(() => this.expire(), Math.max(0, info.expiresAt - Date.now()));
  }
}
