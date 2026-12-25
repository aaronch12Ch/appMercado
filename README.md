# appMercado (web)

Angular 21 con SSR y Tailwind CSS 4. **Fases 9 a 12:** base, acceso y cuenta; zonas y mercados en la portada, y cada mercado con sus locales y la comparación de productos por precio y calidad; carrito, pedidos con seguimiento y puntos del cliente; panel del local (pedidos, productos y premios) y reparto.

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

El servidor web pide los datos públicos a ApiGateway al armar cada página. Para el límite de peticiones por dirección, todos los visitantes cuentan como una sola: falta resolverlo antes de publicar.

## Carrito

Se guarda en `localStorage` (productos, precios vistos y cantidades; ningún dato personal) y es de un solo mercado. El precio que se cobra lo decide el servidor: si cambió, se actualiza el carrito y el cliente confirma de nuevo.

## Sesión

El token se guarda en `sessionStorage`: se borra al cerrar la pestaña. Administrador y trabajador reciben un aviso antes de que venza y pueden renovarla dos veces.

## Pendiente

- Historial de precios en el panel del local.
- Panel de administración.
- Pruebas de extremo a extremo en celular y computadora.
