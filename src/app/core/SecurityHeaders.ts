/**
 * Arma la política de seguridad de contenido de cada página.
 * Cabeceras y marcas que el servidor pone en cada página.
 * @param nonce valor único de esta respuesta para permitir sus scripts.
 * @param api dirección de la API.
 * @param images dirección de las imágenes.
 * @returns el texto de la cabecera.
 */
export function contentSecurityPolicy(nonce: string, api: string, images: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: https://tile.openstreetmap.org ${images}`.trim(),
    `connect-src 'self' https://nominatim.openstreetmap.org ${api}`,
    "font-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    // 'self' y no 'none': Angular necesita <base href> para cargar sus archivos en rutas anidadas.
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const fixedHeaders: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), payment=(), geolocation=(self)',
};

// Recorre comentarios, scripts y etiquetas respetando las comillas: un nombre que contenga "<script"
// dentro de un atributo no debe recibir el nonce.
const attributes = `(?:"[^"]*"|'[^']*'|[^'">])*`;
const tokens = new RegExp(
  `<!--[\\s\\S]*?-->|<(script|style)(?=[\\s/>])${attributes}>[\\s\\S]*?</\\1\\s*>|<[a-zA-Z]${attributes}>`,
  'gi',
);

/**
 * Marca los scripts con el nonce y escribe la dirección de la API en la página.
 * @param html página generada.
 * @param nonce valor de esta respuesta.
 * @param api dirección de la API.
 * @returns la página marcada.
 */
export function markPage(html: string, nonce: string, api: string): string {
  const safeApi = api.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return html
    .replace(tokens, (token, raw?: string) =>
      raw?.toLowerCase() === 'script' ? `<script nonce="${nonce}"${token.slice('<script'.length)}` : token,
    )
    .replace('<app-root', `<app-root ngCspNonce="${nonce}"`)
    .replace('</head>', `<meta name="api-url" content="${safeApi}"></head>`);
}
