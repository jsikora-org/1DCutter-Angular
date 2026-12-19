import { Routes } from '@angular/router';
import { t } from './core/i18n';

export const MODE_KEY = 'onedcutter-mode';

/** `/` -> ostatnio używany tryb (1D albo 2D). */
function lastMode(): string {
  try {
    return localStorage.getItem(MODE_KEY) === '2d' ? '2d' : '1d';
  } catch {
    return '1d';
  }
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: () => lastMode() },
  { path: '1d', loadComponent: () => import('./cutter/cutter-page').then((m) => m.CutterPage), title: t('Rozkrój 1D – Cutting Optimizer') },
  { path: '1d/warsztat', loadComponent: () => import('./workshop/workshop-1d').then((m) => m.Workshop1D), title: t('Warsztat 1D – Cutting Optimizer') },
  { path: '2d/warsztat', loadComponent: () => import('./workshop/workshop-2d').then((m) => m.Workshop2D), title: t('Warsztat 2D – Cutting Optimizer') },
  { path: '2d', loadComponent: () => import('./sheet/sheet-page').then((m) => m.SheetPage), title: t('Rozkrój 2D – Cutting Optimizer') },
  { path: 'share/:token', loadComponent: () => import('./share/share-page').then((m) => m.SharePage), title: t('Udostępniony projekt – Cutting Optimizer') },
  { path: 'login', loadComponent: () => import('./auth/login-page').then((m) => m.LoginPage), title: t('Logowanie – Cutting Optimizer') },
  { path: 'register', loadComponent: () => import('./auth/register-page').then((m) => m.RegisterPage), title: t('Rejestracja – Cutting Optimizer') },
  { path: '**', redirectTo: '' },
];
