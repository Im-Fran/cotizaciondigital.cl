import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import { upsertUsuario } from "../server/auth/usuario";
import {
  ErrorCatalogo,
  actualizarContacto,
  archivarContacto,
  crearContacto,
  importarContactos,
  listarContactos,
  obtenerContacto,
} from "../server/catalogo/contactos";
import {
  actualizarProducto,
  crearProducto,
  listarCategorias,
  listarProductos,
} from "../server/catalogo/productos";
import { crearNegocio } from "../server/negocios/service";
import { parsearCsv, sugerirMapeo } from "../shared/csv";
import { crearNegocioSchema } from "../shared/schemas/negocio";
import { contactoSchema, productoSchema } from "../shared/schemas/catalogo";
import { puedeEditar } from "../shared/roles";

const db = dbD1(env.DB);

async function negocioNuevo(n: number, rut: string) {
  const u = await upsertUsuario(db, {
    sub: `cat${n}`,
    nombre: `U${n}`,
    correo: `u${n}@x.cl`,
    avatarUrl: null,
  });
  const datos = crearNegocioSchema.parse({ nombre: `Negocio ${n}`, rut });
  return (await crearNegocio(db, u, { ...datos, id: crypto.randomUUID() })).id;
}
const contacto = (extra: Record<string, unknown> = {}) =>
  contactoSchema.parse({ nombre: "Constructora Peñalolén", ...extra });
const producto = (extra: Record<string, unknown> = {}) =>
  productoSchema.parse({
    nombre: "Pan de molde",
    unidad: "Por unidad",
    precioNeto: 1250,
    ...extra,
  });

describe("schema de contacto", () => {
  it("normaliza RUT, correo, teléfono y copias", () => {
    const c = contactoSchema.parse({
      nombre: "Ana Pérez",
      rut: "76.123.456-0",
      correo: " ANA@Ejemplo.CL ",
      telefono: "9 1234 5678",
      correosCopia: "a@x.cl; B@x.cl a@x.cl",
    });
    expect(c).toMatchObject({
      rut: "76123456-0",
      correo: "ana@ejemplo.cl",
      telefono: "+56912345678",
      correosCopia: ["a@x.cl", "b@x.cl"],
    });
  });
  it("convierte vacíos en null y rechaza datos chilenos inválidos con mensajes útiles", () => {
    expect(
      contactoSchema.parse({ nombre: "Ana", rut: "", correo: "", telefono: "" }),
    ).toMatchObject({ rut: null, correo: null, telefono: null });
    const r = contactoSchema.safeParse({
      nombre: "Ana",
      rut: "76.123.456-7",
      correo: "ana@",
      telefono: "812345678",
      correosCopia: "x",
    });
    const mensajes = r.success ? [] : r.error.issues.map((i) => i.message);
    expect(mensajes).toEqual(
      expect.arrayContaining([
        expect.stringContaining("RUT"),
        expect.stringContaining("correo"),
        expect.stringContaining("código de área"),
        expect.stringContaining("no son válidos"),
      ]),
    );
  });
  it("limita las copias a 5", () => {
    const seis = Array.from({ length: 6 }, (_, i) => `c${i}@x.cl`);
    expect(contactoSchema.safeParse({ nombre: "Ana", correosCopia: seis }).success).toBe(false);
  });
});

describe("schema de producto", () => {
  it("acepta un producto válido y normaliza el código", () => {
    expect(producto({ sku: "pan-001", categoria: " Panes " })).toMatchObject({
      sku: "PAN-001",
      categoria: "Panes",
      activo: true,
    });
  });
  it("rechaza precios con decimales o negativos y códigos raros", () => {
    expect(productoSchema.safeParse({ nombre: "X1", unidad: "u", precioNeto: 10.5 }).success).toBe(
      false,
    );
    expect(productoSchema.safeParse({ nombre: "X1", unidad: "u", precioNeto: -1 }).success).toBe(
      false,
    );
    expect(
      productoSchema.safeParse({ nombre: "X1", unidad: "u", precioNeto: 1, sku: "a b!" }).success,
    ).toBe(false);
  });
});

