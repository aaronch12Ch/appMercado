import { Routes } from '@angular/router';
import { signedIn, withRole } from './core/AuthGuard';
import { Home } from './features/home/Home';

export const routes: Routes = [
  { path: '', component: Home, title: 'Mercapuerta' },
  {
    path: 'mercados/:id',
    loadComponent: () => import('./features/market/MarketPage').then((m) => m.MarketPage),
    title: 'Mercado',
  },
  {
    path: 'carrito',
    canActivate: [signedIn],
    loadComponent: () => import('./features/cart/CartPage').then((m) => m.CartPage),
    title: 'Carrito',
  },
  {
    path: 'pedidos',
    canActivate: [signedIn],
    loadComponent: () => import('./features/orders/Orders').then((m) => m.Orders),
    title: 'Mis pedidos',
  },
  {
    path: 'pedidos/:id',
    canActivate: [signedIn],
    loadComponent: () => import('./features/orders/OrderPage').then((m) => m.OrderPage),
    title: 'Pedido',
  },
  {
    path: 'puntos',
    canActivate: [signedIn],
    loadComponent: () => import('./features/points/Points').then((m) => m.Points),
    title: 'Mis puntos',
  },
  {
    path: 'local',
    canActivate: [withRole('WORKER')],
    loadComponent: () => import('./features/stall/StallPanel').then((m) => m.StallPanel),
    title: 'Mi local',
  },
  {
    path: 'reparto',
    canActivate: [withRole('COURIER')],
    loadComponent: () => import('./features/courier/CourierPage').then((m) => m.CourierPage),
    title: 'Reparto',
  },
  {
    path: 'admin',
    canActivate: [withRole('ADMIN')],
    loadComponent: () => import('./features/admin/AdminPage').then((m) => m.AdminPage),
    title: 'Administración',
  },
  {
    path: 'privacidad',
    loadComponent: () => import('./features/legal/Privacy').then((m) => m.Privacy),
    title: 'Aviso de privacidad',
  },
  {
    path: 'terminos',
    loadComponent: () => import('./features/legal/Terms').then((m) => m.Terms),
    title: 'Términos de uso',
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
