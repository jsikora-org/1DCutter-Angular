import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./cutter/cutter-page').then((m) => m.CutterPage), title: '1D Cutting Optimizer' },
  { path: 'login', loadComponent: () => import('./auth/login-page').then((m) => m.LoginPage), title: 'Logowanie – 1D Cutter' },
  { path: 'register', loadComponent: () => import('./auth/register-page').then((m) => m.RegisterPage), title: 'Rejestracja – 1D Cutter' },
  { path: '**', redirectTo: '' },
];
