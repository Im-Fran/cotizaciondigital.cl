// Fechas para mostrar, siempre en America/Santiago (en la base van en UTC). Sin depender de ICU/locale:
// los nombres de mes son fijos para que el resultado sea idéntico en el navegador y en el Worker.
import { DateTime } from "luxon";

const ZONA = "America/Santiago";
const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const enSantiago = (f: Date) => DateTime.fromJSDate(f, { zone: ZONA });

/** `29 nov 2026`, para tablas. */
export function fechaCorta(f: Date): string {
  const d = enSantiago(f);
  return `${d.day} ${MESES[d.month - 1]!.slice(0, 3)} ${d.year}`;
}

/** `29 de noviembre de 2026`, para textos. */
export function fechaLarga(f: Date): string {
  const d = enSantiago(f);
  return `${d.day} de ${MESES[d.month - 1]} de ${d.year}`;
}

/** Días completos que faltan hasta `hasta` (0 si es hoy o ya pasó). */
export function diasRestantes(hasta: Date, ahora = new Date()): number {
  return Math.max(0, Math.ceil((hasta.getTime() - ahora.getTime()) / 86_400_000));
}

/** `valida_hasta`: el final del día (hora de Santiago) `dias` días después de `desde`. */
export function validaHasta(desde: Date, dias: number): Date {
  return enSantiago(desde).plus({ days: dias }).endOf("day").toJSDate();
}
