import { describe, expect, it } from "vitest";
import { detectarTipoImagen, validarSvg } from "../shared/svg";

const svg = (cuerpo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${cuerpo}</svg>`;

describe("validarSvg", () => {
  it("acepta un SVG simple, con prólogo xml y con fragmentos internos", () => {
    expect(validarSvg(svg('<rect width="10" height="10" fill="#f60"/>')).ok).toBe(true);
    expect(validarSvg(`<?xml version="1.0"?>\n${svg('<use href="#a"/>')}`).ok).toBe(true);
  });
  it("rechaza scripts, eventos, enlaces externos, entidades y foreignObject", () => {
    const malos = [
      svg("<script>alert(1)</script>"),
      svg('<rect onload="x()" width="1" height="1"/>'),
      svg('<a href="https://malo.cl"><rect/></a>'),
      svg('<image href="https://malo.cl/x.png"/>'),
      svg('<a xlink:href="javascript:alert(1)"><rect/></a>'),
      svg('<a href="&#x6a;avascript:alert(1)"><rect/></a>'),
      svg("<foreignObject><div/></foreignObject>"),
      svg("<style>@import 'https://malo.cl/a.css';</style>"),
      `<!DOCTYPE svg [<!ENTITY x "y">]>${svg("")}`,
      "<html><body>no soy svg</body></html>",
    ];
    for (const malo of malos) expect(validarSvg(malo).ok, malo).toBe(false);
  });
  it("rechaza archivos demasiado pesados", () => {
    expect(validarSvg(svg("x".repeat(100)), 50).ok).toBe(false);
  });
});

describe("detectarTipoImagen", () => {
  it("reconoce por contenido, no por nombre", () => {
    expect(detectarTipoImagen(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0]))).toBe("png");
    expect(detectarTipoImagen(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(detectarTipoImagen(new TextEncoder().encode(svg("")))).toBe("svg");
    expect(detectarTipoImagen(new TextEncoder().encode("MZ ejecutable"))).toBeNull();
  });
});
