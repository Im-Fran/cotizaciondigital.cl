import { redirect } from "vike/abort";
import type { PageContextServer } from "vike/types";
import { rutaInternaSegura } from "../../shared/ruta-segura";

const ERRORES: Record<string, string> = {
  acceso_denegado: "Cancelaste el ingreso. Cuando quieras, vuelve a intentarlo.",
  estado_invalido: "El ingreso caducó o se abrió en otro navegador. Inténtalo de nuevo.",
  intercambio_fallido: "No pudimos completar el ingreso con FranciscoSolis. Inténtalo de nuevo.",
  sso_no_disponible: "FranciscoSolis no responde en este momento. Inténtalo en unos minutos.",
  sso_error: "FranciscoSolis devolvió un error al ingresar. Inténtalo de nuevo.",
};

export function data(pageContext: PageContextServer) {
  if (pageContext.user) throw redirect("/negocios");
  const q = pageContext.urlParsed.search;
  const volver = rutaInternaSegura(q.volver);
  return {
    error: q.error ? (ERRORES[q.error] ?? ERRORES.sso_error!) : null,
    loginHref: volver ? `/auth/login?volver=${encodeURIComponent(volver)}` : "/auth/login",
  };
}
export type Data = ReturnType<typeof data>;
