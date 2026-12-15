import { eq, lt } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { loginEstado } from "../../database/drizzle/schema/sesiones";

const VIDA_MIN = 10;

export async function guardarLoginEstado(
  db: Db,
  e: { state: string; codeVerifier: string; nonce: string; volverA: string | null },
  ahora = new Date(),
): Promise<void> {
  await db
    .insert(loginEstado)
    .values({ ...e, expiraEn: new Date(ahora.getTime() + VIDA_MIN * 60_000) });
  await db.delete(loginEstado).where(lt(loginEstado.expiraEn, ahora));
}

/** Un solo uso: lee y borra en un paso, así un callback repetido no se puede reutilizar. */
export async function consumirLoginEstado(db: Db, state: string, ahora = new Date()) {
  const [fila] = await db.delete(loginEstado).where(eq(loginEstado.state, state)).returning();
  return fila && fila.expiraEn > ahora ? fila : null;
}
