import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import { upsertUsuario } from "../server/auth/usuario";
import { crearContacto } from "../server/catalogo/contactos";
import { enviarCotizacion } from "../server/cotizaciones/envio";
import { avisarRespuesta, enviarRecordatorios } from "../server/cotizaciones/notificar";
import {
  ErrorPublico,
  obtenerVistaPublica,
  registrarApertura,
  responder,
} from "../server/cotizaciones/publica";
import {
  ErrorCotizacion,
  anularCotizacion,
  crearBorrador,
  crearNuevaVersion,
  guardarBorrador,
  obtenerCotizacion,
} from "../server/cotizaciones/service";
import { destinoPermitido, enviarCorreo, type EntornoCorreo } from "../server/correo/enviar";
import { superaLimite } from "../server/limite";
import { crearNegocio } from "../server/negocios/service";
import { avisoDeHoy, leerAvisos } from "../shared/recordatorios";
import { contactoSchema } from "../shared/schemas/catalogo";
import { guardarCotizacionSchema } from "../shared/schemas/cotizacion";
import { crearNegocioSchema } from "../shared/schemas/negocio";
import { aceptarSchema, rechazarSchema } from "../shared/schemas/respuesta";

const db = dbD1(env.DB);

/** RUT con dígito verificador válido (módulo 11) a partir de un cuerpo numérico. */
function rut(cuerpo: number): string {
  let suma = 0;
  let f = 2;
  for (const d of String(cuerpo).split("").reverse()) {
    suma += Number(d) * f;
    f = f === 7 ? 2 : f + 1;
  }
  const r = 11 - (suma % 11);
  return `${cuerpo}-${r === 11 ? "0" : r === 10 ? "K" : r}`;
}
const huella = { ip: "1.2.3.4", userAgent: "vitest" };

