import { enhance, type UniversalHandler } from "@universal-middleware/core";
import { getDbFromRuntime } from "../../database/d1/helpers";
import { dbD1, type Db } from "../../database/drizzle/db";
import { puedeEditar } from "../../shared/roles";
import type { Rol } from "../../shared/schemas/negocio";
import type { UsuarioSesion } from "../auth/sesion";
import { origenValido } from "../csrf";
import { env } from "../env";
import { obtenerMembresia, type NegocioResumen } from "../negocios/service";
import { jsonError } from "./response";

export type ContextoNegocio = {
  request: Request;
  db: Db;
  user: UsuarioSesion;
  negocio: NegocioResumen;
  roles: Rol[];
  /** Parámetros de la ruta (`:id`, etc.), sin `:negocio`. */
  params: Record<string, string>;
};

/** Convierte `/api/n/:negocio/contactos/:id` en una regex y extrae los parámetros de la URL. */
function extraerParams(patron: string, pathname: string): Record<string, string> | null {
  const nombres: string[] = [];
  const regex = new RegExp(
    `^${patron.replace(/:([a-zA-Z]+)/g, (_m, n: string) => (nombres.push(n), "([^/]+)"))}/?$`,
  );
  const m = regex.exec(pathname);
  if (!m) return null;
  return Object.fromEntries(nombres.map((n, i) => [n, decodeURIComponent(m[i + 1]!)]));
}

/** Lee el cuerpo JSON; devuelve `undefined` si no es JSON válido. */
export async function leerJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * Envoltorio de todo endpoint que vive bajo un negocio (`/api/n/:negocio/…`). Es el ÚNICO lugar donde
 * se autoriza: exige sesión, comprueba el origen en mutaciones, resuelve la membresía del usuario en
 * ese negocio (un negocio ajeno responde igual que uno inexistente: 404) y, si `escribe`, exige un rol
 * que pueda modificar. El handler interno solo recibe un negocio ya autorizado.
 */
export function negocioHandler(
  opts: {
    name: string;
    path: string;
    method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    escribe?: boolean;
  },
  fn: (c: ContextoNegocio) => Promise<Response>,
): UniversalHandler {
  return enhance(
    async (request, context, runtime) => {
      const user = (context as { user?: UsuarioSesion | null }).user;
      if (!user) return jsonError("NO_AUTENTICADO", "Ingresa para continuar.", 401);
      if (!origenValido(request, env.SITE_URL))
        return jsonError("ORIGEN_NO_PERMITIDO", "Origen no permitido.", 403);

      const todos = extraerParams(opts.path, new URL(request.url).pathname);
      if (!todos?.negocio) return jsonError("NO_ENCONTRADO", "No encontrado.", 404);
      const { negocio: slug, ...params } = todos;

      const db = dbD1(await getDbFromRuntime(runtime));
      const membresia = await obtenerMembresia(db, user.id, slug);
      if (!membresia) return jsonError("NO_ENCONTRADO", "Negocio no encontrado.", 404);
      if (opts.escribe && !puedeEditar(membresia.roles)) {
        return jsonError("SIN_PERMISO", "Tu rol en este negocio solo permite ver.", 403);
      }
      try {
        return await fn({
          request,
          db,
          user,
          negocio: membresia.negocio,
          roles: membresia.roles,
          params,
        });
      } catch (error) {
        console.error("api_negocio_error", { name: opts.name, error: String(error) });
        return jsonError("ERROR_INTERNO", "Algo salió mal. Inténtalo otra vez.", 500);
      }
    },
    {
      name: `cotizaciondigital:${opts.name}`,
      path: opts.path,
      method: opts.method,
      immutable: false,
    },
  );
}
