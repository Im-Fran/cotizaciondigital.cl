import { describe, expect, it } from "vitest";
import {
  estadoEfectivo,
  puedeAnular,
  puedeEditar,
  puedeNuevaVersion,
  puedeResponder,
  type DatosEstado,
} from "../shared/estados";
import { diasRestantes, fechaCorta, fechaLarga, validaHasta } from "../shared/fechas";
import { FORMATO_FOLIO_DEFECTO, generarCodigo, validarFormatoFolio } from "../shared/folio";
import { calcularIndicadores, type FilaIndicador } from "../shared/indicadores";
import { calcularCotizacion } from "../shared/totales";

describe("totales", () => {
  const lineas = [{ precioNeto: 1000, cantidad: 2 }];
  it("IVA sobre el neto, con descuento", () => {
    expect(calcularCotizacion(lineas, 10, "iva_sobre_neto")).toEqual({
      neto: 2000,
      descuento: 200,
      base: 1800,
      iva: 342,
      total: 2142,
    });
  });
  it("sin descuento y con varias líneas", () => {
    const t = calcularCotizacion(
      [
        { precioNeto: 250, cantidad: 4 },
        { precioNeto: 38000, cantidad: 1 },
      ],
      0,
      "iva_sobre_neto",
    );
    expect(t).toEqual({ neto: 39000, descuento: 0, base: 39000, iva: 7410, total: 46410 });
  });
  it("IVA incluido: desglosa el IVA del total y cuadra", () => {
    const t = calcularCotizacion(lineas, 10, "iva_incluido");
    expect(t.total).toBe(1800);
    expect(t.base + t.iva).toBe(t.total);
    expect(t.neto - t.descuento).toBe(t.base);
    expect(t.base).toBe(1513);
  });
  it("exento no suma IVA", () => {
    expect(calcularCotizacion(lineas, 10, "exento")).toEqual({
      neto: 2000,
      descuento: 200,
      base: 1800,
      iva: 0,
      total: 1800,
    });
  });
  it("acota el descuento entre 0 y 100 y soporta una lista vacía", () => {
    expect(calcularCotizacion(lineas, 150, "iva_sobre_neto").total).toBe(0);
    expect(calcularCotizacion(lineas, -5, "iva_sobre_neto").total).toBe(2380);
    expect(calcularCotizacion([], 0, "iva_sobre_neto").total).toBe(0);
  });
  it("siempre devuelve enteros y cuadra para montos raros", () => {
    for (const precio of [1, 7, 333, 12345, 999_999]) {
      for (const modo of ["iva_sobre_neto", "iva_incluido", "exento"] as const) {
        const t = calcularCotizacion([{ precioNeto: precio, cantidad: 3 }], 15, modo);
        expect(Object.values(t).every(Number.isInteger)).toBe(true);
        expect(t.base + t.iva).toBe(t.total);
      }
    }
  });
});

