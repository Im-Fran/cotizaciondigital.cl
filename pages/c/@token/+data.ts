import { render } from "vike/abort";
import type { PageContextServer } from "vike/types";
import {
  obtenerVistaPublica,
  registrarApertura,
  tokenValido,
} from "../../../server/cotizaciones/publica";

/**
 * Vista pública del cliente. No hay sesión: el token del enlace es la única credencial. Un token mal
 * formado, inexistente, de un borrador o de una cotización anulada responden igual (404). Abrir el
 * enlace registra el evento `abierta` (con límite). Los datos viajan solo al navegador de quien tiene
 * el enlace; el token no se escribe en ningún log.
 */
export async function data(pageContext: PageContextServer) {
  const token = pageContext.routeParams.token;
  if (!tokenValido(token)) throw render(404, "Cotización no encontrada");
  const vista = await obtenerVistaPublica(pageContext.db, token);
  if (!vista) throw render(404, "Cotización no encontrada");
  await registrarApertura(pageContext.db, vista.id);
  return { vista, token };
}
export type Data = Awaited<ReturnType<typeof data>>;
