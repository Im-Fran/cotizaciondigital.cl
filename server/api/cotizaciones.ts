import { z } from "zod";
import type { Db } from "../../database/drizzle/db";
import {
  ESTADOS,
  puedeAnular,
  puedeEditar,
  puedeNuevaVersion,
  type DatosEstado,
} from "../../shared/estados";
import { guardarCotizacionSchema } from "../../shared/schemas/cotizacion";
import {
  ErrorCotizacion,
  anularCotizacion,
  crearBorrador,
  crearNuevaVersion,
  guardarBorrador,
  listarCotizaciones,
  obtenerCotizacion,
  obtenerEmisor,
  type CodigoErrorCotizacion,
  type CotizacionDetalle,
} from "../cotizaciones/service";
import { env } from "../env";
import { obtenerPdf } from "../pdf/pdf";
import { enviarCotizacion } from "../cotizaciones/envio";
import { enviarCorreoCotizacion } from "../cotizaciones/notificar";
import { leerJson, negocioHandler } from "./negocio-handler";
import { jsonData, jsonError } from "./response";

const BASE = "/api/n/:negocio/cotizaciones";

const ERRORES: Record<CodigoErrorCotizacion, [number, string, string?]> = {
  NO_ENCONTRADA: [404, "Cotización no encontrada."],
  NO_EDITABLE: [
    409,
    "Esta cotización ya no se puede editar. Crea una nueva versión para cambiarla.",
  ],
  NO_VERSIONABLE: [409, "Esta cotización no admite una versión nueva."],
  NO_ANULABLE: [409, "Esta cotización ya está anulada."],
  CONTACTO_SIN_CORREO: [
    422,
    "Elige un contacto con correo para poder enviarle la cotización.",
    "contactoId",
  ],
  SIN_LINEAS: [422, "Agrega al menos un producto o servicio antes de enviar.", "lineas"],
  CONTACTO_INVALIDO: [422, "Elige un contacto de este negocio.", "contactoId"],
  PRODUCTO_INVALIDO: [
    422,
    "Una de las líneas usa un producto que no existe en este negocio.",
    "lineas",
  ],
};

/** Convierte un `ErrorCotizacion` en la respuesta HTTP que corresponde; relanza cualquier otro error. */
function error(e: unknown): Response {
  if (!(e instanceof ErrorCotizacion)) throw e;
  const [status, mensaje, campo] = ERRORES[e.codigo];
  return jsonError(e.codigo, mensaje, status, campo ? { [campo]: [mensaje] } : undefined);
}

const datosEstado = (c: CotizacionDetalle): DatosEstado => ({
  estado: c.estado,
  validaHasta: c.validaHasta,
  reemplazada: c.reemplazadaPorId !== null,
});

/** La cotización más lo que la pantalla necesita: qué acciones están permitidas y los datos del emisor. */
async function detalleConAcciones(db: Db, negocioId: string, c: CotizacionDetalle) {
  const e = datosEstado(c);
  return {
    cotizacion: c,
    acciones: {
      editar: puedeEditar(e),
      nuevaVersion: puedeNuevaVersion(e),
      anular: puedeAnular(e),
    },
    emisor: await obtenerEmisor(db, negocioId),
  };
}

const listar = negocioHandler(
  { name: "cotizaciones-listar", path: BASE, method: "GET" },
  async ({ request, db, negocio }) => {
    const url = new URL(request.url);
    const estado = z.enum(ESTADOS).safeParse(url.searchParams.get("estado"));
    const pagina = Number(url.searchParams.get("pagina") ?? 1);
    return jsonData(
      await listarCotizaciones(db, negocio.id, {
        estado: estado.success ? estado.data : null,
        q: url.searchParams.get("q"),
        pagina: Number.isFinite(pagina) ? pagina : 1,
      }),
    );
  },
);

