// Máscaras, normalización y validación de datos chilenos (docs/PROMPT.md §8.5). Código PURO: se usa
// igual en el cliente (máscara al escribir) y en el servidor (validación al guardar).
import { limpiarRut, validarRut } from "./formato";

// ───────────────────────── RUT ─────────────────────────

/** RUT completo válido: módulo 11 y cuerpo de 7 u 8 dígitos (más corto o largo no existe en la práctica). */
export function validarRutCompleto(rut: string): boolean {
  const r = limpiarRut(rut);
  return r.length >= 8 && r.length <= 9 && /^\d+$/.test(r.slice(0, -1)) && validarRut(r);
}

/** Máscara en vivo: `761234560` → `76.123.456-0`. La `K` solo vale como dígito verificador (último). */
export function mascaraRut(entrada: string): string {
  const limpio = limpiarRut(entrada).slice(0, 9);
  // Una K en medio del cuerpo no puede ser válida: se descarta salvo que sea el último carácter.
  const r = limpio.slice(0, -1).replace(/K/g, "") + limpio.slice(-1);
  if (r.length < 2) return r;
  return `${r.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${r.slice(-1)}`;
}

/** Forma guardada: sin puntos y con guion (`76123456-0`). */
export function normalizarRut(rut: string): string {
  const r = limpiarRut(rut);
  return `${r.slice(0, -1)}-${r.slice(-1)}`;
}

// ───────────────────────── Teléfono ─────────────────────────

/** Códigos de área regionales de dos dígitos (sin el 0 de marcación). El 2 es la Región Metropolitana. */
const AREAS_REGIONALES = new Set([
  "32",
  "33",
  "34",
  "35",
  "41",
  "42",
  "43",
  "45",
  "51",
  "52",
  "53",
  "55",
  "57",
  "58",
  "61",
  "63",
  "64",
  "65",
  "67",
  "71",
  "72",
  "73",
  "75",
]);

/** Dígitos nacionales (sin +56) de lo que escribió la persona, hasta 9. Acepta `+56…` o `56…` pegado. */
function digitosNacionales(entrada: string): string {
  const digitos = entrada.replace(/\D/g, "");
  // "56" nunca es un código de área válido, así que al inicio solo puede ser el país.
  const sinPais =
    entrada.trim().startsWith("+") || digitos.startsWith("56") ? digitos.slice(2) : digitos;
  return sinPais.slice(0, 9);
}

const grupos = (d: string, tamanos: number[]) => {
  const out: string[] = [];
  let i = 0;
  for (const t of tamanos) {
    if (i >= d.length) break;
    out.push(d.slice(i, i + t));
    i += t;
  }
  return out.join(" ");
};

/** Máscara en vivo: `+56 9 1234 5678` (móvil), `+56 2 2345 6789` (RM), `+56 32 234 5678` (regional). */
export function mascaraTelefono(entrada: string): string {
  const d = digitosNacionales(entrada);
  if (!d) return "";
  const cuerpo = d[0] === "9" || d[0] === "2" ? grupos(d, [1, 4, 4]) : grupos(d, [2, 3, 4]);
  return `+56 ${cuerpo}`;
}

/** Valida y devuelve E.164 (`+56912345678`), o `null` si no es un teléfono chileno válido. */
export function normalizarTelefono(entrada: string): string | null {
  const d = digitosNacionales(entrada);
  if (d.length !== 9) return null;
  if (d[0] === "9" || d[0] === "2" || AREAS_REGIONALES.has(d.slice(0, 2))) return `+56${d}`;
  return null;
}

/** Mensaje de ayuda según lo escrito, para mostrar al fallar. */
export function errorTelefono(entrada: string): string | null {
  if (!entrada.trim()) return null;
  if (normalizarTelefono(entrada)) return null;
  const d = digitosNacionales(entrada);
  if (d.length < 9)
    return "El teléfono tiene 9 dígitos después del +56 (por ejemplo, +56 9 1234 5678).";
  if (d[0] === "9" || d[0] === "2") return "Revisa el teléfono.";
  return "Ese código de área no existe en Chile. Revisa el teléfono.";
}

/** Formatea un E.164 guardado para mostrarlo. */
export const telefonoParaMostrar = (e164: string | null | undefined) =>
  e164 ? mascaraTelefono(e164) : "";

// ───────────────────────── Monto CLP ─────────────────────────

export const MAX_MONTO_CLP = 999_999_999;

/** Máscara en vivo: `1250000` → `$1.250.000`. Solo dígitos; sin decimales (CLP). */
export function mascaraMonto(entrada: string): string {
  const d = entrada
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 9);
  return d ? `$${d.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}` : "";
}

/** Entero CLP de lo escrito, o `null` si está vacío. */
export function parsearMonto(entrada: string): number | null {
  const d = entrada.replace(/\D/g, "");
  if (!d) return null;
  const n = Number(d);
  return n <= MAX_MONTO_CLP ? n : null;
}

// ───────────────────────── Correo ─────────────────────────

const RE_CORREO = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export const normalizarCorreo = (c: string) => c.trim().toLowerCase();
export const validarCorreo = (c: string) =>
  RE_CORREO.test(normalizarCorreo(c)) && normalizarCorreo(c).length <= 254;

/** Lista de correos separados por coma, espacio, punto y coma o salto de línea. Sin repetidos. */
export function parsearCorreos(texto: string): { validos: string[]; invalidos: string[] } {
  const validos: string[] = [];
  const invalidos: string[] = [];
  for (const parte of texto.split(/[\s,;]+/).filter(Boolean)) {
    const c = normalizarCorreo(parte);
    if (!validarCorreo(c)) invalidos.push(parte);
    else if (!validos.includes(c)) validos.push(c);
  }
  return { validos, invalidos };
}

// ───────────────────────── SKU ─────────────────────────

/** Mayúsculas y solo `A-Z 0-9 - _`, máx. 20: `pan 001` → `PAN001`. */
export const mascaraSku = (entrada: string) =>
  entrada
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 20);
