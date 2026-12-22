import { enhance, type UniversalHandler } from "@universal-middleware/core";
import { getDbFromRuntime } from "../../database/d1/helpers";
import { dbD1 } from "../../database/drizzle/db";
import { aceptarSchema, rechazarSchema } from "../../shared/schemas/respuesta";
import { origenValido } from "../csrf";
import { env } from "../env";
import { avisarRespuesta } from "../cotizaciones/notificar";
import { ErrorPublico, obtenerVistaPublica, responder, tokenValido } from "../cotizaciones/publica";
import { superaLimite } from "../limite";
import { obtenerPdf } from "../pdf/pdf";
import { leerJson } from "./negocio-handler";
import { jsonData, jsonError } from "./response";

// API de la vista pública `/c/:token`. No hay sesión: la credencial es el token del enlace. Aquí NO se
// registra ni se devuelve el token en ningún log ni mensaje de error.

const RUTA = "/api/c/:token";

function extraerToken(request: Request): string | null {
  const m = /^\/api\/c\/([^/]+)\/(?:aceptar|rechazar)\/?$/.exec(new URL(request.url).pathname);
  return m && tokenValido(m[1]) ? m[1] : null;
}

function crear(accion: "aceptar" | "rechazar"): UniversalHandler {
  return enhance(
    async (request, _context, runtime) => {
      if (!origenValido(request, env.SITE_URL))
        return jsonError("ORIGEN_NO_PERMITIDO", "Origen no permitido.", 403);
      const token = extraerToken(request);
      if (!token) return jsonError("NO_ENCONTRADO", "No encontramos esta cotización.", 404);

      const db = dbD1(await getDbFromRuntime(runtime));
      const ip = request.headers.get("cf-connecting-ip");
      // 10 respuestas por minuto por IP: de sobra para una persona, poco para un script.
      if (await superaLimite(db, `resp:${ip ?? "desconocida"}`, 10, 60))
        return jsonError("DEMASIADAS_PETICIONES", "Espera un momento e inténtalo otra vez.", 429);

      const cuerpo = await leerJson(request);
      if (cuerpo === undefined)
        return jsonError("SOLICITUD_INVALIDA", "No pudimos leer los datos enviados.", 400);
      const parsed =
        accion === "aceptar" ? aceptarSchema.safeParse(cuerpo) : rechazarSchema.safeParse(cuerpo);
      if (!parsed.success)
        return jsonError(
          "DATOS_INVALIDOS",
          "Revisa los datos del formulario.",
          422,
          parsed.error.flatten().fieldErrors,
        );

      try {
        const aviso = await responder(
          db,
          token,
          { tipo: accion, ...parsed.data } as Parameters<typeof responder>[2],
          { ip, userAgent: request.headers.get("user-agent") },
        );
        // El aviso al negocio no puede deshacer la respuesta del cliente: si falla, solo se registra.
        await avisarRespuesta(env, env.SITE_URL, aviso);
        return jsonData({ estado: aviso.respuesta });
      } catch (e) {
        if (e instanceof ErrorPublico) {
          return e.codigo === "NO_ENCONTRADA"
            ? jsonError("NO_ENCONTRADO", "No encontramos esta cotización.", 404)
            : jsonError(
                "NO_RESPONDIBLE",
                "Esta cotización ya no admite respuesta: venció, tiene una versión nueva o ya fue respondida.",
                409,
              );
        }
        console.error("api_publica_error", { accion, error: String(e) });
        return jsonError("ERROR_INTERNO", "Algo salió mal. Inténtalo otra vez.", 500);
      }
    },
    {
      name: `cotizaciondigital:publica-${accion}`,
      path: `${RUTA}/${accion}`,
      method: "POST",
      immutable: false,
    },
  );
}

/** GET /api/c/:token/pdf: descarga el PDF (se genera la primera vez y queda guardado). */
const descargarPdf: UniversalHandler = enhance(
  async (request, _context, runtime) => {
    const m = /^\/api\/c\/([^/]+)\/pdf\/?$/.exec(new URL(request.url).pathname);
    const token = m?.[1];
    if (!tokenValido(token))
      return jsonError("NO_ENCONTRADO", "No encontramos esta cotización.", 404);
    const db = dbD1(await getDbFromRuntime(runtime));
    // Generar un PDF cuesta tiempo de navegador: límite más bajo que el de responder.
    if (
      await superaLimite(
        db,
        `pdf:${request.headers.get("cf-connecting-ip") ?? "desconocida"}`,
        6,
        60,
      )
    )
      return jsonError("DEMASIADAS_PETICIONES", "Espera un momento e inténtalo otra vez.", 429);
    const vista = await obtenerVistaPublica(db, token);
    if (!vista) return jsonError("NO_ENCONTRADO", "No encontramos esta cotización.", 404);
    const pdf = await obtenerPdf(env, {
      negocioId: vista.negocioId,
      id: vista.id,
      codigo: vista.codigo,
      token,
    });
    if (!pdf)
      return jsonError(
        "PDF_NO_DISPONIBLE",
        "No pudimos generar el PDF en este momento. Inténtalo otra vez en unos minutos.",
        503,
      );
    return new Response(pdf.bytes, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${pdf.nombre}"`,
        "cache-control": "private, no-store",
      },
    });
  },
  {
    name: "cotizaciondigital:publica-pdf",
    path: `${RUTA}/pdf`,
    method: "GET",
    immutable: false,
  },
);

export const publicaHandlers = [crear("aceptar"), crear("rechazar"), descargarPdf];
