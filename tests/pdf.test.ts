import { env } from "cloudflare:test";
import { describe, expect, it, vi, type Mock } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import { upsertUsuario } from "../server/auth/usuario";
import { crearContacto } from "../server/catalogo/contactos";
import { enviarCotizacion, type DatosEnvio } from "../server/cotizaciones/envio";
import { enviarCorreoCotizacion, enviarRecordatorios } from "../server/cotizaciones/notificar";
import { crearBorrador, guardarBorrador } from "../server/cotizaciones/service";
import type { EntornoCorreo } from "../server/correo/enviar";
import { crearNegocio } from "../server/negocios/service";
import {
  clavePdf,
  leerPdfGuardado,
  MAX_ADJUNTO,
  nombreArchivoPdf,
  obtenerPdf,
  type EntornoPdf,
} from "../server/pdf/pdf";
import { contactoSchema } from "../shared/schemas/catalogo";
import { guardarCotizacionSchema } from "../shared/schemas/cotizacion";
import { crearNegocioSchema } from "../shared/schemas/negocio";

const db = dbD1(env.DB);
const PDF = new TextEncoder().encode("%PDF-1.7 prueba").buffer as ArrayBuffer;

/** Navegador falso: responde con un PDF (o con el error que se le pida) y recuerda lo que le pidieron. */
function navegador(respuesta: () => Response = () => pdfOk()) {
  const quickAction = vi.fn(async (_accion: string, _opciones: unknown) => respuesta());
  return { quickAction } as unknown as NonNullable<EntornoPdf["BROWSER"]> & {
    quickAction: typeof quickAction;
  };
}
const pdfOk = () => new Response(PDF, { headers: { "content-type": "application/pdf" } });
const cotizacion = (n: number) => ({
  negocioId: `neg-${n}`,
  id: `cot-${n}`,
  codigo: "N° 0001-18122026-3W2P",
  token: "T".repeat(32),
});

describe("PDF de la cotización", () => {
  it("nombra el archivo sin caracteres que rompan cabeceras", () => {
    expect(nombreArchivoPdf("N° 0048-29112026-K7QD")).toBe("Cotizacion-0048-29112026-K7QD.pdf");
    expect(nombreArchivoPdf('A"b\r\nc/d')).toBe("Cotizacion-A-b-c-d.pdf");
    expect(nombreArchivoPdf("???")).toBe("Cotizacion-documento.pdf");
  });

  it("genera el PDF con la hoja pública, A4 e impresión, lo guarda y no lo vuelve a generar", async () => {
    const BROWSER = navegador();
    const entorno: EntornoPdf = { SITE_URL: "https://dev.x.cl", BROWSER, PDFS: env.PDFS };
    const c = cotizacion(1);
    const a = await obtenerPdf(entorno, c);
    expect(a?.nombre).toBe("Cotizacion-0001-18122026-3W2P.pdf");
    expect(new TextDecoder().decode(a!.bytes)).toContain("%PDF");
    const [accion, opciones] = BROWSER.quickAction.mock.calls[0]!;
    expect(accion).toBe("pdf");
    expect(opciones).toMatchObject({
      url: `https://dev.x.cl/c/${c.token}/pdf`,
      emulateMediaType: "print",
      pdfOptions: { format: "a4", printBackground: true },
    });
    expect(await env.PDFS.head(clavePdf(c.negocioId, c.id))).not.toBeNull();
    await obtenerPdf(entorno, c);
    expect(BROWSER.quickAction).toHaveBeenCalledTimes(1);
  });

  it("sin navegador o con error devuelve null, sin lanzar ni escribir el token en el log", async () => {
    expect(
      await obtenerPdf({ SITE_URL: "https://x.cl", PDFS: env.PDFS }, cotizacion(2)),
    ).toBeNull();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const r of [
      () => new Response("boom", { status: 500 }),
      () => new Response("<html>", { headers: { "content-type": "text/html" } }),
    ]) {
      const c = cotizacion(3);
      expect(
        await obtenerPdf({ SITE_URL: "https://x.cl", BROWSER: navegador(r), PDFS: env.PDFS }, c),
      ).toBeNull();
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("T".repeat(32));
    log.mockRestore();
    expect(await env.PDFS.head(clavePdf("neg-3", "cot-3"))).toBeNull(); // un fallo no guarda nada
  });

  it("lee el PDF guardado solo si cabe en el tope", async () => {
    const c = cotizacion(4);
    await env.PDFS.put(clavePdf(c.negocioId, c.id), PDF);
    expect(await leerPdfGuardado(env.PDFS, c, 1_000)).not.toBeNull();
    expect(await leerPdfGuardado(env.PDFS, c, 5)).toBeNull();
    expect(await leerPdfGuardado(env.PDFS, cotizacion(99), 1_000)).toBeNull();
    expect(await leerPdfGuardado(undefined, c, 1_000)).toBeNull();
  });
});

