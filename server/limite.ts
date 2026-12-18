import { lt, sql } from "drizzle-orm";
import type { Db } from "../database/drizzle/db";
import { limitePeticion } from "../database/drizzle/schema/cotizaciones";

/**
 * Rate limit por clave y ventana fija. Cuenta la petición actual (un `INSERT … ON CONFLICT DO UPDATE
 * … RETURNING` atómico) y dice si `max` ya se pasó. No usa KV porque una escritura de D1 es
 * consistente: dos peticiones simultáneas no se cuelan por la misma cuenta.
 */
export async function superaLimite(
  db: Db,
  clave: string,
  max: number,
  ventanaSeg: number,
  ahora = new Date(),
): Promise<boolean> {
  const ventana = Math.floor(ahora.getTime() / 1000 / ventanaSeg) * ventanaSeg;
  const [fila] = await db
    .insert(limitePeticion)
    .values({ clave, ventana, cuenta: 1 })
    .onConflictDoUpdate({
      target: [limitePeticion.clave, limitePeticion.ventana],
      set: { cuenta: sql`${limitePeticion.cuenta} + 1` },
    })
    .returning({ cuenta: limitePeticion.cuenta });
  return fila!.cuenta > max;
}

/** Borra las ventanas de más de un día (lo llama el cron). */
export async function limpiarLimites(db: Db, ahora = new Date()): Promise<void> {
  await db
    .delete(limitePeticion)
    .where(lt(limitePeticion.ventana, Math.floor(ahora.getTime() / 1000) - 86_400));
}
