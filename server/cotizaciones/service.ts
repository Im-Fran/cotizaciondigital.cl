import { and, asc, count, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { contacto, producto } from "../../database/drizzle/schema/catalogo";
import {
  cotizacion,
  cotizacionLinea,
  eventoCotizacion,
} from "../../database/drizzle/schema/cotizaciones";
import { negocio } from "../../database/drizzle/schema/negocios";
import {
  type EstadoCotizacion,
  estadoEfectivo,
  puedeAnular,
  puedeEditar,
  puedeNuevaVersion,
  type DatosEstado,
} from "../../shared/estados";
import { generarCodigo } from "../../shared/folio";
import { calcularIndicadores, type Indicadores } from "../../shared/indicadores";
import { POR_PAGINA, type GuardarCotizacionInput } from "../../shared/schemas/cotizacion";
import { calcularCotizacion, precioSegunModo } from "../../shared/totales";

// Regla de aislamiento: toda función recibe el `negocioId` ya autorizado (lo entrega `negocioHandler`)
// y lo incluye en el WHERE. Un id de otro negocio se comporta como inexistente.

export type CodigoErrorCotizacion =
  | "NO_ENCONTRADA"
  | "NO_EDITABLE"
  | "NO_VERSIONABLE"
  | "NO_ANULABLE"
  | "CONTACTO_INVALIDO"
  | "PRODUCTO_INVALIDO"
  | "CONTACTO_SIN_CORREO"
  | "SIN_LINEAS";

export class ErrorCotizacion extends Error {
  constructor(readonly codigo: CodigoErrorCotizacion) {
    super(codigo);
  }
}

export type LineaDatos = {
  id: string;
  productoId: string | null;
  nombre: string;
  unidad: string;
  cantidad: number;
  precioNeto: number;
  orden: number;
};

export type CotizacionDetalle = {
  id: string;
  folio: number;
  version: number;
  codigo: string;
  /** Estado guardado. `estadoVisible` ya trae `vencida` derivada. */
  estado: EstadoCotizacion;
  estadoVisible: EstadoCotizacion;
  /** Id de la versión más nueva, si esta quedó desactualizada. */
  reemplazadaPorId: string | null;
  contactoId: string | null;
  contactoNombre: string | null;
  validezDias: number;
  validaHasta: Date | null;
  descuentoPct: number;
  impuestoModo: "iva_sobre_neto" | "iva_incluido" | "exento";
  neto: number;
  descuento: number;
  iva: number;
  total: number;
  condiciones: string | null;
  creadoEn: Date;
  actualizadoEn: Date;
  enviadaEn: Date | null;
  respondidaEn: Date | null;
  /** Enlace público `/c/:token`; solo lo ve quien administra el negocio. */
  tokenPublico: string | null;
  /** Lo que respondió el cliente (aceptó o rechazó), si ya respondió. */
  respuesta: {
    nombre: string | null;
    ordenCompra: string | null;
    motivo: "precio" | "plazos" | "otra_opcion" | "otro" | null;
    comentario: string | null;
  } | null;
  lineas: LineaDatos[];
};

export type Conteos = Record<EstadoCotizacion | "todas", number>;

export type CotizacionResumen = Pick<
  CotizacionDetalle,
  | "id"
  | "folio"
  | "version"
  | "codigo"
  | "estadoVisible"
  | "contactoNombre"
  | "total"
  | "validaHasta"
  | "creadoEn"
> & {
  /** Cantidad de líneas (ítems). */
  lineas: number;
};

const datosEstado = (f: {
  estado: EstadoCotizacion;
  validaHasta: Date | null;
  reemplazadaPorId: string | null;
}): DatosEstado => ({
  estado: f.estado,
  validaHasta: f.validaHasta,
  reemplazada: f.reemplazadaPorId !== null,
});

// ───────────────────────── Lectura ─────────────────────────

export async function obtenerCotizacion(
  db: Db,
  negocioId: string,
  id: string,
  ahora = new Date(),
): Promise<CotizacionDetalle | null> {
  const [f] = await db
    .select({ c: cotizacion, contactoNombre: contacto.nombre })
    .from(cotizacion)
    .leftJoin(contacto, eq(contacto.id, cotizacion.contactoId))
    .where(and(eq(cotizacion.negocioId, negocioId), eq(cotizacion.id, id)))
    .limit(1);
  if (!f) return null;
  const lineas = await db
    .select({
      id: cotizacionLinea.id,
      productoId: cotizacionLinea.productoId,
      nombre: cotizacionLinea.nombre,
      unidad: cotizacionLinea.unidad,
      cantidad: cotizacionLinea.cantidad,
      precioNeto: cotizacionLinea.precioNeto,
      orden: cotizacionLinea.orden,
    })
    .from(cotizacionLinea)
    .where(eq(cotizacionLinea.cotizacionId, id))
    .orderBy(asc(cotizacionLinea.orden));
  const c = f.c;
  return {
    id: c.id,
    folio: c.folio,
    version: c.version,
    codigo: c.codigo,
    estado: c.estado,
    estadoVisible: estadoEfectivo(c, ahora),
    reemplazadaPorId: c.reemplazadaPorId,
    contactoId: c.contactoId,
    contactoNombre: f.contactoNombre,
    validezDias: c.validezDias,
    validaHasta: c.validaHasta,
    descuentoPct: c.descuentoPct,
    impuestoModo: c.impuestoModo,
    neto: c.neto,
    descuento: c.descuento,
    iva: c.iva,
    total: c.total,
    condiciones: c.condiciones,
    creadoEn: c.creadoEn,
    actualizadoEn: c.actualizadoEn,
    enviadaEn: c.enviadaEn,
    respondidaEn: c.respondidaEn,
    tokenPublico: c.tokenPublico,
    respuesta: c.respondidaEn
      ? {
          nombre: c.respuestaNombre,
          ordenCompra: c.respuestaOc,
          motivo: c.rechazoMotivo,
          comentario: c.rechazoComentario,
        }
      : null,
    lineas,
  };
}

/** Datos del emisor (el negocio) para la hoja de la cotización, la vista interna y la pública. */
export async function obtenerEmisor(db: Db, negocioId: string) {
  const [n] = await db
    .select({
      id: negocio.id,
      nombre: negocio.nombre,
      rut: negocio.rut,
      razonSocial: negocio.razonSocial,
      giro: negocio.giro,
      direccion: negocio.direccion,
      telefono: negocio.telefono,
      correoRespuesta: negocio.correoRespuesta,
      logoTipo: negocio.logoTipo,
      logoVariante: negocio.logoVariante,
      impuestoModo: negocio.impuestoModo,
    })
    .from(negocio)
    .where(eq(negocio.id, negocioId))
    .limit(1);
  return n!;
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export type FiltrosListado = {
  estado?: EstadoCotizacion | null;
  q?: string | null;
  pagina?: number;
};

/** Condición SQL de cada estado visible. `vencida` y `enviada` se derivan de `valida_hasta`. */
function condicionEstado(estado: EstadoCotizacion, ahoraSeg: number) {
  const vencidaDerivada = and(
    eq(cotizacion.estado, "enviada"),
    lt(cotizacion.validaHasta, new Date(ahoraSeg * 1000)),
  );
  if (estado === "vencida") return or(eq(cotizacion.estado, "vencida"), vencidaDerivada);
  if (estado === "enviada")
    return and(
      eq(cotizacion.estado, "enviada"),
      or(isNull(cotizacion.validaHasta), sql`${cotizacion.validaHasta} >= ${ahoraSeg}`),
    );
  return eq(cotizacion.estado, estado);
}

export async function listarCotizaciones(
  db: Db,
  negocioId: string,
  filtros: FiltrosListado = {},
  ahora = new Date(),
): Promise<{
  conteos: Conteos;
  filas: CotizacionResumen[];
  total: number;
  pagina: number;
  porPagina: number;
  indicadores: Indicadores;
}> {
  const ahoraSeg = Math.floor(ahora.getTime() / 1000);
  const pagina = Math.max(1, Math.floor(filtros.pagina ?? 1));
  const condiciones = [eq(cotizacion.negocioId, negocioId), isNull(cotizacion.reemplazadaPorId)];
  if (filtros.estado) condiciones.push(condicionEstado(filtros.estado, ahoraSeg)!);
  const q = filtros.q?.trim();
  if (q) {
    const patron = `%${escapeLike(q)}%`;
    const folio = /^\d{1,9}$/.test(q) ? Number(q) : null;
    condiciones.push(
      or(
        sql`${cotizacion.codigo} LIKE ${patron} ESCAPE '\\'`,
        sql`${contacto.nombre} LIKE ${patron} ESCAPE '\\'`,
        folio !== null ? eq(cotizacion.folio, folio) : undefined,
      )!,
    );
  }
  const donde = and(...condiciones);

  const [filas, [{ total }], base] = await Promise.all([
    db
      .select({
        c: cotizacion,
        contactoNombre: contacto.nombre,
        lineas: sql<number>`(select count(*) from cotizacion_linea l where l.cotizacion_id = ${cotizacion.id})`,
      })
      .from(cotizacion)
      .leftJoin(contacto, eq(contacto.id, cotizacion.contactoId))
      .where(donde)
      .orderBy(desc(cotizacion.folio), desc(cotizacion.version))
      .limit(POR_PAGINA)
      .offset((pagina - 1) * POR_PAGINA),
    db
      .select({ total: count() })
      .from(cotizacion)
      .leftJoin(contacto, eq(contacto.id, cotizacion.contactoId))
      .where(donde),
    // Indicadores y conteos salen de TODAS las cotizaciones del negocio, no solo de la página.
    db
      .select({
        estado: cotizacion.estado,
        total: cotizacion.total,
        validaHasta: cotizacion.validaHasta,
        respondidaEn: cotizacion.respondidaEn,
        reemplazadaPorId: cotizacion.reemplazadaPorId,
      })
      .from(cotizacion)
      .where(eq(cotizacion.negocioId, negocioId))
      .limit(5000),
  ]);

  // Conteos por estado visible para los chips del listado (solo versiones vigentes).
  const conteos: Conteos = {
    todas: 0,
    borrador: 0,
    enviada: 0,
    aceptada: 0,
    rechazada: 0,
    vencida: 0,
    anulada: 0,
  };
  for (const b of base) {
    if (b.reemplazadaPorId !== null) continue;
    conteos.todas++;
    conteos[estadoEfectivo(b, ahora)]++;
  }

  return {
    conteos,
    filas: filas.map(({ c, contactoNombre, lineas }) => ({
      id: c.id,
      folio: c.folio,
      version: c.version,
      codigo: c.codigo,
      estadoVisible: estadoEfectivo(c, ahora),
      contactoNombre,
      total: c.total,
      validaHasta: c.validaHasta,
      creadoEn: c.creadoEn,
      lineas: Number(lineas),
    })),
    total,
    pagina,
    porPagina: POR_PAGINA,
    indicadores: calcularIndicadores(
      base.map((b) => ({
        estado: b.estado,
        total: b.total,
        validaHasta: b.validaHasta,
        respondidaEn: b.respondidaEn,
        reemplazada: b.reemplazadaPorId !== null,
      })),
      ahora,
    ),
  };
}

// ───────────────────────── Escritura ─────────────────────────

async function verificarContacto(db: Db, negocioId: string, contactoId: string | null) {
  if (!contactoId) return;
  const [c] = await db
    .select({ id: contacto.id })
    .from(contacto)
    .where(and(eq(contacto.negocioId, negocioId), eq(contacto.id, contactoId)))
    .limit(1);
  if (!c) throw new ErrorCotizacion("CONTACTO_INVALIDO");
}

/**
 * Crea un borrador con el siguiente folio. El folio sale de un UPDATE … RETURNING sobre
 * `negocio.siguiente_folio`: una sola sentencia atómica de SQLite, así dos personas creando a la vez
 * nunca reciben el mismo número (ver el test de concurrencia). Un folio consumido por un intento
 * fallido queda sin usar: el folio no se reutiliza jamás.
 */
export async function crearBorrador(
  db: Db,
  negocioId: string,
  usuarioId: string,
  opts: { contactoId?: string | null; productoId?: string | null } = {},
  ahora = new Date(),
): Promise<string> {
  await verificarContacto(db, negocioId, opts.contactoId ?? null);
  const [neg] = await db
    .select({
      formatoFolio: negocio.formatoFolio,
      validezDiasDef: negocio.validezDiasDef,
      impuestoModo: negocio.impuestoModo,
      condicionesDef: negocio.condicionesDef,
    })
    .from(negocio)
    .where(eq(negocio.id, negocioId))
    .limit(1);
  if (!neg) throw new ErrorCotizacion("NO_ENCONTRADA");

  const [{ siguiente }] = await db
    .update(negocio)
    .set({ siguienteFolio: sql`${negocio.siguienteFolio} + 1` })
    .where(eq(negocio.id, negocioId))
    .returning({ siguiente: negocio.siguienteFolio });
  const folio = siguiente - 1;

  // El producto inicial (botón "Cotizar" del catálogo) se copia como primera línea.
  let linea: { productoId: string; nombre: string; unidad: string; precioNeto: number } | null =
    null;
  if (opts.productoId) {
    const [p] = await db
      .select({
        productoId: producto.id,
        nombre: producto.nombre,
        unidad: producto.unidad,
        precioNeto: producto.precioNeto,
      })
      .from(producto)
      .where(
        and(
          eq(producto.negocioId, negocioId),
          eq(producto.id, opts.productoId),
          eq(producto.activo, true),
        ),
      )
      .limit(1);
    linea = p ?? null;
  }
  if (linea) linea.precioNeto = precioSegunModo(linea.precioNeto, neg.impuestoModo);
  const totales = calcularCotizacion(
    linea ? [{ precioNeto: linea.precioNeto, cantidad: 1 }] : [],
    0,
    neg.impuestoModo,
  );

  const id = crypto.randomUUID();
  // El código lleva caracteres al azar: ante una colisión (muy improbable) se reintenta con otros.
  for (let intento = 0; intento < 5; intento++) {
    try {
      await db.batch([
        db.insert(cotizacion).values({
          id,
          negocioId,
          folio,
          version: 1,
          codigo: generarCodigo(neg.formatoFolio, folio, ahora),
          contactoId: opts.contactoId ?? null,
          validezDias: neg.validezDiasDef,
          impuestoModo: neg.impuestoModo,
          condiciones: neg.condicionesDef,
          ...totales,
          creadaPor: usuarioId,
          creadoEn: ahora,
          actualizadoEn: ahora,
        }),
        ...(linea
          ? [
              db.insert(cotizacionLinea).values({
                id: crypto.randomUUID(),
                cotizacionId: id,
                productoId: linea.productoId,
                nombre: linea.nombre,
                unidad: linea.unidad,
                cantidad: 1,
                precioNeto: linea.precioNeto,
                orden: 0,
              }),
            ]
          : []),
        db
          .insert(eventoCotizacion)
          .values({ id: crypto.randomUUID(), cotizacionId: id, tipo: "creada", en: ahora }),
      ]);
      return id;
    } catch (e) {
      if (!String((e as { cause?: unknown })?.cause ?? e).includes("cotizacion.codigo")) throw e;
    }
  }
  throw new Error("codigo_agotado");
}

/**
 * Guarda un borrador (autoguardado). Recalcula SIEMPRE los totales en el servidor con el modo de
 * impuesto de la propia cotización; lo que el cliente calcule solo sirve para la vista previa.
 */
export async function guardarBorrador(
  db: Db,
  negocioId: string,
  id: string,
  datos: GuardarCotizacionInput,
  ahora = new Date(),
): Promise<CotizacionDetalle> {
  const actual = await obtenerCotizacion(db, negocioId, id, ahora);
  if (!actual) throw new ErrorCotizacion("NO_ENCONTRADA");
  if (!puedeEditar(datosEstado(actual))) throw new ErrorCotizacion("NO_EDITABLE");
  await verificarContacto(db, negocioId, datos.contactoId);

  const idsProducto = [
    ...new Set(datos.lineas.map((l) => l.productoId).filter((p): p is string => !!p)),
  ];
  if (idsProducto.length) {
    const validos = await db
      .select({ id: producto.id })
      .from(producto)
      .where(and(eq(producto.negocioId, negocioId), inArray(producto.id, idsProducto)));
    if (validos.length !== idsProducto.length) throw new ErrorCotizacion("PRODUCTO_INVALIDO");
  }

  const totales = calcularCotizacion(datos.lineas, datos.descuentoPct, actual.impuestoModo);
  await db.batch([
    db
      .update(cotizacion)
      .set({
        contactoId: datos.contactoId,
        validezDias: datos.validezDias,
        descuentoPct: datos.descuentoPct,
        condiciones: datos.condiciones,
        ...totales,
        actualizadoEn: ahora,
      })
      .where(and(eq(cotizacion.negocioId, negocioId), eq(cotizacion.id, id))),
    db.delete(cotizacionLinea).where(eq(cotizacionLinea.cotizacionId, id)),
    ...datos.lineas.map((l, orden) =>
      db.insert(cotizacionLinea).values({
        id: crypto.randomUUID(),
        cotizacionId: id,
        productoId: l.productoId,
        nombre: l.nombre,
        unidad: l.unidad,
        cantidad: l.cantidad,
        precioNeto: l.precioNeto,
        orden,
      }),
    ),
  ]);
  return (await obtenerCotizacion(db, negocioId, id, ahora))!;
}

/**
 * Editar una ya enviada: crea una NUEVA cotización (borrador) con el mismo folio y versión + 1, y marca
 * la anterior como reemplazada (queda "desactualizada": nadie puede aceptarla ni rechazarla).
 */
export async function crearNuevaVersion(
  db: Db,
  negocioId: string,
  id: string,
  usuarioId: string,
  ahora = new Date(),
): Promise<string> {
  const actual = await obtenerCotizacion(db, negocioId, id, ahora);
  if (!actual) throw new ErrorCotizacion("NO_ENCONTRADA");
  if (!puedeNuevaVersion(datosEstado(actual), ahora)) throw new ErrorCotizacion("NO_VERSIONABLE");
  const [neg] = await db
    .select({ formatoFolio: negocio.formatoFolio })
    .from(negocio)
    .where(eq(negocio.id, negocioId))
    .limit(1);

  const nuevoId = crypto.randomUUID();
  for (let intento = 0; intento < 5; intento++) {
    try {
      await db.batch([
        db.insert(cotizacion).values({
          id: nuevoId,
          negocioId,
          folio: actual.folio,
          version: actual.version + 1,
          codigo: generarCodigo(neg!.formatoFolio, actual.folio, ahora),
          contactoId: actual.contactoId,
          validezDias: actual.validezDias,
          descuentoPct: actual.descuentoPct,
          impuestoModo: actual.impuestoModo,
          neto: actual.neto,
          descuento: actual.descuento,
          iva: actual.iva,
          total: actual.total,
          condiciones: actual.condiciones,
          creadaPor: usuarioId,
          creadoEn: ahora,
          actualizadoEn: ahora,
        }),
        ...actual.lineas.map((l) =>
          db.insert(cotizacionLinea).values({
            id: crypto.randomUUID(),
            cotizacionId: nuevoId,
            productoId: l.productoId,
            nombre: l.nombre,
            unidad: l.unidad,
            cantidad: l.cantidad,
            precioNeto: l.precioNeto,
            orden: l.orden,
          }),
        ),
        // Solo se marca la anterior si aún nadie la había reemplazado (evita dos versiones nuevas de la misma).
        db
          .update(cotizacion)
          .set({ reemplazadaPorId: nuevoId })
          .where(
            and(
              eq(cotizacion.negocioId, negocioId),
              eq(cotizacion.id, id),
              isNull(cotizacion.reemplazadaPorId),
            ),
          ),
        db.insert(eventoCotizacion).values({
          id: crypto.randomUUID(),
          cotizacionId: id,
          tipo: "nueva_version",
          datos: JSON.stringify({ nuevaId: nuevoId }),
          en: ahora,
        }),
        db.insert(eventoCotizacion).values({
          id: crypto.randomUUID(),
          cotizacionId: nuevoId,
          tipo: "creada",
          datos: JSON.stringify({ versionAnteriorId: id }),
          en: ahora,
        }),
      ]);
      return nuevoId;
    } catch (e) {
      if (!String((e as { cause?: unknown })?.cause ?? e).includes("cotizacion.codigo")) throw e;
    }
  }
  throw new Error("codigo_agotado");
}

/** Anula una cotización (también una aceptada). El estado anterior queda en el historial. */
export async function anularCotizacion(
  db: Db,
  negocioId: string,
  id: string,
  ahora = new Date(),
): Promise<void> {
  const actual = await obtenerCotizacion(db, negocioId, id, ahora);
  if (!actual) throw new ErrorCotizacion("NO_ENCONTRADA");
  if (!puedeAnular(datosEstado(actual))) throw new ErrorCotizacion("NO_ANULABLE");
  await db.batch([
    db
      .update(cotizacion)
      .set({ estado: "anulada", actualizadoEn: ahora })
      .where(and(eq(cotizacion.negocioId, negocioId), eq(cotizacion.id, id))),
    db.insert(eventoCotizacion).values({
      id: crypto.randomUUID(),
      cotizacionId: id,
      tipo: "anulada",
      datos: JSON.stringify({ estadoAnterior: actual.estado }),
      en: ahora,
    }),
  ]);
}
