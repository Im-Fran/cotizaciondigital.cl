import type { Rol } from "./schemas/negocio";

/**
 * Quién puede modificar el catálogo y las cotizaciones (PROMPT.md §6.9): administrador y emisor.
 * `solo_lectura` ve todo y no modifica. Los roles se combinan: basta uno que permita escribir.
 */
export const puedeEditar = (roles: readonly Rol[]) =>
  roles.includes("administrador") || roles.includes("emisor");

/** Ajustes y equipo son solo del administrador. */
export const esAdministrador = (roles: readonly Rol[]) => roles.includes("administrador");
