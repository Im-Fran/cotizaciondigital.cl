import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { contacto } from "./catalogo";
import { negocio } from "./negocios";
import { usuario } from "./usuarios";

/**
 * Cotización (docs/PROMPT.md §5). Montos en CLP enteros. Una versión nueva es OTRA fila con el mismo
 * `folio` y `version` + 1; la anterior apunta a ella con `reemplazadaPorId` y queda "desactualizada".
 * `vencida` no se guarda: se deriva de `estado = enviada` y `validaHasta` (ver `shared/estados.ts`).
 */
export const cotizacion = sqliteTable(
  "cotizacion",
  {
    id: text("id").primaryKey(),
    negocioId: text("negocio_id")
      .notNull()
      .references(() => negocio.id),
    /** Correlativo por negocio, nunca se reutiliza. Se mantiene entre versiones. */
    folio: integer("folio").notNull(),
    version: integer("version").notNull().default(1),
    /** Identificador visible, generado con `negocio.formato_folio` al crear cada versión. */
    codigo: text("codigo").notNull(),
    /** Id de la versión que reemplaza a esta (sin FK para no encadenar la tabla consigo misma). */
    reemplazadaPorId: text("reemplazada_por_id"),
    contactoId: text("contacto_id").references(() => contacto.id),
    estado: text("estado", {
      enum: ["borrador", "enviada", "aceptada", "rechazada", "vencida", "anulada"],
    })
      .notNull()
      .default("borrador"),
    /** Días de validez elegidos (7/15/30). `validaHasta` se fija al enviar. */
    validezDias: integer("validez_dias").notNull().default(15),
    validaHasta: integer("valida_hasta", { mode: "timestamp" }),
    moneda: text("moneda", { enum: ["CLP", "UF", "USD"] })
      .notNull()
      .default("CLP"),
    /** Valor de la UF o el dólar usado (fase 6). `null` en CLP. */
    valorConversion: real("valor_conversion"),
    descuentoPct: integer("descuento_pct").notNull().default(0),
    impuestoModo: text("impuesto_modo", { enum: ["iva_sobre_neto", "iva_incluido", "exento"] })
      .notNull()
      .default("iva_sobre_neto"),
    // Totales: los recalcula el servidor en cada guardado y quedan congelados al enviar.
    neto: integer("neto").notNull().default(0),
    descuento: integer("descuento").notNull().default(0),
    iva: integer("iva").notNull().default(0),
    total: integer("total").notNull().default(0),
    condiciones: text("condiciones"),
    notas: text("notas"),
    enviadaEn: integer("enviada_en", { mode: "timestamp" }),
    respondidaEn: integer("respondida_en", { mode: "timestamp" }),
    /** Token del enlace público `/c/:token` (≥128 bits, base64url). Se fija al enviar; `null` en un borrador. */
    tokenPublico: text("token_publico"),
    /** Respuesta del cliente. Es un registro de aceptación, no una firma electrónica. */
    respuestaNombre: text("respuesta_nombre"),
    respuestaOc: text("respuesta_oc"),
    rechazoMotivo: text("rechazo_motivo", {
      enum: ["precio", "plazos", "otra_opcion", "otro"],
    }),
    rechazoComentario: text("rechazo_comentario"),
    /** Respaldo de la respuesta: IP y user-agent de quien la dio. */
    respuestaIp: text("respuesta_ip"),
    respuestaUa: text("respuesta_ua"),
    creadaPor: text("creada_por")
      .notNull()
      .references(() => usuario.id),
    creadoEn: integer("creado_en", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    actualizadoEn: integer("actualizado_en", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    uniqueIndex("cotizacion_negocio_folio_version").on(t.negocioId, t.folio, t.version),
    uniqueIndex("cotizacion_negocio_codigo").on(t.negocioId, t.codigo),
    uniqueIndex("cotizacion_token_publico").on(t.tokenPublico),
    index("cotizacion_negocio_estado").on(t.negocioId, t.estado),
    index("cotizacion_negocio_creado").on(t.negocioId, t.creadoEn),
    index("cotizacion_contacto").on(t.contactoId),
  ],
);

/** Línea de una cotización. COPIA nombre, unidad y precio del producto: si el producto cambia después, la cotización no. */
export const cotizacionLinea = sqliteTable(
  "cotizacion_linea",
  {
    id: text("id").primaryKey(),
    cotizacionId: text("cotizacion_id")
      .notNull()
      .references(() => cotizacion.id, { onDelete: "cascade" }),
    /** `null` en una línea libre (que no viene del catálogo). */
    productoId: text("producto_id"),
    nombre: text("nombre").notNull(),
    unidad: text("unidad").notNull(),
    cantidad: integer("cantidad").notNull(),
    precioNeto: integer("precio_neto").notNull(),
    orden: integer("orden").notNull(),
  },
  (t) => [
    index("cotizacion_linea_cotizacion").on(t.cotizacionId),
    index("cotizacion_linea_producto").on(t.productoId),
  ],
);

/** Historial de una cotización (creada, enviada, abierta, aceptada…). */
export const eventoCotizacion = sqliteTable(
  "evento_cotizacion",
  {
    id: text("id").primaryKey(),
    cotizacionId: text("cotizacion_id")
      .notNull()
      .references(() => cotizacion.id, { onDelete: "cascade" }),
    tipo: text("tipo", {
      enum: [
        "creada",
        "enviada",
        "abierta",
        "aceptada",
        "rechazada",
        "vencida",
        "anulada",
        "reenviada",
        "recordatorio",
        "nueva_version",
      ],
    }).notNull(),
    /** JSON con detalles del evento. */
    datos: text("datos"),
    en: integer("en", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("evento_cotizacion_cotizacion").on(t.cotizacionId)],
);

/**
 * Contador de peticiones por clave y ventana de tiempo (rate limit de la vista pública). Una sola
 * sentencia `INSERT … ON CONFLICT DO UPDATE … RETURNING` lo incrementa de forma atómica.
 */
export const limitePeticion = sqliteTable(
  "limite_peticion",
  {
    clave: text("clave").notNull(),
    /** Inicio de la ventana, en segundos desde epoch. */
    ventana: integer("ventana").notNull(),
    cuenta: integer("cuenta").notNull().default(0),
  },
  (t) => [uniqueIndex("limite_peticion_clave_ventana").on(t.clave, t.ventana)],
);
