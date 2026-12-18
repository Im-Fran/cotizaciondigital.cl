import { LogoNegocio } from "@/components/app/LogoNegocio";
import { Insignia } from "@/components/ui/badge";
import type { Emisor } from "@/lib/queries";
import type { EstadoCotizacion } from "@/shared/estados";
import { fechaLarga } from "@/shared/fechas";
import { formatearRut, formatoCLP } from "@/shared/formato";
import { IVA_PCT, type ModoImpuesto, type Totales } from "@/shared/totales";

export type DatosHoja = {
  emisor: Emisor;
  codigo: string;
  /** Fecha de la cotización (creación, o envío cuando ya se envió). */
  fecha: Date;
  validaHasta: Date | null;
  validezDias: number;
  contactoNombre: string | null;
  lineas: { nombre: string; unidad: string; cantidad: number; precioNeto: number }[];
  descuentoPct: number;
  totales: Totales;
  modo: ModoImpuesto;
  condiciones: string | null;
  /** Si se pasa, se muestra la insignia de estado junto al código. */
  estado?: EstadoCotizacion;
  /** Registro de aceptación del cliente (vista pública): segunda firma, en verde. */
  aceptacion?: { nombre: string; fecha: Date } | null;
};

/**
 * La hoja de la cotización tal como la verá el cliente. La usan la vista previa del editor y, en la fase
 * 5, la vista pública y el PDF: un solo componente para que los tres se vean idénticos.
 */
export function HojaCotizacion(d: DatosHoja) {
  const e = d.emisor;
  const etiquetaMoneda =
    d.modo === "iva_incluido"
      ? "Precios con IVA incluido"
      : d.modo === "exento"
        ? "Exento de IVA"
        : "Precios netos";
  return (
    <article
      aria-label={`Cotización ${d.codigo}`}
      className="overflow-hidden rounded-lg border border-borde bg-blanco shadow-tarjeta"
    >
      <div className="grid gap-6 p-6 md:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <LogoNegocio negocio={e} size={56} />
            <div className="min-w-0">
              <p className="t-subtitulo break-words">{e.razonSocial || e.nombre}</p>
              <p className="monto t-pequeno text-tinta-suave">RUT {formatearRut(e.rut)}</p>
              {[e.giro, e.direccion, e.telefono, e.correoRespuesta].filter(Boolean).map((t) => (
                <p key={t} className="t-pequeno break-words text-tinta-suave">
                  {t}
                </p>
              ))}
            </div>
          </div>
          <div className="text-right">
            <p className="t-etiqueta text-tinta-suave">Cotización</p>
            <p className="t-titulo-2 monto break-all">{d.codigo}</p>
            <p className="t-pequeno text-tinta-suave">{fechaLarga(d.fecha)}</p>
            {d.estado ? <Insignia estado={d.estado} className="mt-1" /> : null}
          </div>
        </header>

        <dl className="grid gap-4 rounded-md bg-superficie p-4 sm:grid-cols-3">
          <div>
            <dt className="t-etiqueta text-tinta-suave">Para</dt>
            <dd className="font-semibold break-words">
              {d.contactoNombre ?? (
                <span className="font-normal text-tinta-suave">Elige un cliente</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="t-etiqueta text-tinta-suave">Válida hasta</dt>
            <dd className="font-semibold">
              {d.validaHasta ? fechaLarga(d.validaHasta) : `${d.validezDias} días desde el envío`}
            </dd>
          </div>
          <div>
            <dt className="t-etiqueta text-tinta-suave">Moneda</dt>
            <dd className="font-semibold">Pesos chilenos (CLP)</dd>
            <dd className="t-pequeno text-tinta-suave">{etiquetaMoneda}</dd>
          </div>
        </dl>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[15px]">
            <caption className="sr-only">Detalle de la cotización</caption>
            <thead>
              <tr className="border-b border-borde">
                <th scope="col" className="t-etiqueta py-2 pr-3 text-tinta-suave">
                  Detalle
                </th>
                <th scope="col" className="t-etiqueta px-3 py-2 text-right text-tinta-suave">
                  Cant.
                </th>
                <th scope="col" className="t-etiqueta px-3 py-2 text-right text-tinta-suave">
                  Precio
                </th>
                <th scope="col" className="t-etiqueta py-2 pl-3 text-right text-tinta-suave">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody>
              {d.lineas.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-tinta-suave">
                    Aún no hay productos ni servicios.
                  </td>
                </tr>
              ) : (
                d.lineas.map((l, i) => (
                  <tr key={i} className="border-b border-borde align-top">
                    <td className="py-3 pr-3">
                      <span className="font-medium break-words">{l.nombre || "Sin nombre"}</span>
                      <span className="t-pequeno block text-tinta-suave">{l.unidad}</span>
                    </td>
                    <td className="monto px-3 py-3 text-right">{l.cantidad}</td>
                    <td className="monto px-3 py-3 text-right">{formatoCLP(l.precioNeto)}</td>
                    <td className="monto py-3 pl-3 text-right font-medium">
                      {formatoCLP(l.precioNeto * l.cantidad)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto grid w-full max-w-xs gap-1.5">
          <Fila etiqueta="Neto" valor={formatoCLP(d.totales.neto)} />
          {d.totales.descuento > 0 ? (
            <Fila
              etiqueta={`Descuento (${d.descuentoPct} %)`}
              valor={`−${formatoCLP(d.totales.descuento)}`}
            />
          ) : null}
          {d.modo !== "exento" ? (
            <Fila etiqueta={`IVA (${IVA_PCT} %)`} valor={formatoCLP(d.totales.iva)} />
          ) : null}
          <div className="mt-1 flex items-baseline justify-between border-t border-borde pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className="monto text-[22px] leading-7 font-bold">{formatoCLP(d.totales.total)}</dd>
          </div>
        </dl>

        {d.condiciones ? (
          <section>
            <h3 className="t-etiqueta text-tinta-suave">Condiciones y notas</h3>
            <p className="mt-1 break-words whitespace-pre-line">{d.condiciones}</p>
          </section>
        ) : null}
        {d.aceptacion ? (
          <section
            aria-label="Aceptación del cliente"
            className="rounded-md border border-exito/30 bg-exito-suave px-4 py-3"
          >
            <p className="t-etiqueta text-exito">Aceptada por el cliente</p>
            <p className="font-semibold break-words">{d.aceptacion.nombre}</p>
            <p className="t-pequeno text-tinta-suave">{fechaLarga(d.aceptacion.fecha)}</p>
          </section>
        ) : null}
      </div>
      {/* Barra de identidad: sobre ella irá la firma del negocio (fase 6). */}
      <div aria-hidden className="h-3 bg-naranjo-500" />
    </article>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-tinta-suave">{etiqueta}</dt>
      <dd className="monto">{valor}</dd>
    </div>
  );
}
