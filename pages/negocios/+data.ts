import { redirect } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { listarNegociosDeUsuario } from "../../server/negocios/service";

export async function data(pageContext: PageContextServer) {
  const { user, db } = pageContext;
  if (!user) throw redirect("/ingresar?volver=/negocios");
  const negocios = await listarNegociosDeUsuario(db, user.id);
  return { negocios, ultimoNegocioId: user.ultimoNegocioId };
}
export type Data = Awaited<ReturnType<typeof data>>;
