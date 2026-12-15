import { and, asc, eq } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { contacto } from "../../database/drizzle/schema/catalogo";
import { contactoSchema, type ContactoInput } from "../../shared/schemas/catalogo";
import { estadisticasPorContacto, type EstadisticasContacto } from "../cotizaciones/estadisticas";

// Regla de aislamiento: TODA función recibe el `negocioId` ya autorizado (lo entrega
// `negocioHandler` tras `obtenerMembresia`) y lo incluye en el WHERE. Un id de contacto de otro
// negocio nunca coincide, así que se comporta como inexistente.

export type ContactoDatos = {
  id: string;
  nombre: string;
  rut: string | null;
  nombreAtencion: string | null;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
  correosCopia: string[];
  notas: string | null;
  archivado: boolean;
  /** Lo cotizado a este contacto (cotizaciones vigentes, sin borradores ni anuladas). */
  stats: EstadisticasContacto;
};

export class ErrorCatalogo extends Error {
  constructor(readonly codigo: "RUT_DUPLICADO" | "SKU_DUPLICADO") {
    super(codigo);
  }
}

export const esUnique = (e: unknown, columna: string) => {
  const msg = String((e as { cause?: unknown })?.cause ?? e);
  return msg.includes("UNIQUE") && msg.includes(columna);
};

const columnas = {
  id: contacto.id,
  nombre: contacto.nombre,
  rut: contacto.rut,
  nombreAtencion: contacto.nombreAtencion,
  correo: contacto.correo,
  telefono: contacto.telefono,
  direccion: contacto.direccion,
  correosCopia: contacto.correosCopia,
  notas: contacto.notas,
  archivado: contacto.archivado,
};

const SIN_STATS: EstadisticasContacto = { cotizado: 0, cotizaciones: 0, aceptadas: 0 };

const aDatos = (
  f: Omit<ContactoDatos, "correosCopia" | "stats"> & { correosCopia: string },
  stats?: EstadisticasContacto,
): ContactoDatos => ({
  ...f,
  correosCopia: JSON.parse(f.correosCopia) as string[],
  stats: stats ?? SIN_STATS,
});

export async function listarContactos(
  db: Db,
  negocioId: string,
  opts: { archivados?: boolean } = {},
): Promise<ContactoDatos[]> {
  const filas = await db
    .select(columnas)
    .from(contacto)
    .where(and(eq(contacto.negocioId, negocioId), eq(contacto.archivado, opts.archivados ?? false)))
    .orderBy(asc(contacto.nombre))
    .limit(2000);
  const stats = await estadisticasPorContacto(db, negocioId);
  return filas.map((f) => aDatos(f, stats.get(f.id)));
}

export async function obtenerContacto(
  db: Db,
  negocioId: string,
  id: string,
): Promise<ContactoDatos | null> {
  const [fila] = await db
    .select(columnas)
    .from(contacto)
    .where(and(eq(contacto.negocioId, negocioId), eq(contacto.id, id)))
    .limit(1);
  return fila ? aDatos(fila) : null;
}

const valores = (i: ContactoInput) => ({
  nombre: i.nombre,
  rut: i.rut,
  nombreAtencion: i.nombreAtencion,
  correo: i.correo,
  telefono: i.telefono,
  direccion: i.direccion,
  correosCopia: JSON.stringify(i.correosCopia),
  notas: i.notas,
});

export async function crearContacto(
  db: Db,
  negocioId: string,
  input: ContactoInput,
): Promise<string> {
  const id = crypto.randomUUID();
  try {
    await db.insert(contacto).values({ id, negocioId, ...valores(input) });
  } catch (e) {
    if (esUnique(e, "contacto.rut")) throw new ErrorCatalogo("RUT_DUPLICADO");
    throw e;
  }
  return id;
}

/** Devuelve `false` si el contacto no existe en este negocio. */
export async function actualizarContacto(
  db: Db,
  negocioId: string,
  id: string,
  input: ContactoInput,
): Promise<boolean> {
  try {
    const r = await db
      .update(contacto)
      .set(valores(input))
      .where(and(eq(contacto.negocioId, negocioId), eq(contacto.id, id)))
      .returning({ id: contacto.id });
    return r.length > 0;
  } catch (e) {
    if (esUnique(e, "contacto.rut")) throw new ErrorCatalogo("RUT_DUPLICADO");
    throw e;
  }
}

/**
 * Archivar en vez de borrar (PROMPT.md §6.7): un contacto con cotizaciones enviadas no se puede
 * eliminar, y archivarlo lo saca de las listas sin perder el historial.
 */
export async function archivarContacto(
  db: Db,
  negocioId: string,
  id: string,
  archivado: boolean,
): Promise<boolean> {
  const r = await db
    .update(contacto)
    .set({ archivado })
    .where(and(eq(contacto.negocioId, negocioId), eq(contacto.id, id)))
    .returning({ id: contacto.id });
  return r.length > 0;
}

export const MAX_FILAS_IMPORTACION = 500;

export type ResultadoImportacion = {
  creados: number;
  errores: { fila: number; mensaje: string }[];
};

/**
 * Importa contactos desde filas ya mapeadas por el cliente. Cada fila se valida con las mismas reglas
 * que el alta manual; las que fallan se informan con su número (1 = primera fila de datos) y el resto
 * se importa: una fila mala no debe tirar abajo las otras 499.
 */
export async function importarContactos(
  db: Db,
  negocioId: string,
  filas: unknown[],
): Promise<ResultadoImportacion> {
  const resultado: ResultadoImportacion = { creados: 0, errores: [] };
  for (const [i, fila] of filas.slice(0, MAX_FILAS_IMPORTACION).entries()) {
    const parsed = contactoSchema.safeParse(fila);
    if (!parsed.success) {
      resultado.errores.push({
        fila: i + 1,
        mensaje: parsed.error.issues[0]?.message ?? "Fila inválida",
      });
      continue;
    }
    try {
      await crearContacto(db, negocioId, parsed.data);
      resultado.creados++;
    } catch (e) {
      if (e instanceof ErrorCatalogo)
        resultado.errores.push({ fila: i + 1, mensaje: "Ya tienes un contacto con este RUT" });
      else throw e;
    }
  }
  if (filas.length > MAX_FILAS_IMPORTACION) {
    resultado.errores.push({
      fila: MAX_FILAS_IMPORTACION + 1,
      mensaje: `Solo se importan ${MAX_FILAS_IMPORTACION} filas por vez; el resto quedó fuera.`,
    });
  }
  return resultado;
}
