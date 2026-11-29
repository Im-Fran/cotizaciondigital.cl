import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Se crea al primer ingreso con el SSO de FranciscoSolis (PROMPT.md §4). */
export const usuario = sqliteTable("usuario", {
  id: text("id").primaryKey(),
  subSso: text("sub_sso").notNull().unique(),
  nombre: text("nombre").notNull(),
  correo: text("correo").notNull(),
  avatarUrl: text("avatar_url"),
  creadoEn: integer("creado_en", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});
