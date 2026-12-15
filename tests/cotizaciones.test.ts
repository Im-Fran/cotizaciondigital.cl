import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import { upsertUsuario } from "../server/auth/usuario";
import { crearContacto } from "../server/catalogo/contactos";
import { crearProducto } from "../server/catalogo/productos";
import {
  ErrorCotizacion,
  anularCotizacion,
  crearBorrador,
  crearNuevaVersion,
  guardarBorrador,
  listarCotizaciones,
  obtenerCotizacion,
} from "../server/cotizaciones/service";
import { crearNegocio } from "../server/negocios/service";
import { contactoSchema, productoSchema } from "../shared/schemas/catalogo";
import { guardarCotizacionSchema } from "../shared/schemas/cotizacion";
import { crearNegocioSchema } from "../shared/schemas/negocio";

const db = dbD1(env.DB);

async function negocioConUsuario(n: number, rut: string) {
  const usuario = await upsertUsuario(db, {
    sub: `cot${n}`,
    nombre: `U${n}`,
    correo: `u${n}@x.cl`,
    avatarUrl: null,
  });
  const datos = crearNegocioSchema.parse({ nombre: `Negocio ${n}`, rut });
  const neg = await crearNegocio(db, usuario, { ...datos, id: crypto.randomUUID() });
  return { negocioId: neg.id, usuario };
}

const guardar = (extra: Record<string, unknown> = {}) =>
  guardarCotizacionSchema.parse({
    contactoId: null,
    validezDias: 15,
    descuentoPct: 0,
    condiciones: null,
    lineas: [],
    ...extra,
  });
const linea = (extra: Record<string, unknown> = {}) => ({
  productoId: null,
  nombre: "Pan",
  unidad: "Por unidad",
  cantidad: 2,
  precioNeto: 1000,
  ...extra,
});
/** Fuerza un estado como lo haría el envío o la respuesta del cliente (fase 5). */
const forzar = (
  id: string,
  estado: string,
  extra: { validaHasta?: number; respondidaEn?: number } = {},
) =>
  env.DB.prepare(
    "UPDATE cotizacion SET estado = ?, valida_hasta = ?, respondida_en = ? WHERE id = ?",
  )
    .bind(estado, extra.validaHasta ?? null, extra.respondidaEn ?? null, id)
    .run();
const enDias = (n: number) => Math.floor(Date.now() / 1000) + n * 86_400;

