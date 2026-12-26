import { HttpInterceptorFn } from '@angular/common/http';
import { REQUEST_CONTEXT, inject } from '@angular/core';
import { configuredApi } from './ServerEnvironment';

export interface RenderContext {
  visitor?: string;
}

/**
 * Solo en el servidor. Todas sus peticiones salen de la misma dirección, así que dice a ApiGateway
 * para qué visitante pide y lo demuestra con un secreto que nunca llega al navegador.
 */
export const forwardingInterceptor: HttpInterceptorFn = (request, next) => {
  const visitor = (inject(REQUEST_CONTEXT, { optional: true }) as RenderContext | null)?.visitor;
  const secret = process.env['WEB_SECRET'];
  if (!visitor || !secret || !request.url.startsWith(`${configuredApi()}/`)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { 'X-Web-Secret': secret, 'X-Client-Ip': visitor } }));
};