describe("PDF en los correos", () => {
  const envio: DatosEnvio = {
    id: "c1",
    codigo: "N° 0001-18122026-3W2P",
    token: "T".repeat(32),
    validaHasta: new Date("2027-01-02T12:00:00Z"),
    total: 1000,
    lineas: 1,
    esVersionNueva: false,
    contacto: { nombre: "Ana", nombreAtencion: null, correo: "ana@x.cl", copias: [] },
  };
  const neg = { nombre: "Panadería", correoRespuesta: null };
  const correoEntorno = (send: Mock<(m: unknown) => Promise<never>>): EntornoCorreo => ({
    ENVIRONMENT: "prod",
    EMAIL_DOMAIN: "mail.x.cl",
    EMAIL: { send: send as unknown as SendEmail["send"] },
  });
  const adjuntos = (send: Mock<(m: unknown) => Promise<never>>) =>
    (send.mock.calls[0]![0] as { attachments?: { filename: string; type: string }[] }).attachments;

  it("adjunta el PDF a la cotización; si pesa más del tope, solo va el enlace", async () => {
    const send = vi.fn(async (_m: unknown) => ({}) as never);
    await enviarCorreoCotizacion(correoEntorno(send), "https://x.cl", envio, neg, {
      nombre: "Cotizacion-1.pdf",
      bytes: PDF,
    });
    expect(adjuntos(send)).toEqual([
      expect.objectContaining({ filename: "Cotizacion-1.pdf", type: "application/pdf" }),
    ]);

    const grande = vi.fn(async (_m: unknown) => ({}) as never);
    await enviarCorreoCotizacion(correoEntorno(grande), "https://x.cl", envio, neg, {
      nombre: "g.pdf",
      bytes: new ArrayBuffer(MAX_ADJUNTO + 1),
    });
    expect(adjuntos(grande)).toBeUndefined();

    const sin = vi.fn(async (_m: unknown) => ({}) as never);
    await enviarCorreoCotizacion(correoEntorno(sin), "https://x.cl", envio, neg, null);
    expect(adjuntos(sin)).toBeUndefined();
  });

  it("el recordatorio lleva el PDF solo si ya estaba guardado", async () => {
    const usuario = await upsertUsuario(db, {
      sub: "pdf1",
      nombre: "U",
      correo: "u@x.cl",
      avatarUrl: null,
    });
    const neg1 = await crearNegocio(db, usuario, {
      ...crearNegocioSchema.parse({ nombre: "Neg PDF", rut: "76.123.456-0" }),
      id: crypto.randomUUID(),
    });
    const contactoId = await crearContacto(
      db,
      neg1.id,
      contactoSchema.parse({ nombre: "Cliente", correo: "ana@cliente.cl" }),
    );
    const id = await crearBorrador(db, neg1.id, usuario, { contactoId });
    await guardarBorrador(
      db,
      neg1.id,
      id,
      guardarCotizacionSchema.parse({
        contactoId,
        validezDias: 15,
        descuentoPct: 0,
        condiciones: null,
        lineas: [
          { productoId: null, nombre: "Pan", unidad: "Por unidad", cantidad: 1, precioNeto: 1000 },
        ],
      }),
    );
    const enviadaEn = new Date("2026-12-01T15:00:00Z");
    const e = await enviarCotizacion(db, neg1.id, id, enviadaEn);
    await env.PDFS.put(clavePdf(neg1.id, id), PDF);

    const send = vi.fn(async (_m: unknown) => ({}) as never);
    await enviarRecordatorios(
      db,
      correoEntorno(send),
      "https://x.cl",
      new Date("2026-12-09T12:00:00Z"),
      env.PDFS,
    );
    expect(adjuntos(send)?.[0]?.filename).toBe(nombreArchivoPdf(e.codigo));
  });
});
