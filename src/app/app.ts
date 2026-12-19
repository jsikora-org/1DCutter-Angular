import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ProfileDialog } from './auth/profile-dialog';
import { AuthService } from './core/auth.service';
import { ProjectStore } from './core/project.store';
import { ThemeService } from './core/theme.service';
import { Footer } from './footer/footer';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule, Footer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly store = inject(ProjectStore);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  protected openProfile(): void {
    this.dialog.open(ProfileDialog, { width: '420px', autoFocus: false });
  }

  protected async logout(): Promise<void> {
    await this.store.flush();
    this.auth.logout();
    this.router.navigate(['/']);
  }
}
