import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { negocio } from "./negocios";

/** A quién se le cotiza (PROMPT.md §5, §6.7). Todo contacto pertenece a un solo negocio. */
export const contacto = sqliteTable(
  "contacto",
  {
    id: text("id").primaryKey(),
    negocioId: text("negocio_id")
      .notNull()
      .references(() => negocio.id),
    /** Empresa o persona. */
    nombre: text("nombre").notNull(),
    /** Normalizado, sin puntos: `76123456-0`. Opcional. */
    rut: text("rut"),
    /** Persona de atención; precarga el nombre en la vista del cliente. */
    nombreAtencion: text("nombre_atencion"),
    correo: text("correo"),
    /** E.164: `+56912345678`. */
    telefono: text("telefono"),
    direccion: text("direccion"),
    /** JSON: lista de correos en copia (máx. 5). */
    correosCopia: text("correos_copia").notNull().default("[]"),
    notas: text("notas"),
    /** Archivado en vez de borrado: sigue visible en cotizaciones antiguas (PROMPT.md §6.7). */
    archivado: integer("archivado", { mode: "boolean" }).notNull().default(false),
    creadoEn: integer("creado_en", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("contacto_negocio_nombre").on(t.negocioId, t.nombre),
    // Un RUT por negocio (varios contactos sin RUT sí se permiten: NULL no choca).
    uniqueIndex("contacto_negocio_rut").on(t.negocioId, t.rut),
  ],
);

/** Catálogo de productos y servicios del negocio (PROMPT.md §5, §6.8). Precios netos en CLP enteros. */
export const producto = sqliteTable(
  "producto",
  {
    id: text("id").primaryKey(),
    negocioId: text("negocio_id")
      .notNull()
      .references(() => negocio.id),
    /** Código opcional, p. ej. `PAN-001`; único por negocio. */
    sku: text("sku"),
    nombre: text("nombre").notNull(),
    /** Texto libre: "Por unidad", "Hogaza 800 g"… */
    unidad: text("unidad").notNull().default("Por unidad"),
    categoria: text("categoria"),
    precioNeto: integer("precio_neto").notNull(),
    /** Desactivar en vez de borrar: las cotizaciones copian nombre y precio, pero el historial importa. */
    activo: integer("activo", { mode: "boolean" }).notNull().default(true),
    creadoEn: integer("creado_en", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("producto_negocio_nombre").on(t.negocioId, t.nombre),
    uniqueIndex("producto_negocio_sku").on(t.negocioId, t.sku),
  ],
);
