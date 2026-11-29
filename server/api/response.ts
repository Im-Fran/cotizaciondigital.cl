// REQUIREMENT.MD §10 — { data } o { error: { code, message, details } }, códigos SCREAMING_SNAKE_CASE.

export function jsonData(data: unknown, status = 200): Response {
  return Response.json({ data }, { status });
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): Response {
  return Response.json({ error: { code, message, details } }, { status });
}

/**
 * Redirect desde un handler de la API.
 *
 * **No uses `Response.redirect()`**: esa forma devuelve la respuesta con los headers en guard
 * "immutable" (spec de Fetch). El `secureHeaders` de `server/hono.ts` corre después y hace
 * `.set()` sobre ellos, lo que lanza un TypeError que Hono convierte en 500 — conservando el
 * `Location`, así que la respuesta *parece* un redirect en los logs pero ningún navegador la
 * sigue. Construida así, en cambio, los headers quedan mutables. Ver el test de regresión en
 * `tests/security-headers.test.ts`.
 */
export function redirect(location: string, status: 301 | 302 = 302): Response {
  return new Response(null, { status, headers: { location } });
}
