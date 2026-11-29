/** Formato chileno usado en todo el prototipo. Montos en CLP enteros (sin decimales). */
export const formatoCLP = (n: number): string =>
  "$" +
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Totales: el descuento se aplica al neto y el IVA (19 %) se calcula sobre el neto con descuento. */
export function calcularTotales(
  lineas: { precioNeto: number; cantidad: number }[],
  descuentoPct = 0,
  ivaPct = 19,
) {
  const neto = lineas.reduce((a, l) => a + l.precioNeto * l.cantidad, 0);
  const descuento = Math.round((neto * descuentoPct) / 100);
  const base = neto - descuento;
  const iva = Math.round((base * ivaPct) / 100);
  return { neto, descuento, base, iva, total: base + iva };
}

/** RUT chileno: limpia, valida dígito verificador (módulo 11) y formatea 76.123.456-7. */
export function limpiarRut(rut: string): string {
  return rut.replace(/[^0-9kK]/g, "").toUpperCase();
}
export function validarRut(rut: string): boolean {
  const r = limpiarRut(rut);
  if (r.length < 2) return false;
  const cuerpo = r.slice(0, -1),
    dv = r.slice(-1);
  let suma = 0,
    mul = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += +cuerpo[i] * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const res = 11 - (suma % 11);
  const esperado = res === 11 ? "0" : res === 10 ? "K" : String(res);
  return dv === esperado;
}
export function formatearRut(rut: string): string {
  const r = limpiarRut(rut);
  if (r.length < 2) return r;
  return r.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + r.slice(-1);
}
