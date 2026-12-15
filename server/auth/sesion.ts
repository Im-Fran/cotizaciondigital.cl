import { and, eq, gt, lt } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { sesion } from "../../database/drizzle/schema/sesiones";
import { usuario } from "../../database/drizzle/schema/usuarios";
import { sha256Hex, tokenAleatorio } from "./pkce";

export const COOKIE_SESION = "cd_sesion";
export const DIAS_SESION = 30;

/** Usuario autenticado, tal como lo ven las páginas y la API. */
export type UsuarioSesion = {
  id: string;
  nombre: string;
  correo: string;
  avatarUrl: string | null;
  ultimoNegocioId: string | null;
};

/** Crea una sesión y devuelve el token para la cookie. En la base solo queda su hash. */
export async function crearSesion(db: Db, usuarioId: string, ahora = new Date()): Promise<string> {
  const token = tokenAleatorio();
  const expiraEn = new Date(ahora.getTime() + DIAS_SESION * 86_400_000);
  await db.insert(sesion).values({ idHash: await sha256Hex(token), usuarioId, expiraEn });
  // Barrido oportunista de sesiones vencidas: evita un cron solo para esto.
  await db.delete(sesion).where(lt(sesion.expiraEn, ahora));
  return token;
}

/** Devuelve el usuario de un token de cookie, o null si no existe o venció. */
export async function usuarioDeSesion(
  db: Db,
  token: string | undefined,
  ahora = new Date(),
): Promise<UsuarioSesion | null> {
  if (!token) return null;
  const [fila] = await db
    .select({
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      avatarUrl: usuario.avatarUrl,
      ultimoNegocioId: usuario.ultimoNegocioId,
    })
    .from(sesion)
    .innerJoin(usuario, eq(usuario.id, sesion.usuarioId))
    .where(and(eq(sesion.idHash, await sha256Hex(token)), gt(sesion.expiraEn, ahora)))
    .limit(1);
  return fila ?? null;
}

export async function cerrarSesion(db: Db, token: string | undefined): Promise<void> {
  if (token) await db.delete(sesion).where(eq(sesion.idHash, await sha256Hex(token)));
}
