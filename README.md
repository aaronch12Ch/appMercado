# appMercado (web)

Angular 21 con SSR y Tailwind CSS 4. **Fases 9 a 14:** base, acceso y cuenta; zonas y mercados en la portada, y cada mercado con sus locales y la comparación de productos por precio y calidad; carrito, pedidos con seguimiento y puntos del cliente; panel del local (pedidos, productos y premios), reparto y administración.

```powershell
npm ci
```

```powershell
npm start
```

Abre `http://localhost:4200`. Necesita ApiGateway en `http://localhost:8080` (repositorio `mercadoMicros`).

## Comprobaciones

`npm run lint`, `npm run names`, `npm run coverage`, `npm run build`.

## Pruebas de navegador

`npm run build` y `npm run e2e`: un pedido completo entre cliente, local y repartidor, y revisión de accesibilidad (axe, WCAG 2.2 AA) sin desplazamiento horizontal a 320 píxeles, en computadora y celular. Usan la API simulada de `e2e/MockApi.mjs`, así que **no comprueban el backend real**. La primera vez: `npx playwright install chromium`, o `$env:BROWSER_CHANNEL="msedge"` para usar Edge.

Lighthouse de la portada en celular, con la API simulada en una PC (25 de diciembre de 2026): rendimiento 92, accesibilidad 100.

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

El token se guarda en `sessionStorage`: se borra al cerrar la pestaña. Para todos los roles: a los 4 minutos sin actividad se pregunta si quiere continuar y a los 5 se cierra; en el minuto 9 de cada periodo se pregunta otra vez, hasta dos veces, y el tercero cierra la sesión. El repartidor no recibe avisos mientras lleva un pedido.

## Pendiente

- Historial de precios en el panel del local.
- Pruebas de extremo a extremo contra el backend real.
- Revisión a mano con lector de pantalla: las herramientas automáticas no detectan todo.

## App para Android

La app (carpeta `android/`, hecha con Capacitor) muestra la web publicada que indica `capacitor.config.json`.
Los cambios de la web se ven sin volver a instalarla. Sin conexión muestra `mobile/index.html`.

1. `npm ci`
2. `npx cap sync android`
3. `npx cap open android` abre Android Studio; ahí se elige el celular y se pulsa **Run**.

El botón "Entrar" del correo abre la app porque `public/.well-known/assetlinks.json` lleva la huella de la firma
con la que se compiló. Al firmar con otra llave (la de publicación, u otra computadora) hay que añadir su huella.

La ubicación del repartidor solo se envía con la app abierta y la pantalla encendida.

## App Android: qa y producción

```bash
npm install
npx cap sync android
```

En Android Studio abre `android` y elige en **Build Variants**:

| Variante | Abre | ¿Se puede inspeccionar? |
|---|---|---|
| `qaDebug` | la copia local, con el celular por USB | Sí |
| `prodRelease` | la app publicada | No |

Para `qaDebug`, con la web y el backend encendidos:

```bash
adb reverse tcp:4200 tcp:4200
adb reverse tcp:18080 tcp:18080
adb reverse tcp:9090 tcp:9090
adb reverse tcp:8025 tcp:8025
```

`prodRelease` se firma en **Build > Generate Signed App Bundle / APK**. La llave y su contraseña se guardan fuera del repositorio.

