// Identificador visible de una cotización (`codigo`) generado desde el formato del negocio
// (docs/PROMPT.md §5.1). Por defecto: `N° ####-{Dia}{Mes}{Año}-????` → `N° 0048-29112026-K7QD`.
//
//   #            dígitos del folio (cada # es una posición con ceros a la izquierda)
//   ?            un carácter aleatorio (mayúsculas y dígitos sin ambiguos: sin 0/O ni 1/I)
//   {Dia} {Mes} {Año} {Hora} {Minuto} {Segundo}   fecha y hora en America/Santiago
//   otro texto   literal
import { DateTime } from "luxon";

export const FORMATO_FOLIO_DEFECTO = "N° ####-{Dia}{Mes}{Año}-????";
export const MAX_LARGO_FORMATO = 40;

const ZONA = "America/Santiago";
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const VARIABLES: Record<string, (d: DateTime) => string> = {
  Dia: (d) => d.toFormat("dd"),
  Mes: (d) => d.toFormat("MM"),
  Año: (d) => d.toFormat("yyyy"),
  Hora: (d) => d.toFormat("HH"),
  Minuto: (d) => d.toFormat("mm"),
  Segundo: (d) => d.toFormat("ss"),
};

/** Caracteres que romperían una URL, un nombre de archivo (el PDF) o el asunto de un correo. */
// oxlint-disable-next-line no-control-regex
const PROHIBIDOS = /[/\\:*"<>|\u0000-\u001f\u007f]/;

/** `null` si el formato es válido; si no, el motivo en español. */
export function validarFormatoFolio(formato: string): string | null {
  if (!formato.trim()) return "Escribe un formato para el identificador.";
  if (formato.length > MAX_LARGO_FORMATO) return `Usa ${MAX_LARGO_FORMATO} caracteres o menos.`;
  if (!formato.includes("#")) return "El formato necesita al menos un # (el número de folio).";
  if (PROHIBIDOS.test(formato)) return 'No uses / \\ : * " < > | ni caracteres de control.';
  for (const m of formato.matchAll(/\{([^}]*)\}/g)) {
    if (!(m[1]! in VARIABLES))
      return `La variable {${m[1]}} no existe. Usa ${Object.keys(VARIABLES)
        .map((v) => `{${v}}`)
        .join(", ")}.`;
  }
  // Una llave suelta ({ o } sin pareja) casi siempre es un error de tipeo.
  if (formato.replace(/\{[^}]*\}/g, "").match(/[{}]/)) return "Hay una llave { o } sin cerrar.";
  return null;
}

const aleatorioSeguro = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/**
 * Genera el código. `aleatorio` devuelve un número en [0, 1) (inyectable para testear). Lanza si el
 * formato no es válido: quien guarda el formato ya debió validarlo con `validarFormatoFolio`.
 */
export function generarCodigo(
  formato: string,
  folio: number,
  fecha: Date,
  aleatorio: () => number = aleatorioSeguro,
): string {
  const error = validarFormatoFolio(formato);
  if (error) throw new Error(`formato_folio_invalido: ${error}`);
  const d = DateTime.fromJSDate(fecha, { zone: ZONA });
  let salida = "";
  for (let i = 0; i < formato.length;) {
    const c = formato[i]!;
    if (c === "#") {
      let n = 0;
      while (formato[i + n] === "#") n++;
      salida += String(folio).padStart(n, "0");
      i += n;
    } else if (c === "?") {
      salida += ALFABETO[Math.floor(aleatorio() * ALFABETO.length)];
      i++;
    } else if (c === "{") {
      const fin = formato.indexOf("}", i);
      salida += VARIABLES[formato.slice(i + 1, fin)]!(d);
      i = fin + 1;
    } else {
      salida += c;
      i++;
    }
  }
  return salida;
}