describe("folio y código", () => {
  it("entrega folios correlativos sin duplicados aunque se pidan a la vez", async () => {
    const { negocioId, usuario } = await negocioConUsuario(1, "76.123.456-0");
    const ids = await Promise.all(
      Array.from({ length: 12 }, () => crearBorrador(db, negocioId, usuario)),
    );
    const filas = await Promise.all(ids.map((id) => obtenerCotizacion(db, negocioId, id)));
    const folios = filas.map((f) => f!.folio).sort((a, b) => a - b);
    expect(folios).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(new Set(filas.map((f) => f!.codigo)).size).toBe(12);
    const [{ s }] = await env.DB.prepare("SELECT siguiente_folio AS s FROM negocio WHERE id = ?")
      .bind(negocioId)
      .all<{ s: number }>()
      .then((r) => r.results);
    expect(s).toBe(13);
  });

  it("cada negocio lleva su propia numeración y el código usa el formato por defecto", async () => {
    const a = await negocioConUsuario(2, "77.123.456-9");
    const b = await negocioConUsuario(3, "12.345.678-5");
    const ca = (await obtenerCotizacion(
      db,
      a.negocioId,
      await crearBorrador(db, a.negocioId, a.usuario),
    ))!;
    const cb = (await obtenerCotizacion(
      db,
      b.negocioId,
      await crearBorrador(db, b.negocioId, b.usuario),
    ))!;
    expect([ca.folio, cb.folio]).toEqual([1, 1]);
    expect(ca.codigo).toMatch(/^N° 0001-\d{8}-[A-Z2-9]{4}$/);
    expect(ca.estado).toBe("borrador");
  });

  it("copia los ajustes del negocio al crear (validez, impuesto, condiciones)", async () => {
    const { negocioId, usuario } = await negocioConUsuario(4, "9.999.999-3");
    await env.DB.prepare(
      "UPDATE negocio SET validez_dias_def = 30, impuesto_modo = 'exento', condiciones_def = 'Pago a 30 días' WHERE id = ?",
    )
      .bind(negocioId)
      .run();
    const c = (await obtenerCotizacion(
      db,
      negocioId,
      await crearBorrador(db, negocioId, usuario),
    ))!;
    expect([c.validezDias, c.impuestoModo, c.condiciones]).toEqual([
      30,
      "exento",
      "Pago a 30 días",
    ]);
  });

  it("puede partir con un producto del catálogo copiado como primera línea", async () => {
    const { negocioId, usuario } = await negocioConUsuario(5, "10.000.013-K");
    const productoId = await crearProducto(
      db,
      negocioId,
      productoSchema.parse({ nombre: "Marraqueta", unidad: "Por unidad", precioNeto: 250 }),
    );
    const c = (await obtenerCotizacion(
      db,
      negocioId,
      await crearBorrador(db, negocioId, usuario, { productoId }),
    ))!;
    expect(c.lineas).toMatchObject([
      { productoId, nombre: "Marraqueta", cantidad: 1, precioNeto: 250 },
    ]);
    expect(c.total).toBe(298); // 250 + 19 % (47,5 → 48)
  });
});

describe("guardar un borrador", () => {
  it("recalcula los totales en el servidor y reemplaza las líneas", async () => {
    const { negocioId, usuario } = await negocioConUsuario(6, "11.111.111-1");
    const id = await crearBorrador(db, negocioId, usuario);
    const c = await guardarBorrador(
      db,
      negocioId,
      id,
      guardar({
        descuentoPct: 10,
        lineas: [linea(), linea({ nombre: "Torta", precioNeto: 5000, cantidad: 1 })],
      }),
    );
    expect(c).toMatchObject({ neto: 7000, descuento: 700, iva: 1197, total: 7497 });
    expect(c.lineas.map((l) => l.nombre)).toEqual(["Pan", "Torta"]);
    const c2 = await guardarBorrador(
      db,
      negocioId,
      id,
      guardar({ lineas: [linea({ nombre: "Solo una" })] }),
    );
    expect(c2.lineas.map((l) => l.nombre)).toEqual(["Solo una"]);
  });

  it("rechaza un contacto o un producto de otro negocio", async () => {
    const a = await negocioConUsuario(7, "22.222.222-2");
    const b = await negocioConUsuario(8, "33.333.333-3");
    const contactoDeB = await crearContacto(
      db,
      b.negocioId,
      contactoSchema.parse({ nombre: "Cliente de B" }),
    );
    const productoDeB = await crearProducto(
      db,
      b.negocioId,
      productoSchema.parse({ nombre: "Prod de B", unidad: "u", precioNeto: 10 }),
    );
    const id = await crearBorrador(db, a.negocioId, a.usuario);
    await expect(
      guardarBorrador(db, a.negocioId, id, guardar({ contactoId: contactoDeB })),
    ).rejects.toMatchObject({ codigo: "CONTACTO_INVALIDO" });
    await expect(
      guardarBorrador(
        db,
        a.negocioId,
        id,
        guardar({ lineas: [linea({ productoId: productoDeB })] }),
      ),
    ).rejects.toMatchObject({ codigo: "PRODUCTO_INVALIDO" });
    await expect(
      crearBorrador(db, a.negocioId, a.usuario, { contactoId: contactoDeB }),
    ).rejects.toBeInstanceOf(ErrorCotizacion);
  });

  it("no edita una cotización que ya no es borrador", async () => {
    const { negocioId, usuario } = await negocioConUsuario(9, "44.444.444-4");
    const id = await crearBorrador(db, negocioId, usuario);
    await forzar(id, "enviada", { validaHasta: enDias(5) });
    await expect(guardarBorrador(db, negocioId, id, guardar())).rejects.toMatchObject({
      codigo: "NO_EDITABLE",
    });
  });

  it("valida el esquema: validez, descuento y cantidades", () => {
    expect(guardarCotizacionSchema.safeParse({ ...guardar(), validezDias: 10 }).success).toBe(
      false,
    );
    expect(guardarCotizacionSchema.safeParse({ ...guardar(), descuentoPct: 101 }).success).toBe(
      false,
    );
    expect(
      guardarCotizacionSchema.safeParse({ ...guardar(), lineas: [linea({ cantidad: 0 })] }).success,
    ).toBe(false);
    expect(
      guardarCotizacionSchema.safeParse({ ...guardar(), lineas: [linea({ precioNeto: 1.5 })] })
        .success,
    ).toBe(false);
    expect(guardarCotizacionSchema.safeParse({ ...guardar(), descuentoPct: 12 }).success).toBe(
      true,
    ); // descuento libre
  });
});

