import { Routes } from '@angular/router';
import { signedIn } from './core/AuthGuard';
import { Home } from './features/home/Home';

export const routes: Routes = [
  { path: '', component: Home, title: 'appMercado' },
  {
    path: 'mercados/:id',
    loadComponent: () => import('./features/market/MarketPage').then((m) => m.MarketPage),
    title: 'Mercado',
  },
  { path: 'login', loadComponent: () => import('./features/auth/Login').then((m) => m.Login), title: 'Entrar' },
  {
    path: 'registro',
    loadComponent: () => import('./features/auth/Register').then((m) => m.Register),
    title: 'Crear cuenta',
  },
  {
    path: 'recuperar',
    loadComponent: () => import('./features/auth/Recover').then((m) => m.Recover),
    title: 'Recuperar contraseña',
  },
  {
    path: 'activar',
    loadComponent: () => import('./features/auth/Activate').then((m) => m.Activate),
    title: 'Activar cuenta',
  },
  {
    path: 'cuenta',
    canActivate: [signedIn],
    loadComponent: () => import('./features/account/Account').then((m) => m.Account),
    title: 'Mi cuenta',
  },
  { path: '**', redirectTo: '' },
];
