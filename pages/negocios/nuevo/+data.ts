import { redirect } from "vike/abort";
import type { PageContextServer } from "vike/types";

export function data(pageContext: PageContextServer) {
  if (!pageContext.user) throw redirect("/ingresar?volver=/negocios/nuevo");
}