describe("aislamiento entre negocios", () => {
  it("un negocio no ve, edita, versiona ni anula cotizaciones de otro", async () => {
    const a = await negocioConUsuario(10, "55.555.555-5");
    const b = await negocioConUsuario(11, "66.666.666-6");
    const idA = await crearBorrador(db, a.negocioId, a.usuario);
    expect(await obtenerCotizacion(db, b.negocioId, idA)).toBeNull();
    expect((await listarCotizaciones(db, b.negocioId)).filas).toEqual([]);
    await expect(guardarBorrador(db, b.negocioId, idA, guardar())).rejects.toMatchObject({
      codigo: "NO_ENCONTRADA",
    });
    await expect(anularCotizacion(db, b.negocioId, idA)).rejects.toMatchObject({
      codigo: "NO_ENCONTRADA",
    });
    await forzar(idA, "enviada", { validaHasta: enDias(5) });
    await expect(crearNuevaVersion(db, b.negocioId, idA, b.usuario)).rejects.toMatchObject({
      codigo: "NO_ENCONTRADA",
    });
    expect((await obtenerCotizacion(db, a.negocioId, idA))?.estado).toBe("enviada");
  });
});

describe("versiones y anulación", () => {
  it("editar una enviada crea la versión 2 con el mismo folio y deja la anterior desactualizada", async () => {
    const { negocioId, usuario } = await negocioConUsuario(12, "77.777.777-7");
    const id = await crearBorrador(db, negocioId, usuario);
    await guardarBorrador(db, negocioId, id, guardar({ lineas: [linea()] }));
    await forzar(id, "enviada", { validaHasta: enDias(5) });
    const v1 = (await obtenerCotizacion(db, negocioId, id))!;

    const nuevoId = await crearNuevaVersion(db, negocioId, id, usuario);
    const v2 = (await obtenerCotizacion(db, negocioId, nuevoId))!;
    const anterior = (await obtenerCotizacion(db, negocioId, id))!;
    expect([v2.folio, v2.version, v2.estado]).toEqual([v1.folio, 2, "borrador"]);
    expect(v2.codigo).not.toBe(v1.codigo);
    expect(v2.lineas.map((l) => l.nombre)).toEqual(["Pan"]);
    expect(anterior.reemplazadaPorId).toBe(nuevoId);
    expect(anterior.estado).toBe("enviada"); // conserva su estado: "desactualizada" es una marca, no un estado
    // El listado muestra solo la versión vigente.
    expect((await listarCotizaciones(db, negocioId)).filas.map((f) => f.id)).toEqual([nuevoId]);
    // Y la anterior ya no puede versionarse otra vez ni editarse.
    await expect(crearNuevaVersion(db, negocioId, id, usuario)).rejects.toMatchObject({
      codigo: "NO_VERSIONABLE",
    });
    await expect(guardarBorrador(db, negocioId, id, guardar())).rejects.toMatchObject({
      codigo: "NO_EDITABLE",
    });
  });

  it("una aceptada no se versiona ni un borrador tampoco, pero se anula", async () => {
    const { negocioId, usuario } = await negocioConUsuario(13, "88.888.888-8");
    const id = await crearBorrador(db, negocioId, usuario);
    await expect(crearNuevaVersion(db, negocioId, id, usuario)).rejects.toMatchObject({
      codigo: "NO_VERSIONABLE",
    });
    await forzar(id, "aceptada", { respondidaEn: enDias(-1) });
    await expect(crearNuevaVersion(db, negocioId, id, usuario)).rejects.toMatchObject({
      codigo: "NO_VERSIONABLE",
    });
    await anularCotizacion(db, negocioId, id);
    expect((await obtenerCotizacion(db, negocioId, id))?.estado).toBe("anulada");
    await expect(anularCotizacion(db, negocioId, id)).rejects.toMatchObject({
      codigo: "NO_ANULABLE",
    });
  });

  it("una enviada vencida se puede versionar", async () => {
    const { negocioId, usuario } = await negocioConUsuario(14, "99.999.999-9");
    const id = await crearBorrador(db, negocioId, usuario);
    await forzar(id, "enviada", { validaHasta: enDias(-2) });
    expect((await obtenerCotizacion(db, negocioId, id))?.estadoVisible).toBe("vencida");
    await expect(crearNuevaVersion(db, negocioId, id, usuario)).resolves.toBeTypeOf("string");
  });
});