async function negocioConUsuario(n: number, rut: string) {
  const usuario = await upsertUsuario(db, {
    sub: `env${n}`,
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
    lineas: [
      { productoId: null, nombre: "Pan", unidad: "Por unidad", cantidad: 2, precioNeto: 1000 },
    ],
    ...extra,
  });

/** Un borrador listo para enviar: con contacto con correo y una línea. */
async function borradorListo(n: number, rut: string) {
  const base = await negocioConUsuario(n, rut);
  const contactoId = await crearContacto(
    db,
    base.negocioId,
    contactoSchema.parse({ nombre: "Cliente", nombreAtencion: "Ana", correo: "ana@cliente.cl" }),
  );
  const id = await crearBorrador(db, base.negocioId, base.usuario, { contactoId });
  await guardarBorrador(db, base.negocioId, id, guardar({ contactoId }));
  return { ...base, id, contactoId };
}

describe("enviar una cotización", () => {
  it("congela montos, fija la validez, genera un token de ≥128 bits y pasa a enviada", async () => {
    const { negocioId, id } = await borradorListo(1, rut(70000001));
    const ahora = new Date("2026-12-18T15:00:00Z");
    const envio = await enviarCotizacion(db, negocioId, id, ahora);
    expect(envio.token).toMatch(/^[A-Za-z0-9_-]{32}$/); // 24 bytes = 192 bits en base64url
    expect(envio.total).toBe(2380); // 2 × 1000 + IVA 19 %
    const c = (await obtenerCotizacion(db, negocioId, id, ahora))!;
    expect(c.estado).toBe("enviada");
    expect(c.tokenPublico).toBe(envio.token);
    expect(c.enviadaEn).toEqual(ahora);
    expect(c.validaHasta!.getTime()).toBeGreaterThan(ahora.getTime() + 14 * 86_400_000);
    const ev = await env.DB.prepare("SELECT tipo FROM evento_cotizacion WHERE cotizacion_id = ?")
      .bind(id)
      .all<{ tipo: string }>();
    expect(ev.results.map((e) => e.tipo)).toContain("enviada");
  });

  it("no envía sin contacto con correo ni sin líneas, y solo una vez", async () => {
    const { negocioId, usuario } = await negocioConUsuario(2, rut(70000002));
    const sinContacto = await crearBorrador(db, negocioId, usuario);
    await guardarBorrador(db, negocioId, sinContacto, guardar());
    await expect(enviarCotizacion(db, negocioId, sinContacto)).rejects.toMatchObject({
      codigo: "CONTACTO_SIN_CORREO",
    });

    const sinCorreo = await crearContacto(
      db,
      negocioId,
      contactoSchema.parse({ nombre: "Sin correo" }),
    );
    const b = await crearBorrador(db, negocioId, usuario, { contactoId: sinCorreo });
    await guardarBorrador(db, negocioId, b, guardar({ contactoId: sinCorreo }));
    await expect(enviarCotizacion(db, negocioId, b)).rejects.toMatchObject({
      codigo: "CONTACTO_SIN_CORREO",
    });

    const conCorreo = await crearContacto(
      db,
      negocioId,
      contactoSchema.parse({ nombre: "Con correo", correo: "c@x.cl" }),
    );
    const sinLineas = await crearBorrador(db, negocioId, usuario, { contactoId: conCorreo });
    await expect(enviarCotizacion(db, negocioId, sinLineas)).rejects.toMatchObject({
      codigo: "SIN_LINEAS",
    });

    await guardarBorrador(db, negocioId, sinLineas, guardar({ contactoId: conCorreo }));
    await enviarCotizacion(db, negocioId, sinLineas);
    await expect(enviarCotizacion(db, negocioId, sinLineas)).rejects.toBeInstanceOf(
      ErrorCotizacion,
    );
  });

  it("dos envíos simultáneos generan un solo token", async () => {
    const { negocioId, id } = await borradorListo(3, rut(70000003));
    const r = await Promise.allSettled([
      enviarCotizacion(db, negocioId, id),
      enviarCotizacion(db, negocioId, id),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("no envía la cotización de otro negocio", async () => {
    const a = await borradorListo(4, rut(70000004));
    const b = await negocioConUsuario(5, rut(70000005));
    await expect(enviarCotizacion(db, b.negocioId, a.id)).rejects.toMatchObject({
      codigo: "NO_ENCONTRADA",
    });
  });
});

describe("vista pública y respuesta del cliente", () => {
  async function enviada(n: number, rut: string, ahora = new Date()) {
    const base = await borradorListo(n, rut);
    const envio = await enviarCotizacion(db, base.negocioId, base.id, ahora);
    return { ...base, token: envio.token, ahora };
  }

  it("un token inexistente, mal formado o de un borrador no muestra nada", async () => {
    expect(await obtenerVistaPublica(db, "x".repeat(32))).toBeNull();
    expect(await obtenerVistaPublica(db, "corto")).toBeNull();
    const { id } = await borradorListo(6, rut(70000006));
    expect(id).toBeTruthy();
  });

  it("muestra la cotización por su token y registra la apertura con límite", async () => {
    const { token, id, ahora } = await enviada(7, rut(70000007));
    const v = (await obtenerVistaPublica(db, token, ahora))!;
    expect(v.estadoVisible).toBe("enviada");
    expect(v.puedeResponder).toBe(true);
    expect(v.totales.total).toBe(2380);
    expect(v.contacto?.nombreAtencion).toBe("Ana");
    await registrarApertura(db, id, ahora);
    await registrarApertura(db, id, new Date(ahora.getTime() + 60_000));
    const n = await env.DB.prepare(
      "SELECT count(*) AS n FROM evento_cotizacion WHERE cotizacion_id = ? AND tipo = 'abierta'",
    )
      .bind(id)
      .first<{ n: number }>();
    expect(n!.n).toBe(1);
    await registrarApertura(db, id, new Date(ahora.getTime() + 2 * 3_600_000));
    const m = await env.DB.prepare(
      "SELECT count(*) AS n FROM evento_cotizacion WHERE cotizacion_id = ? AND tipo = 'abierta'",
    )
      .bind(id)
      .first<{ n: number }>();
    expect(m!.n).toBe(2);
  });

  it("acepta con el nombre y la orden de compra, y no deja cambiarla después", async () => {
    const { token, negocioId, id, ahora } = await enviada(8, rut(70000008));
    const aviso = await responder(
      db,
      token,
      { tipo: "aceptar", nombre: "Ana Pérez", ordenCompra: "OC-77", acepto: true },
      huella,
      ahora,
    );
    expect(aviso).toMatchObject({ respuesta: "aceptada", nombre: "Ana Pérez" });
    const c = (await obtenerCotizacion(db, negocioId, id, ahora))!;
    expect(c.estado).toBe("aceptada");
    expect(c.respuesta).toMatchObject({ nombre: "Ana Pérez", ordenCompra: "OC-77" });
    const fila = await env.DB.prepare(
      "SELECT respuesta_ip AS ip, respuesta_ua AS ua FROM cotizacion WHERE id = ?",
    )
      .bind(id)
      .first<{ ip: string; ua: string }>();
    expect(fila).toEqual({ ip: "1.2.3.4", ua: "vitest" });
    await expect(
      responder(db, token, { tipo: "rechazar", motivo: "precio", comentario: null }, huella, ahora),
    ).rejects.toMatchObject({ codigo: "NO_RESPONDIBLE" });
  });

  it("rechaza con motivo y permite cambiar la respuesta mientras esté vigente", async () => {
    const { token, negocioId, id, ahora } = await enviada(9, rut(70000009));
    await responder(
      db,
      token,
      { tipo: "rechazar", motivo: "plazos", comentario: "Muy tarde" },
      huella,
      ahora,
    );
    let c = (await obtenerCotizacion(db, negocioId, id, ahora))!;
    expect(c.estado).toBe("rechazada");
    expect(c.respuesta).toMatchObject({ motivo: "plazos", comentario: "Muy tarde" });
    await responder(
      db,
      token,
      { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
      huella,
      ahora,
    );
    c = (await obtenerCotizacion(db, negocioId, id, ahora))!;
    expect(c.estado).toBe("aceptada");
    expect(c.respuesta?.motivo).toBeNull(); // el motivo anterior se borra
  });

  it("no responde una vencida, una anulada ni una desactualizada", async () => {
    const vencida = await enviada(10, rut(70000010), new Date("2026-01-01T12:00:00Z"));
    await expect(
      responder(
        db,
        vencida.token,
        { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
        huella,
        new Date("2026-03-01T12:00:00Z"),
      ),
    ).rejects.toMatchObject({ codigo: "NO_RESPONDIBLE" });
    expect(
      (await obtenerVistaPublica(db, vencida.token, new Date("2026-03-01T12:00:00Z")))!
        .estadoVisible,
    ).toBe("vencida");

    const anulada = await enviada(11, rut(70000011));
    await anularCotizacion(db, anulada.negocioId, anulada.id);
    await expect(
      responder(
        db,
        anulada.token,
        { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
        huella,
      ),
    ).rejects.toBeInstanceOf(ErrorPublico);
    expect(await obtenerVistaPublica(db, anulada.token)).toBeNull();

    const vieja = await enviada(12, rut(70000012));
    const nuevaId = await crearNuevaVersion(db, vieja.negocioId, vieja.id, vieja.usuario);
    await expect(
      responder(
        db,
        vieja.token,
        { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
        huella,
      ),
    ).rejects.toMatchObject({ codigo: "NO_RESPONDIBLE" });
    const v = (await obtenerVistaPublica(db, vieja.token))!;
    expect(v.desactualizada).toBe(true);
    expect(v.puedeResponder).toBe(false);
    expect(v.tokenVigente).toBeNull(); // la nueva versión sigue en borrador
    await guardarBorrador(db, vieja.negocioId, nuevaId, guardar({ contactoId: vieja.contactoId }));
    const envio = await enviarCotizacion(db, vieja.negocioId, nuevaId);
    expect((await obtenerVistaPublica(db, vieja.token))!.tokenVigente).toBe(envio.token);
    const reenviada = await env.DB.prepare(
      "SELECT count(*) AS n FROM evento_cotizacion WHERE cotizacion_id = ? AND tipo = 'reenviada'",
    )
      .bind(nuevaId)
      .first<{ n: number }>();
    expect(reenviada!.n).toBe(1);
  });

  it("dos respuestas simultáneas: solo una se aplica", async () => {
    const { token } = await enviada(13, rut(70000013));
    const r = await Promise.allSettled([
      responder(
        db,
        token,
        { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
        huella,
      ),
      responder(
        db,
        token,
        { tipo: "aceptar", nombre: "Luis", ordenCompra: null, acepto: true },
        huella,
      ),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
});

describe("esquemas de respuesta", () => {
  it("exige nombre y el check de aceptación", () => {
    expect(aceptarSchema.safeParse({ nombre: "", acepto: true }).success).toBe(false);
    expect(aceptarSchema.safeParse({ nombre: "Ana", acepto: false }).success).toBe(false);
    expect(aceptarSchema.safeParse({ nombre: "Ana", acepto: true }).success).toBe(true);
  });
  it("solo admite los motivos de rechazo conocidos", () => {
    expect(rechazarSchema.safeParse({ motivo: "otro" }).success).toBe(true);
    expect(rechazarSchema.safeParse({ motivo: "malo" }).success).toBe(false);
  });
});

describe("recordatorios", () => {
  const enviadaEn = new Date("2026-12-01T15:00:00Z"); // 12:00 en Santiago
  const validaHasta = new Date("2026-12-16T02:59:59Z"); // fin del 15 en Santiago (validez de 15 días)
  const activos = [7, 5, 3, 1];

  it("avisa solo el día exacto, y no antes del día siguiente al envío", () => {
    const ahora = (iso: string) => new Date(iso);
    expect(avisoDeHoy({ enviadaEn, validaHasta, activos }, ahora("2026-12-08T12:00:00Z"))).toBe(7);
    expect(avisoDeHoy({ enviadaEn, validaHasta, activos }, ahora("2026-12-10T12:00:00Z"))).toBe(5);
    expect(
      avisoDeHoy({ enviadaEn, validaHasta, activos }, ahora("2026-12-09T12:00:00Z")),
    ).toBeNull();
    expect(avisoDeHoy({ enviadaEn, validaHasta, activos }, ahora("2026-12-14T12:00:00Z"))).toBe(1);
    // Validez de 7 días enviada hoy: el aviso de 7 cae hoy mismo y se omite.
    const corta = {
      enviadaEn: new Date("2026-12-08T12:00:00Z"),
      validaHasta: new Date("2026-12-16T02:59:59Z"),
      activos,
    };
    expect(avisoDeHoy(corta, new Date("2026-12-08T13:00:00Z"))).toBeNull();
    expect(avisoDeHoy(corta, new Date("2026-12-10T12:00:00Z"))).toBe(5);
  });

  it("respeta los avisos que el negocio apagó", () => {
    expect(
      avisoDeHoy({ enviadaEn, validaHasta, activos: [3] }, new Date("2026-12-08T12:00:00Z")),
    ).toBeNull();
    expect(leerAvisos("[7,2,1]")).toEqual([7, 1]);
    expect(leerAvisos("basura")).toEqual([]);
  });

  it("manda el aviso del día a cotizaciones vigentes, una sola vez", async () => {
    const e = await borradorListo(20, rut(70000020));
    // Se envía el 1 dic con 15 días de validez → vence el 16; el 9 dic faltan 7 días.
    const envio = await enviarCotizacion(db, e.negocioId, e.id, enviadaEn);
    const enviar = vi.fn(async (_m: unknown) => ({ messageId: "x" }) as never);
    const entorno: EntornoCorreo = {
      ENVIRONMENT: "prod",
      EMAIL_DOMAIN: "mail.cotizaciondigital.cl",
      EMAIL: { send: enviar },
    };
    const dia8 = new Date("2026-12-09T12:00:00Z");
    expect(await enviarRecordatorios(db, entorno, "https://x.cl", dia8)).toMatchObject({
      enviados: 1,
    });
    expect(await enviarRecordatorios(db, entorno, "https://x.cl", dia8)).toMatchObject({
      enviados: 0,
    });
    expect(enviar).toHaveBeenCalledTimes(1);
    const msg = enviar.mock.calls[0]![0] as unknown as {
      subject: string;
      html: string;
      to: string[];
    };
    expect(msg.subject).toContain("vence en 7 días");
    expect(msg.html).toContain(`/c/${envio.token}`);
    expect(msg.to).toEqual(["ana@cliente.cl"]);

    // Una vez respondida ya no recibe más recordatorios.
    await responder(
      db,
      envio.token,
      { tipo: "aceptar", nombre: "Ana", ordenCompra: null, acepto: true },
      huella,
      dia8,
    );
    expect(
      await enviarRecordatorios(db, entorno, "https://x.cl", new Date("2026-12-11T12:00:00Z")),
    ).toMatchObject({ enviados: 0 });
  });
});

describe("correo", () => {
  const base = {
    area: "cotizaciones",
    deNombre: "Panadería",
    asunto: "Hola",
    html: "<p>x</p>",
    texto: "x",
  } as const;

  it("fuera de producción solo escribe a la lista permitida y marca el asunto con [DEV]", async () => {
    const send = vi.fn(async (_m: unknown) => ({}) as never);
    const entorno: EntornoCorreo = {
      ENVIRONMENT: "dev",
      EMAIL_DOMAIN: "mail-dev.cotizaciondigital.cl",
      EMAIL_ALLOWLIST: "yo@x.cl, @equipo.cl",
      EMAIL: { send },
    };
    const r = await enviarCorreo(entorno, {
      ...base,
      para: ["yo@x.cl", "cliente@real.cl"],
      cc: ["otro@equipo.cl", "otro@real.cl"],
    });
    expect(r).toEqual({ ok: true, enviados: 2 });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        from: { name: "Panadería", email: "cotizaciones@mail-dev.cotizaciondigital.cl" },
        to: ["yo@x.cl"],
        cc: ["otro@equipo.cl"],
        subject: "[DEV] Hola",
      }),
    );
    expect(await enviarCorreo(entorno, { ...base, para: ["cliente@real.cl"] })).toEqual({
      ok: false,
      motivo: "destino_no_permitido",
    });
  });

  it("en producción escribe a cualquiera y no falla si el binding lanza error", async () => {
    const send = vi.fn(async (_m: unknown) => {
      throw new Error("boom");
    });
    const entorno: EntornoCorreo = {
      ENVIRONMENT: "prod",
      EMAIL_DOMAIN: "mail.cotizaciondigital.cl",
      EMAIL: { send },
    };
    expect(await enviarCorreo(entorno, { ...base, para: ["a@b.cl"] })).toEqual({
      ok: false,
      motivo: "error_de_envio",
    });
    expect(destinoPermitido("A@Equipo.cl", "@equipo.cl")).toBe(true);
    expect(destinoPermitido("a@otro.cl", "")).toBe(false);
  });

  it("avisa al negocio de la respuesta, al creador y al correo de respuesta", async () => {
    const send = vi.fn(async (_m: unknown) => ({}) as never);
    const e = await borradorListo(21, rut(70000021));
    await env.DB.prepare("UPDATE negocio SET correo_respuesta = 'ventas@neg.cl' WHERE id = ?")
      .bind(e.negocioId)
      .run();
    const envio = await enviarCotizacion(db, e.negocioId, e.id);
    const aviso = await responder(
      db,
      envio.token,
      { tipo: "rechazar", motivo: "precio", comentario: "Caro" },
      huella,
    );
    await avisarRespuesta(
      { ENVIRONMENT: "prod", EMAIL_DOMAIN: "mail.cotizaciondigital.cl", EMAIL: { send } },
      "https://x.cl",
      aviso,
    );
    const msg = send.mock.calls[0]![0] as unknown as {
      to: string[];
      html: string;
      from: { email: string };
    };
    expect(msg.to.sort()).toEqual(["u21@x.cl", "ventas@neg.cl"]);
    expect(msg.from.email).toBe("notificaciones@mail.cotizaciondigital.cl");
    expect(msg.html).toContain("El precio es muy alto");
  });
});

describe("rate limit", () => {
  it("deja pasar hasta el máximo por ventana y bloquea el resto", async () => {
    const t = new Date("2026-12-18T12:00:10Z");
    const r: boolean[] = [];
    for (let i = 0; i < 4; i++) r.push(await superaLimite(db, "prueba:a", 3, 60, t));
    expect(r).toEqual([false, false, false, true]);
    expect(await superaLimite(db, "prueba:b", 3, 60, t)).toBe(false); // otra clave
    expect(await superaLimite(db, "prueba:a", 3, 60, new Date("2026-12-18T12:01:10Z"))).toBe(false); // otra ventana
  });
});
