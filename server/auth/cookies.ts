/** Lee las cookies de un header `Cookie` como mapa nombre → valor. */
export function leerCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const par of (header ?? "").split(";")) {
    const i = par.indexOf("=");
    if (i > 0) out[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim());
  }
  return out;
}

/** `Set-Cookie` HttpOnly + SameSite=Lax. `Secure` solo si el sitio va por https (no en localhost). */
export function cookie(
  nombre: string,
  valor: string,
  opts: { maxAgeSeg: number; secure: boolean },
): string {
  return [
    `${nombre}=${encodeURIComponent(valor)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${opts.maxAgeSeg}`,
    ...(opts.secure ? ["Secure"] : []),
  ].join("; ");
}

export const borrarCookie = (nombre: string, secure: boolean) =>
  cookie(nombre, "", { maxAgeSeg: 0, secure });
