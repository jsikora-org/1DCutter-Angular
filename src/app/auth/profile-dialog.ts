import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ProjectStore } from '../core/project.store';

@Component({
  selector: 'app-profile-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Mój profil</h2>
    <mat-dialog-content class="form">
      <p class="dim">
        <b>{{ store.user()?.username }}</b><br />
        {{ store.user()?.email }}
      </p>
      <mat-form-field appearance="outline">
        <mat-label>Telefon</mat-label>
        <input matInput [(ngModel)]="phone" name="phone" />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Strona www</mat-label>
        <input matInput [(ngModel)]="website" name="website" />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Anuluj</button>
      <button mat-flat-button type="button" (click)="save()" [disabled]="saving()">Zapisz</button>
    </mat-dialog-actions>
  `,
  styles: `.form { display: flex; flex-direction: column; min-width: min(360px, 80vw); }`,
})
export class ProfileDialog {
  protected readonly store = inject(ProjectStore);
  private readonly ref = inject(MatDialogRef<ProfileDialog>);

  protected phone = this.store.user()?.phone ?? '';
  protected website = this.store.user()?.website ?? '';
  protected readonly saving = signal(false);

  protected async save(): Promise<void> {
    this.saving.set(true);
    const ok = await this.store.updateProfile(this.phone, this.website);
    this.saving.set(false);
    if (ok) this.ref.close();
  }
}
