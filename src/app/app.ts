import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { MODE_KEY } from './app.routes';
import { SaveRegistry } from './shared/save-registry';
import { ProfileDialog } from './auth/profile-dialog';
import { AuthService } from './core/auth.service';
import { ProjectStore } from './core/project.store';
import { ThemeService } from './core/theme.service';
import { UNITS, UnitService } from './core/units';
import { Footer } from './footer/footer';
import { LANG, Lang, TPipe, setLang } from './core/i18n';

@Component({
  selector: 'app-root',
  imports: [TPipe, RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule, Footer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly units = inject(UnitService);
  protected readonly unitList = UNITS;
  protected readonly lang = LANG;

  protected setLang(lang: Lang): void {
    setLang(lang);
  }
  private readonly store = inject(ProjectStore);
  private readonly saves = inject(SaveRegistry);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  constructor() {
    // zapamiętujemy tryb, żeby `/` otwierał ostatnio używany
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      const mode = e.urlAfterRedirects.startsWith('/2d') ? '2d' : e.urlAfterRedirects.startsWith('/1d') ? '1d' : null;
      if (mode) localStorage.setItem(MODE_KEY, mode);
    });
  }

  protected openProfile(): void {
    this.dialog.open(ProfileDialog, { width: '520px', maxWidth: '95vw', autoFocus: false });
  }

  protected async logout(): Promise<void> {
    await this.saves.flushAll();
    this.auth.logout();
    // dane API z cache service workera (tryb offline) nie mogą zostać dla następnej osoby na tym urządzeniu
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.includes('ngsw') && k.includes('data')).map((k) => caches.delete(k)));
    }
    this.router.navigate(['/']);
  }
}
