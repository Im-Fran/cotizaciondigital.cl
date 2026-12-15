import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { usuario } from "./usuarios";

/** Datos y ajustes de un negocio (PROMPT.md §5). Montos en CLP enteros. */
export const negocio = sqliteTable("negocio", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nombre: text("nombre").notNull(),
  /** Normalizado, sin puntos: `76123456-7`. */
  rut: text("rut").notNull().unique(),
  razonSocial: text("razon_social"),
  giro: text("giro"),
  direccion: text("direccion"),
  telefono: text("telefono"),
  correoRespuesta: text("correo_respuesta"),
  logoTipo: text("logo_tipo", { enum: ["generado", "propio"] })
    .notNull()
    .default("generado"),
  logoVariante: integer("logo_variante").notNull().default(0),
  logoR2Key: text("logo_r2_key"),
  /** Siguiente número del folio (el `#` de `formatoFolio`). Solo puede subir. */
  siguienteFolio: integer("siguiente_folio").notNull().default(1),
  formatoFolio: text("formato_folio").notNull().default("N° ####-{Dia}{Mes}{Año}-????"),
  validezDiasDef: integer("validez_dias_def").notNull().default(15),
  monedaDef: text("moneda_def", { enum: ["CLP", "UF", "USD"] })
    .notNull()
    .default("CLP"),
  impuestoModo: text("impuesto_modo", { enum: ["iva_sobre_neto", "iva_incluido", "exento"] })
    .notNull()
    .default("iva_sobre_neto"),
  condicionesDef: text("condiciones_def"),
  /** JSON: subconjunto de [7,5,3,1]; `[]` = apagado. */
  recordatoriosDias: text("recordatorios_dias").notNull().default("[7,5,3,1]"),
  firmaR2Key: text("firma_r2_key"),
  firmaNombre: text("firma_nombre"),
  firmaCargo: text("firma_cargo"),
  creadoEn: integer("creado_en", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/** Pertenencia de un usuario a un negocio, con roles (PROMPT.md §6.9). */
export const miembro = sqliteTable(
  "miembro",
  {
    id: text("id").primaryKey(),
    negocioId: text("negocio_id")
      .notNull()
      .references(() => negocio.id),
    /** Null mientras la invitación no se acepta. */
    usuarioId: text("usuario_id").references(() => usuario.id),
    /** JSON: subconjunto de `administrador` | `emisor` | `solo_lectura`. */
    roles: text("roles").notNull(),
    estado: text("estado", { enum: ["activo", "invitado"] })
      .notNull()
      .default("activo"),
    invitadoCorreo: text("invitado_correo"),
  },
  // Un usuario no puede ser miembro dos veces del mismo negocio (los invitados sin usuario no cuentan).
  (t) => [uniqueIndex("miembro_negocio_usuario").on(t.negocioId, t.usuarioId)],
);
