import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { contacto } from "../../database/drizzle/schema/catalogo";
import { cotizacion, eventoCotizacion } from "../../database/drizzle/schema/cotizaciones";
import { puedeEditar } from "../../shared/estados";
import { validaHasta } from "../../shared/fechas";
import { calcularCotizacion } from "../../shared/totales";
import { tokenAleatorio } from "../auth/pkce";
import { ErrorCotizacion, obtenerCotizacion } from "./service";

export type DatosEnvio = {
  id: string;
  codigo: string;
  token: string;
  validaHasta: Date;
  total: number;
  lineas: number;
  esVersionNueva: boolean;
  contacto: { nombre: string; nombreAtencion: string | null; correo: string; copias: string[] };
};

/**
 * Envía un borrador: valida, congela los montos, fija `valida_hasta` y genera el token público.
 * Es una transición única: el UPDATE solo aplica si la fila sigue siendo un borrador vigente, así que
 * dos envíos a la vez no pueden generar dos tokens. El correo lo manda quien llama, ya con la
 * cotización enviada: si el correo falla, la cotización sigue enviada y el enlace sirve igual.
 */
export async function enviarCotizacion(
  db: Db,
  negocioId: string,
  id: string,
  ahora = new Date(),
): Promise<DatosEnvio> {
  const c = await obtenerCotizacion(db, negocioId, id, ahora);
  if (!c) throw new ErrorCotizacion("NO_ENCONTRADA");
  if (
    !puedeEditar({
      estado: c.estado,
      validaHasta: c.validaHasta,
      reemplazada: !!c.reemplazadaPorId,
    })
  )
    throw new ErrorCotizacion("NO_EDITABLE");
  if (c.lineas.length === 0) throw new ErrorCotizacion("SIN_LINEAS");

  const [dest] = c.contactoId
    ? await db
        .select({
          nombre: contacto.nombre,
          nombreAtencion: contacto.nombreAtencion,
          correo: contacto.correo,
          correosCopia: contacto.correosCopia,
        })
        .from(contacto)
        .where(and(eq(contacto.negocioId, negocioId), eq(contacto.id, c.contactoId)))
        .limit(1)
    : [];
  if (!dest?.correo) throw new ErrorCotizacion("CONTACTO_SIN_CORREO");

  // Los montos se recalculan desde las líneas guardadas: lo que se congela nunca viene del cliente.
  const totales = calcularCotizacion(c.lineas, c.descuentoPct, c.impuestoModo);
  const token = tokenAleatorio(24); // 192 bits
  const hasta = validaHasta(ahora, c.validezDias);

  const aplicadas = await db
    .update(cotizacion)
    .set({
      estado: "enviada",
      enviadaEn: ahora,
      validaHasta: hasta,
      tokenPublico: token,
      neto: totales.neto,
      descuento: totales.descuento,
      iva: totales.iva,
      total: totales.total,
      actualizadoEn: ahora,
    })
    .where(
      and(
        eq(cotizacion.negocioId, negocioId),
        eq(cotizacion.id, id),
        eq(cotizacion.estado, "borrador"),
        isNull(cotizacion.reemplazadaPorId),
      ),
    )
    .returning({ id: cotizacion.id });
  if (aplicadas.length === 0) throw new ErrorCotizacion("NO_EDITABLE");

  await db.insert(eventoCotizacion).values({
    id: crypto.randomUUID(),
    cotizacionId: id,
    tipo: c.version > 1 ? "reenviada" : "enviada",
    datos: JSON.stringify({ para: dest.correo }),
    en: ahora,
  });

  return {
    id,
    codigo: c.codigo,
    token,
    validaHasta: hasta,
    total: totales.total,
    lineas: c.lineas.length,
    esVersionNueva: c.version > 1,
    contacto: {
      nombre: dest.nombre,
      nombreAtencion: dest.nombreAtencion,
      correo: dest.correo,
      copias: JSON.parse(dest.correosCopia) as string[],
    },
  };
}