describe("listado, filtros e indicadores", () => {
  it("filtra por estado (con vencida derivada), busca y pagina de a 25", async () => {
    const { negocioId, usuario } = await negocioConUsuario(15, "11.222.333-9");
    const cliente = await crearContacto(
      db,
      negocioId,
      contactoSchema.parse({ nombre: "Constructora Peñalolén" }),
    );
    const ids: string[] = [];
    for (let i = 0; i < 30; i++)
      ids.push(
        await crearBorrador(db, negocioId, usuario, { contactoId: i === 0 ? cliente : null }),
      );
    await forzar(ids[1]!, "enviada", { validaHasta: enDias(3) });
    await forzar(ids[2]!, "enviada", { validaHasta: enDias(-3) }); // vencida por fecha
    await forzar(ids[3]!, "aceptada", { respondidaEn: enDias(-1) });
    await forzar(ids[4]!, "rechazada", { respondidaEn: enDias(-2) });

    const todas = await listarCotizaciones(db, negocioId);
    expect(todas.conteos).toEqual({
      todas: 30,
      borrador: 26,
      enviada: 1,
      aceptada: 1,
      rechazada: 1,
      vencida: 1,
      anulada: 0,
    });
    expect(todas.filas[0]!.lineas).toBe(0);
    expect([todas.total, todas.filas.length, todas.porPagina]).toEqual([30, 25, 25]);
    expect((await listarCotizaciones(db, negocioId, { pagina: 2 })).filas).toHaveLength(5);
    expect(
      (await listarCotizaciones(db, negocioId, { estado: "enviada" })).filas.map((f) => f.id),
    ).toEqual([ids[1]]);
    expect(
      (await listarCotizaciones(db, negocioId, { estado: "vencida" })).filas.map((f) => f.id),
    ).toEqual([ids[2]]);
    expect((await listarCotizaciones(db, negocioId, { estado: "aceptada" })).total).toBe(1);
    expect((await listarCotizaciones(db, negocioId, { estado: "borrador" })).total).toBe(26);

    // Búsqueda por cliente, por folio y por código.
    expect(
      (await listarCotizaciones(db, negocioId, { q: "peñalolén" })).filas.map((f) => f.id),
    ).toEqual([ids[0]]);
    expect((await listarCotizaciones(db, negocioId, { q: "0005" })).filas.map((f) => f.id)).toEqual(
      [ids[4]],
    );
    const codigo = (await obtenerCotizacion(db, negocioId, ids[7]!))!.codigo;
    expect((await listarCotizaciones(db, negocioId, { q: codigo })).filas.map((f) => f.id)).toEqual(
      [ids[7]],
    );
    // `%` y `_` en la búsqueda son texto, no comodines.
    expect((await listarCotizaciones(db, negocioId, { q: "%" })).total).toBe(0);
  });

  it("entrega los indicadores sobre todo el negocio", async () => {
    const { negocioId, usuario } = await negocioConUsuario(16, "12.121.212-9");
    const nueva = async (
      total: number,
      estado: string,
      extra: { validaHasta?: number; respondidaEn?: number },
    ) => {
      const id = await crearBorrador(db, negocioId, usuario);
      await guardarBorrador(
        db,
        negocioId,
        id,
        guardar({ lineas: [linea({ cantidad: 1, precioNeto: total })] }),
      );
      await forzar(id, estado, extra);
    };
    await nueva(1000, "enviada", { validaHasta: enDias(2) });
    await nueva(2000, "enviada", { validaHasta: enDias(20) });
    await nueva(5000, "aceptada", { respondidaEn: enDias(0) });
    await nueva(900, "rechazada", { respondidaEn: enDias(-1) });
    const { indicadores } = await listarCotizaciones(db, negocioId);
    expect(indicadores.esperando).toEqual({ cantidad: 2, monto: 3570 }); // 1190 + 2380
    expect(indicadores.venceSemana.cantidad).toBe(1);
    expect(indicadores.tasaAceptacion).toBe(50);
  });
});