const crear = negocioHandler(
  { name: "cotizaciones-crear", path: BASE, method: "POST", escribe: true },
  async ({ request, db, negocio, user }) => {
    const parsed = z
      .object({ contactoId: z.string().nullish(), productoId: z.string().nullish() })
      .safeParse((await leerJson(request)) ?? {});
    if (!parsed.success)
      return jsonError("SOLICITUD_INVALIDA", "No pudimos leer los datos enviados.", 400);
    try {
      return jsonData({ id: await crearBorrador(db, negocio.id, user.id, parsed.data) }, 201);
    } catch (e) {
      return error(e);
    }
  },
);

const obtener = negocioHandler(
  { name: "cotizaciones-obtener", path: `${BASE}/:id`, method: "GET" },
  async ({ db, negocio, params }) => {
    const c = await obtenerCotizacion(db, negocio.id, params.id!);
    return c
      ? jsonData(await detalleConAcciones(db, negocio.id, c))
      : error(new ErrorCotizacion("NO_ENCONTRADA"));
  },
);

const editar = negocioHandler(
  { name: "cotizaciones-guardar", path: `${BASE}/:id`, method: "PATCH", escribe: true },
  async ({ request, db, negocio, params }) => {
    const cuerpo = await leerJson(request);
    if (cuerpo === undefined)
      return jsonError("SOLICITUD_INVALIDA", "No pudimos leer los datos enviados.", 400);
    const parsed = guardarCotizacionSchema.safeParse(cuerpo);
    if (!parsed.success)
      return jsonError(
        "DATOS_INVALIDOS",
        "Revisa los datos de la cotización.",
        422,
        parsed.error.flatten().fieldErrors,
      );
    try {
      return jsonData(
        await detalleConAcciones(
          db,
          negocio.id,
          await guardarBorrador(db, negocio.id, params.id!, parsed.data),
        ),
      );
    } catch (e) {
      return error(e);
    }
  },
);

const nuevaVersion = negocioHandler(
  {
    name: "cotizaciones-nueva-version",
    path: `${BASE}/:id/nueva-version`,
    method: "POST",
    escribe: true,
  },
  async ({ db, negocio, params, user }) => {
    try {
      return jsonData({ id: await crearNuevaVersion(db, negocio.id, params.id!, user.id) }, 201);
    } catch (e) {
      return error(e);
    }
  },
);

const enviar = negocioHandler(
  { name: "cotizaciones-enviar", path: `${BASE}/:id/enviar`, method: "POST", escribe: true },
  async ({ db, negocio, params }) => {
    try {
      const envio = await enviarCotizacion(db, negocio.id, params.id!);
      const emisorNegocio = await obtenerEmisor(db, negocio.id);
      // Si el correo falla la cotización sigue enviada: la persona copia el enlace y lo manda ella.
      // El PDF también es opcional: sin navegador (local) o si falla, el correo lleva solo el enlace.
      const pdf = await obtenerPdf(env, {
        negocioId: negocio.id,
        id: envio.id,
        codigo: envio.codigo,
        token: envio.token,
      });
      const correo = await enviarCorreoCotizacion(env, env.SITE_URL, envio, emisorNegocio, pdf);
      return jsonData({
        id: envio.id,
        enlace: `${env.SITE_URL}/c/${envio.token}`,
        correo: correo.ok
          ? { enviado: true, a: envio.contacto.correo, conPdf: pdf !== null }
          : { enviado: false },
      });
    } catch (e) {
      return error(e);
    }
  },
);

const anular = negocioHandler(
  { name: "cotizaciones-anular", path: `${BASE}/:id/anular`, method: "POST", escribe: true },
  async ({ db, negocio, params }) => {
    try {
      await anularCotizacion(db, negocio.id, params.id!);
      return jsonData({ id: params.id });
    } catch (e) {
      return error(e);
    }
  },
);

export const cotizacionesHandlers = [listar, crear, obtener, editar, enviar, nuevaVersion, anular];
