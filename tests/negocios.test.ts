import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import {
  ErrorNegocio,
  crearNegocio,
  listarNegociosDeUsuario,
  obtenerMembresia,
} from "../server/negocios/service";
import { upsertUsuario } from "../server/auth/usuario";
import { crearNegocioSchema } from "../shared/schemas/negocio";
import { slugify } from "../shared/slug";

const db = dbD1(env.DB);
const nuevo = (nombre: string, rut: string) => ({
  ...crearNegocioSchema.parse({ nombre, rut }),
  id: crypto.randomUUID(),
});
const usuario = (n: number) =>
  upsertUsuario(db, { sub: `s${n}`, nombre: `U${n}`, correo: `u${n}@x.cl`, avatarUrl: null });

describe("schema de negocio", () => {
  it("normaliza el RUT y valida el dígito verificador", () => {
    expect(crearNegocioSchema.parse({ nombre: "Los Aromos", rut: "76.123.456-0" }).rut).toBe(
      "76123456-0",
    );
    expect(
      crearNegocioSchema.safeParse({ nombre: "Los Aromos", rut: "76.123.456-7" }).success,
    ).toBe(false);
    expect(crearNegocioSchema.safeParse({ nombre: "A", rut: "76.123.456-0" }).success).toBe(false);
  });
});

describe("slug", () => {
  it("quita tildes y símbolos", () => {
    expect(slugify("Panadería  Los Aromos!")).toBe("panaderia-los-aromos");
    expect(slugify("¡¡¡")).toBe("negocio");
  });
});

describe("negocios", () => {
  it("crea el negocio con el usuario como administrador y emisor", async () => {
    const u = await usuario(1);
    const n = await crearNegocio(db, u, nuevo("Panadería Los Aromos", "76.123.456-0"));
    expect(n.slug).toBe("panaderia-los-aromos");
    const m = await obtenerMembresia(db, u, n.slug);
    expect(m?.roles).toEqual(["administrador", "emisor"]);
  });

  it("rechaza un RUT duplicado, aunque venga con otro formato", async () => {
    const u = await usuario(2);
    await crearNegocio(db, u, nuevo("Uno", "11.111.111-1"));
    await expect(crearNegocio(db, u, nuevo("Dos", "11111111-1"))).rejects.toBeInstanceOf(
      ErrorNegocio,
    );
  });

  it("agrega sufijo al slug cuando el nombre se repite", async () => {
    const u = await usuario(3);
    const a = await crearNegocio(db, u, nuevo("Café Central", "10.000.013-K"));
    const b = await crearNegocio(db, u, nuevo("Café Central", "77.123.456-9"));
    expect([a.slug, b.slug]).toEqual(["cafe-central", "cafe-central-2"]);
  });

  it("aísla negocios: un usuario no ve ni accede al negocio de otro", async () => {
    const ana = await usuario(4);
    const beto = await usuario(5);
    const n = await crearNegocio(db, ana, nuevo("Solo de Ana", "12.345.678-5"));
    expect(await obtenerMembresia(db, beto, n.slug)).toBeNull();
    expect(await listarNegociosDeUsuario(db, beto)).toEqual([]);
    expect((await listarNegociosDeUsuario(db, ana)).map((x) => x.slug)).toEqual(["solo-de-ana"]);
  });

  it("un miembro invitado (no activo) no tiene acceso", async () => {
    const ana = await usuario(6);
    const beto = await usuario(7);
    const n = await crearNegocio(db, ana, nuevo("Con invitado", "9.999.999-3"));
    await env.DB.prepare(
      "INSERT INTO miembro (id, negocio_id, usuario_id, roles, estado) VALUES (?, ?, ?, '[\"emisor\"]', 'invitado')",
    )
      .bind(crypto.randomUUID(), n.id, beto)
      .run();
    expect(await obtenerMembresia(db, beto, n.slug)).toBeNull();
  });
});
