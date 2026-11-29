import type { PageContextServer } from "vike/types";
import { buildCsp } from "../shared/csp";

/** CSP con el nonce por request de Vike (ver shared/csp.ts). */
export function headersResponse(pageContext: PageContextServer): HeadersInit {
  return {
    "Content-Security-Policy": buildCsp(pageContext.cspNonce ?? null, import.meta.env.DEV),
  };
}
