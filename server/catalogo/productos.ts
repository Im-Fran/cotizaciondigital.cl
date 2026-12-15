import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { producto } from "../../database/drizzle/schema/catalogo";
import type { ProductoInput } from "../../shared/schemas/catalogo";
import { usosPorProducto } from "../cotizaciones/estadisticas";
import { ErrorCatalogo, esUnique } from "./contactos";

// Mismo contrato de aislamiento que `contactos.ts`: el `negocioId` llega autorizado y va en el WHERE.

export type ProductoDatos = {
  id: string;
  sku: string | null;
  nombre: string;
  unidad: string;
  categoria: string | null;
  precioNeto: number;
  activo: boolean;
  /** En cuántas cotizaciones vigentes (no anuladas) se usó. */
  usos: number;
};

const columnas = {
  id: producto.id,
  sku: producto.sku,
  nombre: producto.nombre,
  unidad: producto.unidad,
  categoria: producto.categoria,
  precioNeto: producto.precioNeto,
  activo: producto.activo,
};

export async function listarProductos(
  db: Db,
  negocioId: string,
  opts: { inactivos?: boolean } = {},
): Promise<ProductoDatos[]> {
  const filas = await db
    .select(columnas)
    .from(producto)
    .where(and(eq(producto.negocioId, negocioId), eq(producto.activo, !(opts.inactivos ?? false))))
    .orderBy(asc(producto.nombre))
    .limit(2000);
  const usos = await usosPorProducto(db, negocioId);
  return filas.map((f) => ({ ...f, usos: usos.get(f.id) ?? 0 }));
}

/** Categorías existentes del negocio (para el filtro y el autocompletado), sin repetir y ordenadas. */
export async function listarCategorias(db: Db, negocioId: string): Promise<string[]> {
  const filas = await db
    .selectDistinct({ categoria: producto.categoria })
    .from(producto)
    .where(and(eq(producto.negocioId, negocioId), isNotNull(producto.categoria)))
    .orderBy(asc(producto.categoria));
  return filas.map((f) => f.categoria!).filter(Boolean);
}

const valores = (i: ProductoInput) => ({
  sku: i.sku,
  nombre: i.nombre,
  unidad: i.unidad,
  categoria: i.categoria,
  precioNeto: i.precioNeto,
  activo: i.activo,
});

export async function crearProducto(
  db: Db,
  negocioId: string,
  input: ProductoInput,
): Promise<string> {
  const id = crypto.randomUUID();
  try {
    await db.insert(producto).values({ id, negocioId, ...valores(input) });
  } catch (e) {
    if (esUnique(e, "producto.sku")) throw new ErrorCatalogo("SKU_DUPLICADO");
    throw e;
  }
  return id;
}

/**
 * Edita un producto. Cambiar nombre o precio no altera las cotizaciones ya enviadas: cada línea copia
 * esos datos. Desactivar (`activo: false`) reemplaza al borrado. Devuelve `false` si no existe aquí.
 */
export async function actualizarProducto(
  db: Db,
  negocioId: string,
  id: string,
  input: ProductoInput,
): Promise<boolean> {
  try {
    const r = await db
      .update(producto)
      .set(valores(input))
      .where(and(eq(producto.negocioId, negocioId), eq(producto.id, id)))
      .returning({ id: producto.id });
    return r.length > 0;
  } catch (e) {
    if (esUnique(e, "producto.sku")) throw new ErrorCatalogo("SKU_DUPLICADO");
    throw e;
  }
}
