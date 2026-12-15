import { and, eq } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { miembro, negocio } from "../../database/drizzle/schema/negocios";
import { usuario } from "../../database/drizzle/schema/usuarios";
import type { CrearNegocioInput, Rol } from "../../shared/schemas/negocio";
import { slugConSufijo, slugify } from "../../shared/slug";

export type NegocioResumen = {
  id: string;
  slug: string;
  nombre: string;
  rut: string;
  logoTipo: "generado" | "propio";
  logoVariante: number;
};

const columnasResumen = {
  id: negocio.id,
  slug: negocio.slug,
  nombre: negocio.nombre,
  rut: negocio.rut,
  logoTipo: negocio.logoTipo,
  logoVariante: negocio.logoVariante,
};

/** Negocios en los que el usuario es miembro activo. Es la única forma de listar negocios. */
export async function listarNegociosDeUsuario(
  db: Db,
  usuarioId: string,
): Promise<NegocioResumen[]> {
  return db
    .select(columnasResumen)
    .from(miembro)
    .innerJoin(negocio, eq(negocio.id, miembro.negocioId))
    .where(and(eq(miembro.usuarioId, usuarioId), eq(miembro.estado, "activo")))
    .orderBy(negocio.nombre);
}

/**
 * Punto único de autorización por negocio: devuelve el negocio y los roles del usuario SOLO si es
 * miembro activo; si no, null. Todo endpoint y página bajo `/n/:slug` debe pasar por aquí, y un
 * negocio ajeno es indistinguible de uno inexistente (el llamador responde 404 en ambos casos).
 */
export async function obtenerMembresia(
  db: Db,
  usuarioId: string,
  slug: string,
): Promise<{ negocio: NegocioResumen; roles: Rol[] } | null> {
  const [fila] = await db
    .select({ ...columnasResumen, roles: miembro.roles })
    .from(miembro)
    .innerJoin(negocio, eq(negocio.id, miembro.negocioId))
    .where(
      and(eq(miembro.usuarioId, usuarioId), eq(miembro.estado, "activo"), eq(negocio.slug, slug)),
    )
    .limit(1);
  if (!fila) return null;
  const { roles, ...resumen } = fila;
  return { negocio: resumen, roles: JSON.parse(roles) as Rol[] };
}

export class ErrorNegocio extends Error {
  constructor(readonly codigo: "RUT_DUPLICADO") {
    super(codigo);
  }
}

const esUnique = (e: unknown, columna: string) => {
  const msg = String((e as { cause?: unknown })?.cause ?? e);
  return msg.includes("UNIQUE") && msg.includes(columna);
};

/**
 * Crea el negocio y deja al usuario como administrador + emisor, todo en un solo batch atómico.
 * `id` lo elige quien llama (para guardar el logo en R2 antes). Lanza `ErrorNegocio("RUT_DUPLICADO")`.
 */
export async function crearNegocio(
  db: Db,
  usuarioId: string,
  datos: CrearNegocioInput & { id: string; logoR2Key?: string | null },
): Promise<NegocioResumen> {
  const roles = JSON.stringify(["administrador", "emisor"] satisfies Rol[]);
  const base = slugify(datos.nombre);
  for (let intento = 1; intento <= 20; intento++) {
    const slug = slugConSufijo(base, intento);
    try {
      await db.batch([
        db.insert(negocio).values({
          id: datos.id,
          slug,
          nombre: datos.nombre,
          rut: datos.rut,
          logoTipo: datos.logoTipo,
          logoVariante: datos.logoVariante,
          logoR2Key: datos.logoR2Key ?? null,
        }),
        db.insert(miembro).values({
          id: crypto.randomUUID(),
          negocioId: datos.id,
          usuarioId,
          roles,
          estado: "activo",
        }),
        db.update(usuario).set({ ultimoNegocioId: datos.id }).where(eq(usuario.id, usuarioId)),
      ]);
      return {
        id: datos.id,
        slug,
        nombre: datos.nombre,
        rut: datos.rut,
        logoTipo: datos.logoTipo,
        logoVariante: datos.logoVariante,
      };
    } catch (e) {
      if (esUnique(e, "negocio.rut")) throw new ErrorNegocio("RUT_DUPLICADO");
      if (esUnique(e, "negocio.slug")) continue; // otro negocio tomó el slug: prueba el siguiente
      throw e;
    }
  }
  throw new Error("slug_agotado");
}

export async function marcarUltimoNegocio(
  db: Db,
  usuarioId: string,
  negocioId: string,
): Promise<void> {
  await db.update(usuario).set({ ultimoNegocioId: negocioId }).where(eq(usuario.id, usuarioId));
}
