import { redirect } from "vike/abort";
import type { PageContextServer } from "vike/types";

// La raíz no tiene contenido propio todavía: lleva a quien ya ingresó a sus negocios y al resto a ingresar.
export function data(pageContext: PageContextServer) {
  throw redirect(pageContext.user ? "/negocios" : "/ingresar");
}
