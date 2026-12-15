// Cliente único de la API: desenvuelve `{ data }` y convierte `{ error }` en `ApiError`. Ninguna
// pantalla llama a `fetch` a mano.
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    /** Errores por campo, p. ej. `{ rut: ["…"] }`. */
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await fetch(ruta, { credentials: "same-origin", ...init });
  const cuerpo = (await res.json().catch(() => null)) as
    | { data: T }
    | { error: { code: string; message: string; details?: Record<string, string[]> } }
    | null;
  if (!res.ok || !cuerpo || "error" in cuerpo) {
    const e = cuerpo && "error" in cuerpo ? cuerpo.error : null;
    throw new ApiError(
      e?.code ?? "ERROR_DE_RED",
      e?.message ?? "Algo salió mal. Inténtalo otra vez.",
      res.status,
      e?.details,
    );
  }
  return cuerpo.data;
}
