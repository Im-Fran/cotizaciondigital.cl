// Cálculo de una cotización (docs/PROMPT.md §6.6). Código PURO y entero: el cliente lo usa para la
// vista previa y el servidor lo recalcula SIEMPRE al guardar (nunca confía en los montos del cliente).

export type ModoImpuesto = "iva_sobre_neto" | "iva_incluido" | "exento";
export const IVA_PCT = 19;

export type LineaCalculo = { precioNeto: number; cantidad: number };

export type Totales = {
  /** Suma de líneas, sin IVA. */
  neto: number;
  descuento: number;
  /** Neto menos descuento: la base del IVA. */
  base: number;
  iva: number;
  total: number;
};

/**
 * - `iva_sobre_neto`: los precios son netos; el descuento va sobre el neto; IVA 19 % sobre (neto − descuento).
 * - `iva_incluido`: los precios YA traen IVA; el descuento va sobre el bruto y se desglosa el IVA del total.
 * - `exento`: sin IVA.
 *
 * `precioNeto` se llama así por la columna, pero en `iva_incluido` es el precio final con IVA.
 * Todo se redondea a pesos enteros y se cumple siempre `base + iva = total` y `neto − descuento = base`.
 */
export function calcularCotizacion(
  lineas: LineaCalculo[],
  descuentoPct: number,
  modo: ModoImpuesto,
): Totales {
  const pct = Math.min(100, Math.max(0, Math.round(descuentoPct)));
  const suma = lineas.reduce((a, l) => a + l.precioNeto * l.cantidad, 0);

  if (modo === "iva_incluido") {
    const total = suma - Math.round((suma * pct) / 100);
    const base = Math.round((total * 100) / (100 + IVA_PCT));
    const neto = Math.round((suma * 100) / (100 + IVA_PCT));
    return { neto, descuento: neto - base, base, iva: total - base, total };
  }

  const descuento = Math.round((suma * pct) / 100);
  const base = suma - descuento;
  const iva = modo === "exento" ? 0 : Math.round((base * IVA_PCT) / 100);
  return { neto: suma, descuento, base, iva, total: base + iva };
}

/**
 * Precio con el que una línea entra a la cotización a partir del precio neto del catálogo: en
 * `iva_incluido` los precios de la cotización llevan IVA, así que se le suma; en los demás modos es el neto.
 */
export const precioSegunModo = (precioNetoCatalogo: number, modo: ModoImpuesto): number =>
  modo === "iva_incluido"
    ? Math.round((precioNetoCatalogo * (100 + IVA_PCT)) / 100)
    : precioNetoCatalogo;
