// Content-Security-Policy del sitio. La emite pages/+headersResponse.ts con el nonce por request
// que genera Vike (`csp: { nonce: true }`). Sin nonce, el <script type="module"> inline de
// hidratación queda bloqueado y la página se ve completa por SSR pero no responde. No lo declares
// además en `secureHeaders`: lo sobrescribiría y borraría el nonce.
//
// Cada origen de terceros se agrega aquí con la pantalla que lo necesita. Hoy no hay ninguno
// (fuentes self-hosted, sin analytics de terceros).

const BASE: Record<string, string[]> = {
  "default-src": ["'self'"],
  // 'unsafe-inline': el CSS que Vike/Tailwind inyecta y los estilos de los correos van en línea.
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "form-action": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "frame-ancestors": ["'none'"],
};

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/**
 * `nonce`: el que Vike puso en los <script> de esta request (null si no generó ninguno).
 * `isDev`: lo pasa quien llama con `import.meta.env.DEV`; Vite lo resuelve al compilar, así que el
 * bundle desplegado solo lleva la rama estricta. Por parámetro para que la función sea pura.
 */
export function buildCsp(nonce: string | null, isDev: boolean): string {
  return serialize({
    ...BASE,
    ...(isDev ? { "connect-src": ["ws:", ...BASE["connect-src"]] } : {}),
    "script-src": isDev
      ? ["'self'", "'unsafe-inline'", "'unsafe-eval'"]
      : ["'self'", ...(nonce ? [`'nonce-${nonce}'`] : [])],
  });
}
