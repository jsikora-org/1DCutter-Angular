import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ProjectStore } from '../core/project.store';
import { TPipe, t } from '../core/i18n';

@Component({
  selector: 'app-profile-dialog',
  imports: [TPipe, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-dialog.html',
  styleUrl: './profile-dialog.scss',
})
export class ProfileDialog {
  protected readonly store = inject(ProjectStore);
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ref = inject(MatDialogRef<ProfileDialog>);

  private readonly user = this.store.user();
  protected readonly username = this.user?.username ?? this.auth.username();
  protected readonly missingEmail = !this.user?.email;

  // dane
  protected email = this.user?.email ?? '';
  protected phone = this.user?.phone ?? '';
  protected website = this.user?.website ?? '';
  // ustawienia
  protected defaultKerf: number | null = this.user?.defaultKerf ?? null;
  protected defaultTrim: number | null = this.user?.defaultTrim ?? null;
  protected currency = this.user?.currency ?? 'zł';
  // hasło
  protected currentPassword = '';
  protected newPassword = '';
  protected repeatPassword = '';
  // usunięcie
  protected deletePassword = '';

  protected readonly pending = signal(false);
  protected readonly message = signal<{ ok: boolean; text: string } | null>(null);

  protected async saveProfile(): Promise<void> {
    await this.run(async () => {
      const u = await firstValueFrom(
        this.api.updateUser({ email: this.email.trim(), phone: this.phone, website: this.website }),
      );
      this.store.user.set(u);
    }, 'Zapisano dane.');
  }

  protected async saveDefaults(): Promise<void> {
    await this.run(async () => {
      const u = await firstValueFrom(
        this.api.updateUser({
          defaultKerf: this.defaultKerf ?? undefined,
          defaultTrim: this.defaultTrim ?? undefined,
          currency: this.currency,
        }),
      );
      this.store.user.set(u);
    }, 'Zapisano ustawienia — będą użyte w nowych projektach.');
  }

  protected async changePassword(): Promise<void> {
    if (this.newPassword !== this.repeatPassword) {
      this.message.set({ ok: false, text: 'Nowe hasła się różnią.' });
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.api.changePassword(this.currentPassword, this.newPassword));
      this.currentPassword = this.newPassword = this.repeatPassword = '';
    }, 'Hasło zmienione.');
  }

  protected async deleteAccount(): Promise<void> {
    if (!confirm(t('Na pewno usunąć konto razem ze wszystkimi projektami? Tego nie da się cofnąć.'))) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteAccount(this.deletePassword));
      this.auth.logout();
      this.ref.close();
      this.router.navigate(['/']);
    }, 'Konto usunięte.');
  }

  private async run(op: () => Promise<void>, success: string): Promise<void> {
    this.pending.set(true);
    this.message.set(null);
    try {
      await op();
      this.message.set({ ok: true, text: success });
    } catch (e) {
      this.message.set({ ok: false, text: errorMessage(e) });
    } finally {
      this.pending.set(false);
    }
  }
}
