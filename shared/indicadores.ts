// Indicadores del listado de cotizaciones (docs/PROMPT.md §6.5). Función PURA sobre filas ya leídas.
import { DateTime } from "luxon";
import { estadoEfectivo, type EstadoCotizacion } from "./estados";

const ZONA = "America/Santiago";

export type FilaIndicador = {
  estado: EstadoCotizacion;
  total: number;
  validaHasta: Date | null;
  respondidaEn: Date | null;
  /** Las desactualizadas no cuentan en ningún indicador. */
  reemplazada: boolean;
};

export type Indicadores = {
  esperando: { cantidad: number; monto: number };
  aceptadoMes: { cantidad: number; monto: number };
  /** Porcentaje entero de aceptación en 90 días, o `null` si aún no hay respuestas ni vencimientos. */
  tasaAceptacion: number | null;
  venceSemana: { cantidad: number; proxima: Date | null };
};

export function calcularIndicadores(filas: FilaIndicador[], ahora = new Date()): Indicadores {
  const inicioMes = DateTime.fromJSDate(ahora, { zone: ZONA }).startOf("month").toJSDate();
  const hace90 = new Date(ahora.getTime() - 90 * 86_400_000);
  const en7 = new Date(ahora.getTime() + 7 * 86_400_000);

  const out: Indicadores = {
    esperando: { cantidad: 0, monto: 0 },
    aceptadoMes: { cantidad: 0, monto: 0 },
    tasaAceptacion: null,
    venceSemana: { cantidad: 0, proxima: null },
  };
  let aceptadas = 0;
  let cerradas = 0;

  for (const f of filas) {
    if (f.reemplazada) continue;
    const e = estadoEfectivo(f, ahora);

    if (e === "enviada") {
      out.esperando.cantidad++;
      out.esperando.monto += f.total;
      if (f.validaHasta && f.validaHasta <= en7) {
        out.venceSemana.cantidad++;
        if (!out.venceSemana.proxima || f.validaHasta < out.venceSemana.proxima)
          out.venceSemana.proxima = f.validaHasta;
      }
    }
    if (e === "aceptada" && f.respondidaEn && f.respondidaEn >= inicioMes) {
      out.aceptadoMes.cantidad++;
      out.aceptadoMes.monto += f.total;
    }
    // Tasa: aceptadas / (aceptadas + rechazadas + vencidas) de los últimos 90 días.
    if (e === "aceptada" && f.respondidaEn && f.respondidaEn >= hace90) {
      aceptadas++;
      cerradas++;
    } else if (e === "rechazada" && f.respondidaEn && f.respondidaEn >= hace90) cerradas++;
    else if (e === "vencida" && f.validaHasta && f.validaHasta >= hace90) cerradas++;
  }
  out.tasaAceptacion = cerradas ? Math.round((aceptadas / cerradas) * 100) : null;
  return out;
}
