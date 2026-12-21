import { and, eq, gte, isNull, sql } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { contacto } from "../../database/drizzle/schema/catalogo";
import { cotizacion, eventoCotizacion } from "../../database/drizzle/schema/cotizaciones";
import { negocio } from "../../database/drizzle/schema/negocios";
import { avisoDeHoy, leerAvisos } from "../../shared/recordatorios";
import { enviarCorreo, type EntornoCorreo, type ResultadoCorreo } from "../correo/enviar";
import { correoCotizacion, correoRecordatorio, correoRespuesta } from "../correo/plantillas";
import { leerPdfGuardado, MAX_ADJUNTO, MAX_ADJUNTO_RECORDATORIO, type Pdf } from "../pdf/pdf";
import type { DatosEnvio } from "./envio";
import type { Aviso } from "./publica";

const enlacePublico = (siteUrl: string, token: string) => `${siteUrl}/c/${token}`;

/** Correo con el enlace a la cotización recién enviada. Copia a `correos_copia`, reply-to del negocio. */
export function enviarCorreoCotizacion(
  entorno: EntornoCorreo,
  siteUrl: string,
  e: DatosEnvio,
  n: { nombre: string; correoRespuesta: string | null },
  pdf: Pdf | null = null,
): Promise<ResultadoCorreo> {
  const p = correoCotizacion({
    negocio: n.nombre,
    codigo: e.codigo,
    contacto: e.contacto.nombreAtencion ?? e.contacto.nombre,
    total: e.total,
    validaHasta: e.validaHasta,
    lineas: e.lineas,
    url: enlacePublico(siteUrl, e.token),
    version: e.esVersionNueva,
    correoRespuesta: n.correoRespuesta,
  });
  return enviarCorreo(entorno, {
    area: "cotizaciones",
    deNombre: `${n.nombre} vía CotizacionDigital`,
    para: [e.contacto.correo],
    cc: e.contacto.copias,
    responderA: n.correoRespuesta,
    asunto: `${n.nombre} te envió la cotización ${e.codigo}`,
    html: p.html,
    texto: p.texto,
    // El PDF va adjunto (decidido por Fran) salvo que pese demasiado: entonces solo el enlace.
    adjuntos:
      pdf && pdf.bytes.byteLength <= MAX_ADJUNTO
        ? [{ nombre: pdf.nombre, tipo: "application/pdf", contenido: pdf.bytes }]
        : [],
  });
}

/** Aviso al negocio cuando el cliente acepta o rechaza: al creador y al correo de respuesta. */
export function avisarRespuesta(
  entorno: EntornoCorreo,
  siteUrl: string,
  a: Aviso,
): Promise<ResultadoCorreo> {
  const p = correoRespuesta({
    codigo: a.codigo,
    respuesta: a.respuesta,
    nombre: a.nombre,
    ordenCompra: a.ordenCompra,
    motivo: a.motivo,
    comentario: a.comentario,
    total: a.total,
    url: `${siteUrl}/n/${a.negocio.slug}/cotizaciones/${a.cotizacionId}`,
  });
  return enviarCorreo(entorno, {
    area: "notificaciones",
    deNombre: "CotizacionDigital",
    para: [a.creadorCorreo, a.negocio.correoRespuesta].filter((c): c is string => !!c),
    asunto: `${a.respuesta === "aceptada" ? "Aceptaron" : "Rechazaron"} la cotización ${a.codigo}`,
    html: p.html,
    texto: p.texto,
  });
}

/**
 * Recordatorios del día (los dispara el cron diario). Una cotización recibe el aviso de N días solo si
 * sigue `enviada`, vigente y sin versión nueva, el negocio tiene ese aviso activo, su fecha cae después
 * del día del envío y no se mandó antes (queda un evento `recordatorio` con `dias`).
 */
export async function enviarRecordatorios(
  db: Db,
  entorno: EntornoCorreo,
  siteUrl: string,
  ahora = new Date(),
  pdfs?: R2Bucket,
): Promise<{ revisadas: number; enviados: number }> {
  const filas = await db
    .select({
      id: cotizacion.id,
      negocioId: cotizacion.negocioId,
      codigo: cotizacion.codigo,
      total: cotizacion.total,
      token: cotizacion.tokenPublico,
      enviadaEn: cotizacion.enviadaEn,
      validaHasta: cotizacion.validaHasta,
      negocio: negocio.nombre,
      correoRespuesta: negocio.correoRespuesta,
      recordatorios: negocio.recordatoriosDias,
      cNombre: contacto.nombre,
      cAtencion: contacto.nombreAtencion,
      cCorreo: contacto.correo,
      cCopias: contacto.correosCopia,
    })
    .from(cotizacion)
    .innerJoin(negocio, eq(negocio.id, cotizacion.negocioId))
    .innerJoin(contacto, eq(contacto.id, cotizacion.contactoId))
    .where(
      and(
        eq(cotizacion.estado, "enviada"),
        isNull(cotizacion.reemplazadaPorId),
        gte(cotizacion.validaHasta, ahora),
      ),
    )
    .limit(5000);

  let enviados = 0;
  for (const f of filas) {
    if (!f.token || !f.cCorreo || !f.enviadaEn || !f.validaHasta) continue;
    const dias = avisoDeHoy(
      { enviadaEn: f.enviadaEn, validaHasta: f.validaHasta, activos: leerAvisos(f.recordatorios) },
      ahora,
    );
    if (dias === null) continue;
    const [previo] = await db
      .select({ id: eventoCotizacion.id })
      .from(eventoCotizacion)
      .where(
        and(
          eq(eventoCotizacion.cotizacionId, f.id),
          eq(eventoCotizacion.tipo, "recordatorio"),
          sql`json_extract(${eventoCotizacion.datos}, '$.dias') = ${dias}`,
        ),
      )
      .limit(1);
    if (previo) continue;

    // El evento va ANTES del correo: si el envío falla no se reintenta a mano mañana (el aviso de hoy
    // ya no existirá) y, sobre todo, si el cron corre dos veces nunca sale el mismo aviso dos veces.
    await db.insert(eventoCotizacion).values({
      id: crypto.randomUUID(),
      cotizacionId: f.id,
      tipo: "recordatorio",
      datos: JSON.stringify({ dias }),
      en: ahora,
    });
    const p = correoRecordatorio({
      negocio: f.negocio,
      codigo: f.codigo,
      contacto: f.cAtencion ?? f.cNombre,
      total: f.total,
      validaHasta: f.validaHasta,
      dias,
      url: enlacePublico(siteUrl, f.token),
    });
    // Solo se adjunta el PDF si ya está guardado y es liviano; el cron nunca genera uno.
    const pdf = await leerPdfGuardado(pdfs, f, MAX_ADJUNTO_RECORDATORIO);
    const r = await enviarCorreo(entorno, {
      area: "cotizaciones",
      deNombre: `${f.negocio} vía CotizacionDigital`,
      para: [f.cCorreo],
      cc: JSON.parse(f.cCopias) as string[],
      responderA: f.correoRespuesta,
      asunto: `Recordatorio: la cotización ${f.codigo} vence ${dias === 1 ? "mañana" : `en ${dias} días`}`,
      html: p.html,
      texto: p.texto,
      adjuntos: pdf ? [{ nombre: pdf.nombre, tipo: "application/pdf", contenido: pdf.bytes }] : [],
    });
    if (r.ok) enviados++;
  }
  return { revisadas: filas.length, enviados };
}