describe("formato del identificador", () => {
  // 29 nov 2026, 12:04:05 en Santiago (UTC-3 en verano).
  const fecha = new Date("2026-11-29T15:04:05Z");
  const sinAzar = () => 0;
  it("genera el formato por defecto", () => {
    expect(generarCodigo(FORMATO_FOLIO_DEFECTO, 48, fecha, sinAzar)).toBe("N° 0048-29112026-AAAA");
  });
  it("soporta hora, minuto, segundo, literales y folios que no caben", () => {
    expect(generarCodigo("COT-####-{Hora}{Minuto}{Segundo}", 48, fecha, sinAzar)).toBe(
      "COT-0048-120405",
    );
    expect(generarCodigo("#", 12345, fecha, sinAzar)).toBe("12345");
    expect(generarCodigo("##-", 1, fecha, sinAzar)).toBe("01-");
  });
  it("el azar usa solo mayúsculas y dígitos sin ambiguos", () => {
    const c = generarCodigo("#-" + "?".repeat(30), 1, fecha);
    expect(c.slice(2)).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{30}$/);
  });
  it("usa la hora de Santiago aunque UTC ya sea otro día", () => {
    // 01:30 UTC del 30 nov = 22:30 del 29 nov en Santiago.
    expect(
      generarCodigo(
        "{Dia}/{Mes}".replace("/", "-") + "-#",
        1,
        new Date("2026-11-30T01:30:00Z"),
        sinAzar,
      ),
    ).toBe("29-11-1");
  });
  it("valida el formato", () => {
    expect(validarFormatoFolio(FORMATO_FOLIO_DEFECTO)).toBeNull();
    expect(validarFormatoFolio("")).toContain("Escribe");
    expect(validarFormatoFolio("SIN-NUMERO")).toContain("#");
    expect(validarFormatoFolio("#-{Semana}")).toContain("{Semana}");
    expect(validarFormatoFolio("#-{Dia")).toContain("llave");
    expect(validarFormatoFolio("#/x")).toContain("No uses");
    expect(validarFormatoFolio("#".repeat(41))).toContain("40");
  });
  it("rechaza generar con un formato inválido", () => {
    expect(() => generarCodigo("sin numero", 1, fecha)).toThrow("formato_folio_invalido");
  });
});

describe("estados", () => {
  const ahora = new Date("2026-11-29T12:00:00Z");
  const ayer = new Date("2026-11-28T12:00:00Z");
  const manana = new Date("2026-11-30T12:00:00Z");
  const d = (
    estado: DatosEstado["estado"],
    validaHasta: Date | null = manana,
    reemplazada = false,
  ): DatosEstado => ({ estado, validaHasta, reemplazada });

  it("deriva vencida de una enviada cuya fecha pasó", () => {
    expect(estadoEfectivo(d("enviada", ayer), ahora)).toBe("vencida");
    expect(estadoEfectivo(d("enviada", manana), ahora)).toBe("enviada");
    expect(estadoEfectivo(d("aceptada", ayer), ahora)).toBe("aceptada");
    expect(estadoEfectivo(d("borrador", ayer), ahora)).toBe("borrador");
  });
  it("solo un borrador se edita", () => {
    expect(puedeEditar(d("borrador"))).toBe(true);
    expect(puedeEditar(d("enviada"))).toBe(false);
    expect(puedeEditar(d("borrador", manana, true))).toBe(false);
  });
  it("una aceptada no se edita ni se versiona, pero se anula", () => {
    expect(puedeNuevaVersion(d("aceptada"), ahora)).toBe(false);
    expect(puedeAnular(d("aceptada"))).toBe(true);
    expect(puedeAnular(d("anulada"))).toBe(false);
  });
  it("se versiona una enviada, rechazada o vencida, nunca una ya reemplazada", () => {
    expect(puedeNuevaVersion(d("enviada"), ahora)).toBe(true);
    expect(puedeNuevaVersion(d("rechazada"), ahora)).toBe(true);
    expect(puedeNuevaVersion(d("enviada", ayer), ahora)).toBe(true);
    expect(puedeNuevaVersion(d("enviada", manana, true), ahora)).toBe(false);
    expect(puedeNuevaVersion(d("borrador"), ahora)).toBe(false);
    expect(puedeNuevaVersion(d("anulada"), ahora)).toBe(false);
  });
  it("el cliente solo responde una enviada vigente y no desactualizada", () => {
    expect(puedeResponder(d("enviada"), ahora)).toBe(true);
    expect(puedeResponder(d("enviada", ayer), ahora)).toBe(false); // vencida
    expect(puedeResponder(d("enviada", manana, true), ahora)).toBe(false); // desactualizada
    expect(puedeResponder(d("anulada"), ahora)).toBe(false);
    expect(puedeResponder(d("aceptada"), ahora)).toBe(false);
    expect(puedeResponder(d("rechazada"), ahora)).toBe(true); // puede cambiar su respuesta mientras esté vigente
    expect(puedeResponder(d("rechazada", ayer), ahora)).toBe(false);
    expect(puedeResponder(d("borrador"), ahora)).toBe(false);
  });
});