describe("contactos", () => {
  it("crea, lee, edita y archiva dentro del negocio", async () => {
    const neg = await negocioNuevo(1, "76.123.456-0");
    const id = await crearContacto(db, neg, contacto({ rut: "11.111.111-1" }));
    expect((await obtenerContacto(db, neg, id))?.nombre).toBe("Constructora Peñalolén");
    expect(await actualizarContacto(db, neg, id, contacto({ nombre: "Nuevo nombre" }))).toBe(true);
    expect((await listarContactos(db, neg)).map((c) => c.nombre)).toEqual(["Nuevo nombre"]);
    await archivarContacto(db, neg, id, true);
    expect(await listarContactos(db, neg)).toEqual([]);
    expect(await listarContactos(db, neg, { archivados: true })).toHaveLength(1);
  });

  it("aísla negocios: no ve, edita ni archiva contactos de otro negocio", async () => {
    const a = await negocioNuevo(2, "77.123.456-9");
    const b = await negocioNuevo(3, "12.345.678-5");
    const idDeA = await crearContacto(db, a, contacto());
    expect(await listarContactos(db, b)).toEqual([]);
    expect(await obtenerContacto(db, b, idDeA)).toBeNull();
    expect(await actualizarContacto(db, b, idDeA, contacto({ nombre: "Robado" }))).toBe(false);
    expect(await archivarContacto(db, b, idDeA, true)).toBe(false);
    expect((await obtenerContacto(db, a, idDeA))?.nombre).toBe("Constructora Peñalolén");
  });

  it("no repite el RUT dentro de un negocio, pero sí entre negocios y sin RUT", async () => {
    const a = await negocioNuevo(4, "9.999.999-3");
    const b = await negocioNuevo(5, "10.000.013-K");
    await crearContacto(db, a, contacto({ rut: "76.123.456-0" }));
    await expect(crearContacto(db, a, contacto({ rut: "76123456-0" }))).rejects.toBeInstanceOf(
      ErrorCatalogo,
    );
    await crearContacto(db, b, contacto({ rut: "76.123.456-0" }));
    await crearContacto(db, a, contacto());
    await crearContacto(db, a, contacto());
  });

  it("importa lo válido e informa cada fila mala sin detener el resto", async () => {
    const neg = await negocioNuevo(6, "11.111.111-1");
    const r = await importarContactos(db, neg, [
      { nombre: "Uno", correo: "uno@x.cl" },
      { nombre: "", correo: "sin-nombre@x.cl" },
      { nombre: "Tres", rut: "76.123.456-7" },
      { nombre: "Cuatro", rut: "76.123.456-0" },
      { nombre: "Cinco", rut: "76.123.456-0" },
    ]);
    expect(r.creados).toBe(2);
    expect(r.errores.map((e) => e.fila)).toEqual([2, 3, 5]);
    expect(r.errores[2]?.mensaje).toContain("RUT");
  });
});

describe("productos", () => {
  it("crea, edita, desactiva y lista categorías sin repetir", async () => {
    const neg = await negocioNuevo(7, "22.222.222-2");
    const id = await crearProducto(db, neg, producto({ sku: "PAN-001", categoria: "Panes" }));
    await crearProducto(db, neg, producto({ nombre: "Torta", categoria: "Pasteles" }));
    await crearProducto(db, neg, producto({ nombre: "Marraqueta", categoria: "Panes" }));
    expect(await listarCategorias(db, neg)).toEqual(["Panes", "Pasteles"]);
    expect(
      await actualizarProducto(
        db,
        neg,
        id,
        producto({ sku: "PAN-001", precioNeto: 1500, activo: false }),
      ),
    ).toBe(true);
    expect((await listarProductos(db, neg)).map((p) => p.nombre)).toEqual(["Marraqueta", "Torta"]);
    expect((await listarProductos(db, neg, { inactivos: true }))[0]).toMatchObject({
      precioNeto: 1500,
      usos: 0,
    });
  });

  it("el código es único por negocio", async () => {
    const a = await negocioNuevo(8, "33.333.333-3");
    const b = await negocioNuevo(9, "44.444.444-4");
    await crearProducto(db, a, producto({ sku: "X-1" }));
    await expect(crearProducto(db, a, producto({ sku: "x-1" }))).rejects.toBeInstanceOf(
      ErrorCatalogo,
    );
    await crearProducto(db, b, producto({ sku: "X-1" }));
    await crearProducto(db, a, producto());
    await crearProducto(db, a, producto());
  });

  it("aísla negocios", async () => {
    const a = await negocioNuevo(10, "55.555.555-5");
    const b = await negocioNuevo(11, "66.666.666-6");
    const id = await crearProducto(db, a, producto());
    expect(await listarProductos(db, b)).toEqual([]);
    expect(await actualizarProducto(db, b, id, producto({ nombre: "Robado" }))).toBe(false);
    expect(await listarCategorias(db, b)).toEqual([]);
  });
});

describe("roles", () => {
  it("administrador y emisor escriben; solo lectura no", () => {
    expect(puedeEditar(["administrador"])).toBe(true);
    expect(puedeEditar(["emisor"])).toBe(true);
    expect(puedeEditar(["solo_lectura"])).toBe(false);
    expect(puedeEditar(["solo_lectura", "emisor"])).toBe(true);
    expect(puedeEditar([])).toBe(false);
  });
});

describe("CSV", () => {
  it("lee comillas, comas internas, saltos de línea y BOM", () => {
    const t = parsearCsv('﻿Nombre,Correo\n"Pérez, Ana",ana@x.cl\n"Línea\nmúltiple","b@x.cl"\n\n');
    expect(t.encabezados).toEqual(["Nombre", "Correo"]);
    expect(t.filas).toEqual([
      ["Pérez, Ana", "ana@x.cl"],
      ["Línea\nmúltiple", "b@x.cl"],
    ]);
  });
  it("detecta punto y coma (Excel en español) y comillas escapadas", () => {
    expect(parsearCsv('a;b\n"di ""hola""";2\r\n').filas).toEqual([['di "hola"', "2"]]);
  });
  it("sugiere el mapeo de columnas por sinónimos y no repite campos", () => {
    expect(sugerirMapeo(["Razón Social", "RUT", "E-mail", "Celular", "Fono", "Otra"])).toEqual([
      "nombre",
      "rut",
      "correo",
      "telefono",
      null,
      null,
    ]);
  });
});
