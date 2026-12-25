import { RenderMode, ServerRoute } from '@angular/ssr';

// Nada se prerenderiza: cada respuesta necesita su propio nonce.
export const serverRoutes: ServerRoute[] = [
  // Dependen de datos que solo existen en el navegador: la sesión y el fragmento del enlace.
  { path: 'cuenta', renderMode: RenderMode.Client },
  { path: 'activar', renderMode: RenderMode.Client },
  { path: 'carrito', renderMode: RenderMode.Client },
  { path: 'pedidos', renderMode: RenderMode.Client },
  { path: 'pedidos/:id', renderMode: RenderMode.Client },
  { path: 'puntos', renderMode: RenderMode.Client },
  { path: 'local', renderMode: RenderMode.Client },
  { path: 'reparto', renderMode: RenderMode.Client },
  { path: 'admin', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
