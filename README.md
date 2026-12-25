# appMercado (web)

Angular 21 con SSR y Tailwind CSS 4. **Fase 9:** base, registro, acceso con código, activación, recuperación y cuenta.

```powershell
npm ci
```

```powershell
npm start
```

Abre `http://localhost:4200`. Necesita ApiGateway en `http://localhost:8080` (repositorio `mercadoMicros`).

## Comprobaciones

`npm run lint`, `npm run names`, `npm run coverage`, `npm run build`.

## Publicar

`npm run build` y `npm run serve`, o la imagen de `Dockerfile`. Variables en `.env.example`:

- `API_URL`: dirección pública de ApiGateway. En ApiGateway, `CORS_ORIGINS` debe incluir la dirección de esta web.
- `IMAGE_URL`: origen del bucket de imágenes.
- `ALLOWED_HOSTS`: dominios por los que se sirve la web.

El servidor pone la política de seguridad con un nonce distinto en cada respuesta.

## Sesión

El token se guarda en `sessionStorage`: se borra al cerrar la pestaña. Administrador y trabajador reciben un aviso antes de que venza y pueden renovarla dos veces.

## Pendiente

- Zonas, mercados y productos (fase 10); carrito, pedidos y puntos; paneles de local, reparto y administración.
- Pruebas de extremo a extremo en celular y computadora.
