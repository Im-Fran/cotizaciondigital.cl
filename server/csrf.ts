/**
 * Protección CSRF para mutaciones con cookie de sesión (PROMPT.md §10). SameSite=Lax ya frena
 * los POST entre sitios; esto es la segunda capa: el `Origin` (o, si falta, `Sec-Fetch-Site`) debe
 * ser el propio sitio. Devuelve true si la petición es segura de procesar.
 */
export function origenValido(request: Request, siteUrl: string): boolean {
  const metodo = request.method.toUpperCase();
  if (metodo === "GET" || metodo === "HEAD" || metodo === "OPTIONS") return true;
  const origin = request.headers.get("origin");
  if (origin) return origin === new URL(siteUrl).origin;
  return request.headers.get("sec-fetch-site") === "same-origin";
}
