/**
 * Valida la ruta a la que se vuelve tras ingresar (`?volver=`). Solo se aceptan rutas del propio
 * sitio: sin esto, `/auth/login?volver=https://malo.example` sería un redirect abierto que un
 * atacante usa para llevar a la víctima a otro dominio justo después de autenticarse de verdad.
 * Devuelve `null` si la ruta no es segura.
 */
export function rutaInternaSegura(ruta: string | null | undefined): string | null {
  if (!ruta || ruta.length > 512) return null;
  // Debe empezar con una sola "/": "//host" y "/\host" los interpretan como otro origen.
  if (!ruta.startsWith("/") || ruta.startsWith("//") || ruta.startsWith("/\\")) return null;
  // Sin esquemas, barras invertidas ni caracteres de control (que los navegadores normalizan).
  // oxlint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(ruta)) return null;
  // No volver a las propias rutas de auth: provocaría un bucle.
  if (ruta.startsWith("/auth/") || ruta === "/ingresar" || ruta.startsWith("/ingresar?"))
    return null;
  return ruta;
}
