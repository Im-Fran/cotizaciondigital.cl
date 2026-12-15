import { eq } from "drizzle-orm";
import type { Db } from "../../database/drizzle/db";
import { usuario } from "../../database/drizzle/schema/usuarios";
import type { PerfilSso } from "./oidc";

/** Crea el usuario local al primer ingreso y refresca nombre, correo y foto en los siguientes. */
export async function upsertUsuario(db: Db, perfil: PerfilSso): Promise<string> {
  const [existente] = await db
    .select({ id: usuario.id })
    .from(usuario)
    .where(eq(usuario.subSso, perfil.sub))
    .limit(1);
  if (existente) {
    await db
      .update(usuario)
      .set({ nombre: perfil.nombre, correo: perfil.correo, avatarUrl: perfil.avatarUrl })
      .where(eq(usuario.id, existente.id));
    return existente.id;
  }
  const id = crypto.randomUUID();
  await db.insert(usuario).values({
    id,
    subSso: perfil.sub,
    nombre: perfil.nombre,
    correo: perfil.correo,
    avatarUrl: perfil.avatarUrl,
  });
  return id;
}
