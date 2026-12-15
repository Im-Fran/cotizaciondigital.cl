// Estados de una cotización y qué se puede hacer en cada uno (docs/PROMPT.md §5).
//
//   borrador → enviada → aceptada | rechazada | vencida ;  anulada (la anula el negocio)
//
// `vencida` se DERIVA al leer: una `enviada` cuya `valida_hasta` ya pasó. La base solo guarda el
// estado explícito; el cron de la fase 8 puede materializarlo, pero nada depende de él.

export const ESTADOS = [
  "borrador",
  "enviada",
  "aceptada",
  "rechazada",
  "vencida",
  "anulada",
] as const;
export type EstadoCotizacion = (typeof ESTADOS)[number];

export type DatosEstado = {
  estado: EstadoCotizacion;
  validaHasta: Date | null;
  /** Hay una versión más nueva: esta quedó "desactualizada". */
  reemplazada: boolean;
};

export function estadoEfectivo(
  d: Pick<DatosEstado, "estado" | "validaHasta">,
  ahora = new Date(),
): EstadoCotizacion {
  return d.estado === "enviada" && d.validaHasta !== null && d.validaHasta < ahora
    ? "vencida"
    : d.estado;
}

/** Solo un borrador se edita libremente. */
export const puedeEditar = (d: DatosEstado) => d.estado === "borrador" && !d.reemplazada;

/** Se puede anular cualquier cotización que no esté ya anulada. */
export const puedeAnular = (d: DatosEstado) => d.estado !== "anulada";

/**
 * Editar una ya enviada crea una versión nueva (mismo folio, versión + 1). No aplica a un borrador
 * (se edita directo), a una aceptada (solo se anula) ni a una anulada, ni a una ya reemplazada.
 */
export function puedeNuevaVersion(d: DatosEstado, ahora = new Date()): boolean {
  if (d.reemplazada) return false;
  const efectivo = estadoEfectivo(d, ahora);
  return efectivo === "enviada" || efectivo === "rechazada" || efectivo === "vencida";
}

/**
 * Aceptar, rechazar o cambiar la respuesta desde el enlace del cliente: solo sobre una `enviada`
 * vigente y NO desactualizada. (Una `rechazada` vigente puede cambiar su respuesta.)
 */
export function puedeResponder(d: DatosEstado, ahora = new Date()): boolean {
  if (d.reemplazada) return false;
  const efectivo = estadoEfectivo(d, ahora);
  const vigente = d.validaHasta === null || d.validaHasta >= ahora;
  return (efectivo === "enviada" || (d.estado === "rechazada" && vigente)) && vigente;
}
