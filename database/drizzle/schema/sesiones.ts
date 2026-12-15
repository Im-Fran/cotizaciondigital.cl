import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { usuario } from "./usuarios";

/**
 * Sesión de la app. La cookie lleva un token aleatorio; aquí solo se guarda su hash SHA-256, así
 * que un volcado de la base no sirve para suplantar a nadie. Permite revocar y cerrar sesión de verdad.
 */
export const sesion = sqliteTable("sesion", {
  /** SHA-256 (hex) del token de la cookie. */
  idHash: text("id_hash").primaryKey(),
  usuarioId: text("usuario_id")
    .notNull()
    .references(() => usuario.id, { onDelete: "cascade" }),
  expiraEn: integer("expira_en", { mode: "timestamp" }).notNull(),
  creadoEn: integer("creado_en", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Estado de un login OIDC en curso (PKCE). Vive minutos: el `state` es la clave y también va en una
 * cookie HttpOnly para atar el callback al navegador que inició el flujo. Un solo uso.
 */
export const loginEstado = sqliteTable("login_estado", {
  state: text("state").primaryKey(),
  codeVerifier: text("code_verifier").notNull(),
  nonce: text("nonce").notNull(),
  /** Ruta interna a la que volver tras ingresar (validada: solo rutas del propio sitio). */
  volverA: text("volver_a"),
  expiraEn: integer("expira_en", { mode: "timestamp" }).notNull(),
});
