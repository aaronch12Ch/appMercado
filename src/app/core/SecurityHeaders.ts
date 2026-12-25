/** Cabeceras y marcas que el servidor pone en cada página. */
export function contentSecurityPolicy(nonce: string, api: string, images: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${images}`.trim(),
    `connect-src 'self' ${api}`,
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

export function markPage(html: string, nonce: string, api: string): string {
  const safeApi = api.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return html
    .replace(/<script(?![^>]*\snonce=)/g, `<script nonce="${nonce}"`)
    .replace('<app-root', `<app-root ngCspNonce="${nonce}"`)
    .replace('</head>', `<meta name="api-url" content="${safeApi}"></head>`);
}
