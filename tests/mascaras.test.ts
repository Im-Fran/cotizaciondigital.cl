import { describe, expect, it } from "vitest";
import {
  errorTelefono,
  mascaraMonto,
  mascaraRut,
  mascaraSku,
  mascaraTelefono,
  normalizarRut,
  normalizarTelefono,
  parsearCorreos,
  parsearMonto,
  telefonoParaMostrar,
  validarCorreo,
  validarRutCompleto,
} from "../shared/mascaras";

describe("RUT", () => {
  it("aplica la máscara mientras se escribe", () => {
    expect(mascaraRut("7")).toBe("7");
    expect(mascaraRut("76")).toBe("7-6");
    expect(mascaraRut("761234560")).toBe("76.123.456-0");
    expect(mascaraRut("76.123.456-0")).toBe("76.123.456-0");
    expect(mascaraRut("7612345600000")).toBe("76.123.456-0");
    expect(mascaraRut("10000013k")).toBe("10.000.013-K");
    expect(mascaraRut("1K000013K")).toBe("1.000.013-K");
  });
  it("valida el RUT completo, con K y largo del cuerpo", () => {
    expect(validarRutCompleto("76.123.456-0")).toBe(true);
    expect(validarRutCompleto("10.000.013-K")).toBe(true);
    expect(validarRutCompleto("9.999.999-3")).toBe(true);
    expect(validarRutCompleto("76.123.456-7")).toBe(false);
    expect(validarRutCompleto("1-9")).toBe(false);
    expect(validarRutCompleto("")).toBe(false);
  });
  it("normaliza sin puntos y con guion", () =>
    expect(normalizarRut("76.123.456-0")).toBe("76123456-0"));
});

describe("teléfono chileno", () => {
  it("aplica la máscara según el tipo de número", () => {
    expect(mascaraTelefono("")).toBe("");
    expect(mascaraTelefono("9")).toBe("+56 9");
    expect(mascaraTelefono("912345678")).toBe("+56 9 1234 5678");
    expect(mascaraTelefono("+56 9 1234 5678")).toBe("+56 9 1234 5678");
    expect(mascaraTelefono("56912345678")).toBe("+56 9 1234 5678");
    expect(mascaraTelefono("223456789")).toBe("+56 2 2345 6789");
    expect(mascaraTelefono("322345678")).toBe("+56 32 234 5678");
    expect(mascaraTelefono("+56 ")).toBe("");
    expect(mascaraTelefono("91234567899999")).toBe("+56 9 1234 5678");
  });
  it("normaliza a E.164 y rechaza lo inválido", () => {
    expect(normalizarTelefono("+56 9 1234 5678")).toBe("+56912345678");
    expect(normalizarTelefono("9 1234 5678")).toBe("+56912345678");
    expect(normalizarTelefono("(2) 2345 6789")).toBe("+56223456789");
    expect(normalizarTelefono("32 234 5678")).toBe("+56322345678");
    expect(normalizarTelefono("812345678")).toBeNull(); // 81 no es un área
    expect(normalizarTelefono("91234567")).toBeNull(); // faltan dígitos
    expect(normalizarTelefono("")).toBeNull();
  });
  it("da un mensaje útil y muestra el E.164 guardado", () => {
    expect(errorTelefono("")).toBeNull();
    expect(errorTelefono("912")).toContain("9 dígitos");
    expect(errorTelefono("812345678")).toContain("código de área");
    expect(telefonoParaMostrar("+56912345678")).toBe("+56 9 1234 5678");
    expect(telefonoParaMostrar(null)).toBe("");
  });
});

describe("monto CLP", () => {
  it("enmascara con puntos de miles y sin decimales", () => {
    expect(mascaraMonto("1250000")).toBe("$1.250.000");
    expect(mascaraMonto("$1.250.000")).toBe("$1.250.000");
    expect(mascaraMonto("0012")).toBe("$12");
    expect(mascaraMonto("abc")).toBe("");
    expect(mascaraMonto("12345678901")).toBe("$123.456.789");
  });
  it("lo convierte a entero", () => {
    expect(parsearMonto("$1.250.000")).toBe(1250000);
    expect(parsearMonto("")).toBeNull();
    expect(parsearMonto("0")).toBe(0);
  });
});

describe("correo", () => {
  it("valida y normaliza", () => {
    expect(validarCorreo(" Ana@Ejemplo.CL ")).toBe(true);
    for (const malo of ["ana", "ana@", "ana@ejemplo", "a na@x.cl", "ana@.cl", "ana@x..cl"]) {
      expect(validarCorreo(malo), malo).toBe(false);
    }
  });
  it("separa listas por coma, espacio o punto y coma, sin repetidos", () => {
    expect(parsearCorreos("a@x.cl, B@x.cl; a@x.cl\nmalo")).toEqual({
      validos: ["a@x.cl", "b@x.cl"],
      invalidos: ["malo"],
    });
  });
});

describe("SKU", () => {
  it("fuerza mayúsculas y caracteres permitidos", () =>
    expect(mascaraSku("pan 001-á_x")).toBe("PAN001-_X"));
});
