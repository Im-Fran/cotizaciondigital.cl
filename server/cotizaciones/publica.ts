import { and, desc, eq, inArray, isNull, gte } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { contacto } from "../../database/drizzle/schema/catalogo";
import {
  cotizacion,
  cotizacionLinea,
  eventoCotizacion,
} from "../../database/drizzle/schema/cotizaciones";
import { negocio } from "../../database/drizzle/schema/negocios";
import { usuario } from "../../database/drizzle/schema/usuarios";
import { estadoEfectivo, puedeResponder, type EstadoCotizacion } from "../../shared/estados";
import type { AceptarInput, MotivoRechazo, RechazarInput } from "../../shared/schemas/respuesta";
import { obtenerEmisor } from "./service";

// Todo lo que toca el cliente por el enlace `/c/:token`. Aquí NO hay sesión ni negocio autorizado: el
// token (192 bits, imposible de adivinar) es la única credencial, así que cada consulta parte de él y
// nada devuelve datos de otras cotizaciones. El token no se escribe en logs ni en eventos.

const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
export const tokenValido = (t: string | undefined): t is string => !!t && TOKEN.test(t);

export class ErrorPublico extends Error {
  constructor(readonly codigo: "NO_ENCONTRADA" | "NO_RESPONDIBLE") {
    super(codigo);
  }
}

export type VistaPublica = {
  id: string;
  negocioId: string;
  codigo: string;
  estadoVisible: EstadoCotizacion;
  /** Hay una versión más nueva: esta no admite respuesta. */
  desactualizada: boolean;
  /** Token de la versión vigente, si ya se envió (para el botón "Ver la versión vigente"). */
  tokenVigente: string | null;
  puedeResponder: boolean;
  emisor: Awaited<ReturnType<typeof obtenerEmisor>>;
  contacto: { nombre: string; nombreAtencion: string | null } | null;
  enviadaEn: Date | null;
  respondidaEn: Date | null;
  validaHasta: Date | null;
  validezDias: number;
  descuentoPct: number;
  impuestoModo: "iva_sobre_neto" | "iva_incluido" | "exento";
  totales: { neto: number; descuento: number; base: number; iva: number; total: number };
  condiciones: string | null;
  lineas: { nombre: string; unidad: string; cantidad: number; precioNeto: number }[];
  respuesta: { nombre: string | null; motivo: MotivoRechazo | null } | null;
};

async function porToken(db: Db, token: string) {
  const [f] = await db
    .select({
      c: cotizacion,
      contacto: { nombre: contacto.nombre, atencion: contacto.nombreAtencion },
    })
    .from(cotizacion)
    .leftJoin(contacto, eq(contacto.id, cotizacion.contactoId))
    .where(eq(cotizacion.tokenPublico, token))
    .limit(1);
  return f ?? null;
}

/** Sigue la cadena de versiones hasta la vigente y devuelve su token (null si aún es borrador). */
async function tokenDeLaVigente(db: Db, reemplazadaPorId: string): Promise<string | null> {
  let id: string | null = reemplazadaPorId;
  for (let salto = 0; salto < 25 && id; salto++) {
    const [n] = await db
      .select({ token: cotizacion.tokenPublico, siguiente: cotizacion.reemplazadaPorId })
      .from(cotizacion)
      .where(eq(cotizacion.id, id))
      .limit(1);
    if (!n) return null;
    if (!n.siguiente) return n.token;
    id = n.siguiente;
  }
  return null;
}

export async function obtenerVistaPublica(
  db: Db,
  token: string,
  ahora = new Date(),
): Promise<VistaPublica | null> {
  const f = await porToken(db, token);
  // Una anulada revoca el enlace: se ve igual que uno inexistente.
  if (!f || f.c.estado === "borrador" || f.c.estado === "anulada") return null;
  const c = f.c;
  const lineas = await db
    .select({
      nombre: cotizacionLinea.nombre,
      unidad: cotizacionLinea.unidad,
      cantidad: cotizacionLinea.cantidad,
      precioNeto: cotizacionLinea.precioNeto,
    })
    .from(cotizacionLinea)
    .where(eq(cotizacionLinea.cotizacionId, c.id))
    .orderBy(cotizacionLinea.orden);
  const datos = { estado: c.estado, validaHasta: c.validaHasta, reemplazada: !!c.reemplazadaPorId };
  return {
    id: c.id,
    negocioId: c.negocioId,
    codigo: c.codigo,
    estadoVisible: estadoEfectivo(c, ahora),
    desactualizada: datos.reemplazada,
    tokenVigente: c.reemplazadaPorId ? await tokenDeLaVigente(db, c.reemplazadaPorId) : null,
    puedeResponder: puedeResponder(datos, ahora),
    emisor: await obtenerEmisor(db, c.negocioId),
    contacto: f.contacto?.nombre
      ? { nombre: f.contacto.nombre, nombreAtencion: f.contacto.atencion }
      : null,
    enviadaEn: c.enviadaEn,
    respondidaEn: c.respondidaEn,
    validaHasta: c.validaHasta,
    validezDias: c.validezDias,
    descuentoPct: c.descuentoPct,
    impuestoModo: c.impuestoModo,
    totales: {
      neto: c.neto,
      descuento: c.descuento,
      base: c.neto - c.descuento,
      iva: c.iva,
      total: c.total,
    },
    condiciones: c.condiciones,
    lineas,
    respuesta: c.respondidaEn ? { nombre: c.respuestaNombre, motivo: c.rechazoMotivo } : null,
  };
}

