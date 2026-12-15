import { describe, expect, it } from "vitest";
import { calcularTotales, formatearRut, formatoCLP, validarRut } from "../shared/formato";
import { calcularLogo, logoSemillaSVG } from "../shared/logo-semilla";

describe("formato", () => {
  it("formatea CLP con punto de miles y sin decimales", () => {
    expect(formatoCLP(1250000)).toBe("$1.250.000");
  });
  it("valida RUT con dígito verificador, incluida la K", () => {
    expect(validarRut("76.123.456-0")).toBe(true);
    expect(validarRut("76.123.456-7")).toBe(false);
    expect(validarRut("10.000.013-K")).toBe(true);
    expect(formatearRut("761234560")).toBe("76.123.456-0");
  });
  it("calcula IVA sobre neto menos descuento", () => {
    const t = calcularTotales([{ precioNeto: 1000, cantidad: 2 }], 10);
    expect(t).toMatchObject({ neto: 2000, descuento: 200, iva: 342, total: 2142 });
  });
});

describe("logo semilla", () => {
  it("es determinista y cambia con la variante", () => {
    expect(logoSemillaSVG("76.123.456-7", "X", 0)).toBe(logoSemillaSVG("76.123.456-7", "X", 0));
    expect(logoSemillaSVG("76.123.456-7", "X", 0)).not.toBe(logoSemillaSVG("76.123.456-7", "X", 1));
  });
  it("20.000 semillas no producen valores undefined ni cuadrantes repetidos", () => {
    for (let i = 0; i < 20000; i++) {
      const l = calcularLogo(`${i * 7919}-${i % 10}`, "Negocio", i % 5);
      expect(JSON.stringify(l)).not.toContain("undefined");
      const posiciones = [
        `${l.bloqueX},${l.bloqueY}`,
        `${l.circuloCx - 15},${l.circuloCy - 15}`,
        `${l.inicialX - 15},${l.inicialY - 24}`,
      ];
      expect(new Set(posiciones).size).toBe(3);
    }
  });
});
