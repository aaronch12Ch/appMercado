import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { contentSecurityPolicy, fixedHeaders, markPage } from './app/core/SecurityHeaders';
import { configuredApi } from './app/core/ServerEnvironment';

const api = configuredApi();
const images = process.env['IMAGE_URL'] || '';
// Cabecera en la que el proxy de delante pone la dirección del visitante; sin proxy queda vacía.
const clientIpHeader = process.env['CLIENT_IP_HEADER'] || '';
const allowedHosts = (process.env['ALLOWED_HOSTS'] || 'localhost,127.0.0.1').split(',').map((host) => host.trim());
const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine({ allowedHosts });

app.disable('x-powered-by');
app.use((_request, response, next) => {
  response.set(fixedHeaders);
  next();
});

app.get('/health', (_request, response) => {
  response.json({ status: 'UP' });
});

// Android comprueba aquí que la app puede abrir los enlaces de esta web.
app.use('/.well-known', express.static(join(browserDistFolder, '.well-known'), { maxAge: '1h' }));

app.use(express.static(browserDistFolder, { maxAge: '1y', index: false, redirect: false }));

app.use((request, response, next) => {
  const visitor = (clientIpHeader && request.get(clientIpHeader)) || request.socket.remoteAddress;
  angularApp
    .handle(request, { visitor })
    .then(async (rendered) => {
      if (!rendered) {
        return next();
      }
      if (!rendered.headers.get('content-type')?.includes('text/html')) {
        return writeResponseToNodeResponse(rendered, response);
      }
      const nonce = randomBytes(16).toString('base64');
      const headers = new Headers(rendered.headers);
      headers.delete('content-length');
      headers.set('Content-Security-Policy', contentSecurityPolicy(nonce, api, images));
      // Una página con nonce no se puede reutilizar.
      headers.set('Cache-Control', 'no-store');
      const page = markPage(await rendered.text(), nonce, api);
      return writeResponseToNodeResponse(new Response(page, { status: rendered.status, headers }), response);
    })
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`event=web_started port=${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