/**
 * Registra que el cliente abrió el enlace: la primera vez y, luego, como mucho una vez por hora, para
 * que un refresco o un antivirus de correo no llenen el historial.
 */
export async function registrarApertura(db: Db, id: string, ahora = new Date()): Promise<void> {
  const [ultimo] = await db
    .select({ en: eventoCotizacion.en })
    .from(eventoCotizacion)
    .where(and(eq(eventoCotizacion.cotizacionId, id), eq(eventoCotizacion.tipo, "abierta")))
    .orderBy(desc(eventoCotizacion.en))
    .limit(1);
  if (ultimo && ahora.getTime() - ultimo.en.getTime() < 3_600_000) return;
  await db.insert(eventoCotizacion).values({
    id: crypto.randomUUID(),
    cotizacionId: id,
    tipo: "abierta",
    en: ahora,
  });
}

export type Respuesta =
  | ({ tipo: "aceptar" } & AceptarInput)
  | ({ tipo: "rechazar" } & RechazarInput);

export type Aviso = {
  cotizacionId: string;
  codigo: string;
  total: number;
  respuesta: "aceptada" | "rechazada";
  nombre: string | null;
  ordenCompra: string | null;
  motivo: MotivoRechazo | null;
  comentario: string | null;
  negocio: { id: string; slug: string; nombre: string; correoRespuesta: string | null };
  /** Correo de quien creó la cotización: recibe el aviso junto con el correo de respuesta. */
  creadorCorreo: string | null;
};

/**
 * Aceptar o rechazar (o cambiar un rechazo mientras siga vigente). El servidor decide con
 * `puedeResponder`, no la pantalla: una vencida, anulada, desactualizada o ya aceptada se rechaza. El
 * UPDATE repite las condiciones para que dos respuestas simultáneas no se pisen.
 */
export async function responder(
  db: Db,
  token: string,
  r: Respuesta,
  huella: { ip: string | null; userAgent: string | null },
  ahora = new Date(),
): Promise<Aviso> {
  const f = await porToken(db, token);
  if (!f || f.c.estado === "borrador" || f.c.estado === "anulada")
    throw new ErrorPublico("NO_ENCONTRADA");
  const c = f.c;
  if (
    !puedeResponder(
      { estado: c.estado, validaHasta: c.validaHasta, reemplazada: !!c.reemplazadaPorId },
      ahora,
    )
  )
    throw new ErrorPublico("NO_RESPONDIBLE");

  const aceptar = r.tipo === "aceptar";
  const aplicadas = await db
    .update(cotizacion)
    .set({
      estado: aceptar ? "aceptada" : "rechazada",
      respondidaEn: ahora,
      respuestaNombre: aceptar ? r.nombre : null,
      respuestaOc: aceptar ? r.ordenCompra : null,
      rechazoMotivo: aceptar ? null : r.motivo,
      rechazoComentario: aceptar ? null : r.comentario,
      respuestaIp: huella.ip,
      respuestaUa: huella.userAgent?.slice(0, 300) ?? null,
      actualizadoEn: ahora,
    })
    .where(
      and(
        eq(cotizacion.id, c.id),
        eq(cotizacion.tokenPublico, token),
        inArray(cotizacion.estado, ["enviada", "rechazada"]),
        isNull(cotizacion.reemplazadaPorId),
        gte(cotizacion.validaHasta, ahora),
      ),
    )
    .returning({ id: cotizacion.id });
  if (aplicadas.length === 0) throw new ErrorPublico("NO_RESPONDIBLE");

  await db.insert(eventoCotizacion).values({
    id: crypto.randomUUID(),
    cotizacionId: c.id,
    tipo: aceptar ? "aceptada" : "rechazada",
    datos: JSON.stringify(
      aceptar
        ? { nombre: r.nombre, ordenCompra: r.ordenCompra, cambio: c.estado === "rechazada" }
        : { motivo: r.motivo, cambio: c.estado === "rechazada" },
    ),
    en: ahora,
  });

  const [n] = await db
    .select({
      id: negocio.id,
      slug: negocio.slug,
      nombre: negocio.nombre,
      correoRespuesta: negocio.correoRespuesta,
    })
    .from(negocio)
    .where(eq(negocio.id, c.negocioId))
    .limit(1);
  const [creador] = await db
    .select({ correo: usuario.correo })
    .from(usuario)
    .where(eq(usuario.id, c.creadaPor))
    .limit(1);
  return {
    cotizacionId: c.id,
    codigo: c.codigo,
    total: c.total,
    respuesta: aceptar ? "aceptada" : "rechazada",
    nombre: aceptar ? r.nombre : null,
    ordenCompra: aceptar ? r.ordenCompra : null,
    motivo: aceptar ? null : r.motivo,
    comentario: aceptar ? null : r.comentario,
    negocio: n!,
    creadorCorreo: creador?.correo ?? null,
  };
}
