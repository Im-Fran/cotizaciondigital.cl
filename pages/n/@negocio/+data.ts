import { render, redirect } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { marcarUltimoNegocio, obtenerMembresia } from "../../../server/negocios/service";

/**
 * Autorización de TODO lo que cuelga de `/n/:negocio`. Se hace aquí (hook de datos, solo servidor)
 * y no en un guard de cliente: un negocio ajeno y uno inexistente responden igual (404), para no
 * revelar qué negocios existen.
 */
export async function data(pageContext: PageContextServer) {
  const { user, db } = pageContext;
  if (!user) throw redirect(`/ingresar?volver=${encodeURIComponent(pageContext.urlPathname)}`);
  const membresia = await obtenerMembresia(db, user.id, pageContext.routeParams.negocio!);
  if (!membresia) throw render(404, "Negocio no encontrado");
  // Recuerda el último negocio usado para preseleccionarlo en /negocios.
  if (user.ultimoNegocioId !== membresia.negocio.id)
    await marcarUltimoNegocio(db, user.id, membresia.negocio.id);
  return membresia;
}
export type Data = Awaited<ReturnType<typeof data>>;
