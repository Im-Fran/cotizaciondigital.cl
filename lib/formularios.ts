import type { ZodError } from "zod";
import { ApiError } from "./api-client";

export type Errores = Record<string, string>;

/** Primer mensaje por campo de un error de Zod: `{ rut: "El RUT no es válido…" }`. */
export function erroresDeZod(error: ZodError): Errores {
  const out: Errores = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "general");
    out[campo] ??= issue.message;
  }
  return out;
}

/** Errores por campo que devolvió la API (`details`), o un mensaje general si no vienen. */
export function erroresDeApi(e: unknown): Errores {
  if (!(e instanceof ApiError)) return { general: "Algo salió mal. Inténtalo otra vez." };
  const out: Errores = {};
  for (const [campo, mensajes] of Object.entries(e.details ?? {}))
    if (mensajes[0]) out[campo] = mensajes[0];
  return Object.keys(out).length ? out : { general: e.message };
}
