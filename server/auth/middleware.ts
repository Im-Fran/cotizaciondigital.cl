import { enhance, type UniversalMiddleware } from "@universal-middleware/core";
import { COOKIE_SESION, usuarioDeSesion, type UsuarioSesion } from "./sesion";
import { leerCookies } from "./cookies";
import { dbD1 } from "../../database/drizzle/db";
import { getDbFromRuntime } from "../../database/d1/helpers";

declare global {
  namespace Universal {
    interface Context {
      user: UsuarioSesion | null;
    }
  }
}

/** Pone `context.user` (o null) leyendo la cookie de sesión. Va después de `dbMiddleware`. */
export const authSessionMiddleware: UniversalMiddleware = enhance(
  async (request, context, runtime) => {
    const token = leerCookies(request.headers.get("cookie"))[COOKIE_SESION];
    const db = dbD1(await getDbFromRuntime(runtime));
    return { ...context, user: await usuarioDeSesion(db, token) };
  },
  { name: "cotizaciondigital:auth-session", immutable: false },
);
