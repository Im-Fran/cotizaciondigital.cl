// Recordatorios automáticos al cliente (docs/PROMPT.md §7): 7, 5, 3 y 1 día ANTES de que venza.
import { DateTime } from "luxon";

const ZONA = "America/Santiago";
export const AVISOS_VALIDOS = [7, 5, 3, 1] as const;

const dia = (f: Date) => DateTime.fromJSDate(f, { zone: ZONA }).startOf("day");

/** Días de calendario (en Santiago) que faltan para `validaHasta`; 0 si vence hoy. */
export function diasParaVencer(validaHasta: Date, ahora: Date): number {
  return Math.round(dia(validaHasta).diff(dia(ahora), "days").days);
}

/**
 * ¿Hoy toca mandar el aviso de `d` días? Solo si faltan exactamente `d` días y esa fecha cae DESPUÉS del
 * día del envío (una validez de 7 días enviada hoy omite el aviso de 7: su fecha es hoy, ya pasó).
 * El caller además descarta los avisos ya enviados (nunca el mismo dos veces).
 */
export function avisoDeHoy(
  d: { enviadaEn: Date; validaHasta: Date; activos: readonly number[] },
  ahora: Date,
): number | null {
  const faltan = diasParaVencer(d.validaHasta, ahora);
  if (!d.activos.includes(faltan)) return null;
  return dia(ahora) > dia(d.enviadaEn) ? faltan : null;
}

/** `recordatorios_dias` viene como JSON en la base; se descarta lo que no sea 7/5/3/1. */
export function leerAvisos(json: string): number[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v)
      ? v.filter((n): n is number => (AVISOS_VALIDOS as readonly unknown[]).includes(n))
      : [];
  } catch {
    return [];
  }
}