describe("indicadores", () => {
  const ahora = new Date("2026-11-20T15:00:00Z");
  const dias = (n: number) => new Date(ahora.getTime() + n * 86_400_000);
  const fila = (p: Partial<FilaIndicador>): FilaIndicador => ({
    estado: "enviada",
    total: 1000,
    validaHasta: dias(10),
    respondidaEn: null,
    reemplazada: false,
    ...p,
  });

  it("cuenta lo que espera respuesta y lo que vence esta semana", () => {
    const i = calcularIndicadores(
      [
        fila({ total: 500, validaHasta: dias(2) }),
        fila({ total: 700, validaHasta: dias(5) }),
        fila({ total: 900, validaHasta: dias(20) }),
        fila({ estado: "borrador" }),
      ],
      ahora,
    );
    expect(i.esperando).toEqual({ cantidad: 3, monto: 2100 });
    expect(i.venceSemana).toEqual({ cantidad: 2, proxima: dias(2) });
  });
  it("suma lo aceptado este mes (hora de Santiago)", () => {
    const i = calcularIndicadores(
      [
        fila({ estado: "aceptada", total: 3000, respondidaEn: new Date("2026-11-05T12:00:00Z") }),
        fila({ estado: "aceptada", total: 9999, respondidaEn: new Date("2026-10-31T12:00:00Z") }), // mes anterior
        // 02:00 UTC del 1 nov = 23:00 del 31 oct en Santiago: no es de noviembre.
        fila({ estado: "aceptada", total: 8888, respondidaEn: new Date("2026-11-01T02:00:00Z") }),
      ],
      ahora,
    );
    expect(i.aceptadoMes).toEqual({ cantidad: 1, monto: 3000 });
  });
  it("calcula la tasa de aceptación de 90 días con aceptadas, rechazadas y vencidas", () => {
    const i = calcularIndicadores(
      [
        fila({ estado: "aceptada", respondidaEn: dias(-10) }),
        fila({ estado: "aceptada", respondidaEn: dias(-20) }),
        fila({ estado: "rechazada", respondidaEn: dias(-30) }),
        fila({ estado: "enviada", validaHasta: dias(-5) }), // vencida derivada
        fila({ estado: "aceptada", respondidaEn: dias(-200) }), // fuera de los 90 días
        fila({ estado: "enviada" }), // vigente: no cuenta
      ],
      ahora,
    );
    expect(i.tasaAceptacion).toBe(50);
  });
  it("sin respuestas la tasa es null, y las desactualizadas no cuentan", () => {
    expect(calcularIndicadores([fila({})], ahora).tasaAceptacion).toBeNull();
    const i = calcularIndicadores(
      [
        fila({ reemplazada: true }),
        fila({ estado: "aceptada", respondidaEn: dias(-1), reemplazada: true }),
      ],
      ahora,
    );
    expect(i.esperando.cantidad).toBe(0);
    expect(i.aceptadoMes.cantidad).toBe(0);
  });
});

describe("fechas", () => {
  const f = new Date("2026-11-29T15:00:00Z");
  it("formatea corto y largo en español", () => {
    expect(fechaCorta(f)).toBe("29 nov 2026");
    expect(fechaLarga(f)).toBe("29 de noviembre de 2026");
  });
  it("usa el día de Santiago, no el de UTC", () => {
    expect(fechaCorta(new Date("2026-11-30T01:30:00Z"))).toBe("29 nov 2026");
  });
  it("calcula días restantes y el fin del día de vigencia", () => {
    expect(diasRestantes(new Date("2026-12-04T15:00:00Z"), f)).toBe(5);
    expect(diasRestantes(new Date("2026-11-01T00:00:00Z"), f)).toBe(0);
    // 7 días desde el 29 nov = 6 dic, hasta las 23:59:59 de Santiago (02:59:59 UTC del 7).
    expect(validaHasta(f, 7).toISOString()).toBe("2026-12-07T02:59:59.999Z");
  });
});
