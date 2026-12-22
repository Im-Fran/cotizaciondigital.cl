import { render } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { obtenerVistaPublica, tokenValido } from "../../../../server/cotizaciones/publica";

/**
 * Hoja de la cotización lista para imprimir: es lo que Browser Rendering convierte en PDF. No registra
 * la apertura (la visita es del servidor, no del cliente) y no lleva nada de la app alrededor.
 */
export async function data(pageContext: PageContextServer) {
  const token = pageContext.routeParams.token;
  if (!tokenValido(token)) throw render(404, "Cotización no encontrada");
  const vista = await obtenerVistaPublica(pageContext.db, token);
  if (!vista) throw render(404, "Cotización no encontrada");
  return { vista };
}
export type Data = Awaited<ReturnType<typeof data>>;
