import { drizzle as drizzleD1 } from "drizzle-orm/d1";

export function dbD1(d1: D1Database) {
  return drizzleD1(d1);
}

/** Tipo de la conexión Drizzle sobre D1, para firmar servicios que reciben `db`. */
export type Db = ReturnType<typeof dbD1>;
