import type { PageContextServer } from "vike/types";
import { buildCsp } from "../shared/csp";

/** CSP con el nonce por request de Vike (ver shared/csp.ts). */
export function headersResponse(pageContext: PageContextServer): HeadersInit {
  const csp = buildCsp(pageContext.cspNonce ?? null, import.meta.env.DEV);
  // La vista pública del cliente (`/c/:token`) no se indexa ni se guarda en caché compartida: el
  // enlace es la credencial.
  if (pageContext.urlPathname.startsWith("/c/"))
    return {
      "Content-Security-Policy": csp,
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    };
  return { "Content-Security-Policy": csp };
}