describe("estadísticas del catálogo", () => {
  it("cuenta lo cotizado por contacto y los usos de cada producto, sin borradores, anuladas ni versiones viejas", async () => {
    const { listarContactos } = await import("../server/catalogo/contactos");
    const { listarProductos } = await import("../server/catalogo/productos");
    const { negocioId, usuario } = await negocioConUsuario(17, "13.131.313-6");
    const cliente = await crearContacto(db, negocioId, contactoSchema.parse({ nombre: "Cliente" }));
    const prod = await crearProducto(
      db,
      negocioId,
      productoSchema.parse({ nombre: "Pan", unidad: "u", precioNeto: 1000 }),
    );

    const nueva = async (
      estado: string,
      extra: { validaHasta?: number; respondidaEn?: number } = {},
    ) => {
      const id = await crearBorrador(db, negocioId, usuario, { contactoId: cliente });
      await guardarBorrador(
        db,
        negocioId,
        id,
        guardar({
          contactoId: cliente,
          lineas: [linea({ productoId: prod, cantidad: 1, precioNeto: 1000 })],
        }),
      );
      if (estado !== "borrador") await forzar(id, estado, extra);
      return id;
    };
    await nueva("borrador"); // no cuenta como cotizado, sí usa el producto
    await nueva("aceptada", { respondidaEn: enDias(-1) });
    await nueva("enviada", { validaHasta: enDias(5) });
    const anulada = await nueva("enviada", { validaHasta: enDias(5) });
    await anularCotizacion(db, negocioId, anulada);
    const vieja = await nueva("enviada", { validaHasta: enDias(5) });
    await crearNuevaVersion(db, negocioId, vieja, usuario); // la vieja queda desactualizada; la versión 2 es borrador

    const [c] = await listarContactos(db, negocioId);
    expect(c!.stats).toEqual({ cotizado: 2 * 1190, cotizaciones: 2, aceptadas: 1 });
    const [p] = await listarProductos(db, negocioId);
    // borrador + aceptada + enviada + (versión 2 borrador); la anulada y la desactualizada no cuentan.
    expect(p!.usos).toBe(4);
  });
});
