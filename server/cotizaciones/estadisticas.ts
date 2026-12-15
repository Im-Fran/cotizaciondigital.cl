import { and, count, countDistinct, eq, isNull, ne, notInArray, sql, sum } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { cotizacion, cotizacionLinea } from "../../database/drizzle/schema/cotizaciones";

// Cifras que el catálogo muestra junto a cada contacto y producto. Solo cuentan cotizaciones VIGENTES
// (no desactualizadas) y no anuladas; para el contacto además se ignoran los borradores.

/** Producto → en cuántas cotizaciones se usó. */
export async function usosPorProducto(db: Db, negocioId: string): Promise<Map<string, number>> {
  const filas = await db
    .select({
      productoId: cotizacionLinea.productoId,
      n: countDistinct(cotizacionLinea.cotizacionId),
    })
    .from(cotizacionLinea)
    .innerJoin(cotizacion, eq(cotizacion.id, cotizacionLinea.cotizacionId))
    .where(
      and(
        eq(cotizacion.negocioId, negocioId),
        isNull(cotizacion.reemplazadaPorId),
        ne(cotizacion.estado, "anulada"),
      ),
    )
    .groupBy(cotizacionLinea.productoId);
  return new Map(filas.flatMap((f) => (f.productoId ? [[f.productoId, f.n] as const] : [])));
}

export type EstadisticasContacto = { cotizado: number; cotizaciones: number; aceptadas: number };

/** Contacto → total cotizado, cantidad de cotizaciones y cuántas aceptó. */
export async function estadisticasPorContacto(
  db: Db,
  negocioId: string,
): Promise<Map<string, EstadisticasContacto>> {
  const filas = await db
    .select({
      contactoId: cotizacion.contactoId,
      cotizado: sum(cotizacion.total),
      cotizaciones: count(),
      aceptadas: sql<number>`coalesce(sum(case when ${cotizacion.estado} = 'aceptada' then 1 else 0 end), 0)`,
    })
    .from(cotizacion)
    .where(
      and(
        eq(cotizacion.negocioId, negocioId),
        isNull(cotizacion.reemplazadaPorId),
        notInArray(cotizacion.estado, ["borrador", "anulada"]),
      ),
    )
    .groupBy(cotizacion.contactoId);
  return new Map(
    filas.flatMap((f) =>
      f.contactoId
        ? [
            [
              f.contactoId,
              {
                cotizado: Number(f.cotizado ?? 0),
                cotizaciones: f.cotizaciones,
                aceptadas: Number(f.aceptadas),
              },
            ] as const,
          ]
        : [],
    ),
  );
}
