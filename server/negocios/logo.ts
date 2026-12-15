import { CONTENT_TYPE, detectarTipoImagen, validarSvg, type TipoLogo } from "../../shared/svg";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export type LogoValidado = { bytes: Uint8Array; tipo: TipoLogo; contentType: string };

/** Valida un logo subido: tamaño, tipo real por contenido y, si es SVG, que sea seguro. */
export async function validarLogoSubido(
  archivo: File,
): Promise<{ ok: true; logo: LogoValidado } | { ok: false; mensaje: string }> {
  if (archivo.size === 0) return { ok: false, mensaje: "El archivo está vacío." };
  if (archivo.size > MAX_LOGO_BYTES) return { ok: false, mensaje: "El logo pesa más de 2 MB." };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipoImagen(bytes);
  if (!tipo) return { ok: false, mensaje: "Sube un logo en PNG, SVG o JPG." };
  if (tipo === "svg") {
    const r = validarSvg(new TextDecoder().decode(bytes), MAX_LOGO_BYTES);
    if (!r.ok)
      return { ok: false, mensaje: `Este SVG no se puede usar: ${r.motivo}. Prueba con un PNG.` };
    return {
      ok: true,
      logo: { bytes: new TextEncoder().encode(r.svg), tipo, contentType: CONTENT_TYPE.svg },
    };
  }
  return { ok: true, logo: { bytes, tipo, contentType: CONTENT_TYPE[tipo] } };
}

export const claveLogo = (negocioId: string) => `logos/${negocioId}`;
