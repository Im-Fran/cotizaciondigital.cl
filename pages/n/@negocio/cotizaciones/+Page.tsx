import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { usePageContext } from "vike-react/usePageContext";
import { SeccionNegocio, useNegocio } from "@/components/app/SeccionNegocio";
import { Insignia } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CampoTexto } from "@/components/ui/campos";
import { Table, Td, Th } from "@/components/ui/table";
import { useIniciarCotizacion } from "@/lib/iniciar-cotizacion";
import { useCotizaciones, type ResumenCotizacion } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ESTADOS, type EstadoCotizacion } from "@/shared/estados";
import { fechaCorta } from "@/shared/fechas";
import { formatoCLP } from "@/shared/formato";

const ETIQUETAS: Record<EstadoCotizacion, string> = {
  borrador: "Borrador",
  enviada: "Enviada",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  vencida: "Vencida",
  anulada: "Anulada",
};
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

const esEstado = (v: string | null): v is EstadoCotizacion =>
  !!v && (ESTADOS as readonly string[]).includes(v);

/** Filtros iniciales desde la URL (`?estado=&q=&pagina=`): se puede compartir o recargar un listado filtrado. */
function filtrosDeUrl(search: Record<string, string>) {
  return {
    estado: esEstado(search.estado ?? null) ? (search.estado as EstadoCotizacion) : null,
    q: search.q ?? "",
    pagina: Math.max(1, Number(search.pagina) || 1),
  };
}

export default function Page() {
  const { negocio, puedeEditar } = useNegocio();
  const { urlParsed } = usePageContext();
  const [filtros, setFiltros] = useState(() => filtrosDeUrl(urlParsed.search));
  // La búsqueda se manda con una pausa de 300 ms para no consultar en cada tecla.
  const [busqueda, setBusqueda] = useState(filtros.q);
  const { iniciar, cargando } = useIniciarCotizacion(negocio.slug);
  const consulta = useCotizaciones(negocio.slug, filtros);
  const { data, isPending, isError, isFetching } = consulta;
  const [mes] = useState(() => MESES[new Date().getMonth()]);

  useEffect(() => {
    const t = setTimeout(
      () => setFiltros((f) => (f.q === busqueda ? f : { ...f, q: busqueda, pagina: 1 })),
      300,
    );
    return () => clearTimeout(t);
  }, [busqueda]);

  // Refleja los filtros en la URL sin recargar la página.
  useEffect(() => {
    const p = new URLSearchParams();
    if (filtros.estado) p.set("estado", filtros.estado);
    if (filtros.q) p.set("q", filtros.q);
    if (filtros.pagina > 1) p.set("pagina", String(filtros.pagina));
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${p.size ? `?${p}` : ""}`,
    );
  }, [filtros]);

  const ind = data?.indicadores;

  const paginas = data ? Math.max(1, Math.ceil(data.total / data.porPagina)) : 1;

  return (
    <SeccionNegocio activa="cotizaciones">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-titulo-1">Cotizaciones</h1>
          <p className="mt-1 text-tinta-suave">Todo lo que has cotizado y en qué va cada una.</p>
        </div>
        {puedeEditar ? (
          <Button onClick={() => iniciar()} disabled={cargando}>
            <Plus aria-hidden /> {cargando ? "Creando…" : "Nueva cotización"}
          </Button>
        ) : null}
      </div>

      <section
        aria-label="Resumen"
        className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Indicador
          titulo="Esperando respuesta"
          valor={ind ? String(ind.esperando.cantidad) : "—"}
          detalle={ind ? `por ${formatoCLP(ind.esperando.monto)}` : ""}
        />
        <Indicador
          titulo={`Aceptado en ${mes}`}
          valor={ind ? formatoCLP(ind.aceptadoMes.monto) : "—"}
          detalle={
            ind
              ? `${ind.aceptadoMes.cantidad} cotización${ind.aceptadoMes.cantidad === 1 ? "" : "es"}`
              : ""
          }
          detalleClase="text-exito"
        />
        <Indicador
          titulo="Tasa de aceptación"
          valor={ind ? (ind.tasaAceptacion === null ? "—" : `${ind.tasaAceptacion} %`) : "—"}
          detalle={ind?.tasaAceptacion === null ? "aún sin respuestas" : "últimos 90 días"}
        />
        <Indicador
          titulo="Vence esta semana"
          valor={ind ? String(ind.venceSemana.cantidad) : "—"}
          detalle={
            ind?.venceSemana.proxima ? `La más próxima: ${fechaCorta(ind.venceSemana.proxima)}` : ""
          }
          alerta
        />
      </section>

      <Card className="mt-8 overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-borde p-4">
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Filtrar por estado</legend>
            {([null, ...ESTADOS] as (EstadoCotizacion | null)[]).map((e) => {
              const n = data?.conteos[e ?? "todas"];
              return (
                <button
                  key={e ?? "todas"}
                  type="button"
                  aria-pressed={filtros.estado === e}
                  onClick={() => setFiltros((f) => ({ ...f, estado: e, pagina: 1 }))}
                  className={cn(
                    "min-h-11 rounded-full border px-4 font-medium transition-colors duration-150",
                    filtros.estado === e
                      ? "border-tinta bg-tinta text-blanco"
                      : "border-borde bg-blanco hover:bg-naranjo-50",
                  )}
                >
                  {e ? ETIQUETAS[e] : "Todas"}{" "}
                  {n !== undefined ? <span className="monto ml-1 opacity-70">{n}</span> : null}
                </button>
              );
            })}
          </fieldset>
          <div className="relative w-full sm:w-72">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 z-10 size-5 -translate-y-1/2 text-tinta-suave"
            />
            <CampoTexto
              label="Buscar cotizaciones"
              type="search"
              value={busqueda}
              onChange={setBusqueda}
              placeholder="Buscar por cliente o folio"
              className="[&>label]:sr-only [&_input]:pl-10"
            />
          </div>
        </div>

        {isPending ? (
          <output className="block p-6 text-tinta-suave">Cargando cotizaciones…</output>
        ) : isError ? (
          <div className="p-6">
            <p role="alert" className="text-peligro">
              No pudimos cargar las cotizaciones.
            </p>
            <Button variant="secundario" className="mt-3" onClick={() => void consulta.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : data.filas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="t-subtitulo">
              {filtros.q || filtros.estado
                ? "No hay cotizaciones con esos filtros"
                : "Aún no tienes cotizaciones"}
            </p>
            {!filtros.q && !filtros.estado ? (
              <p className="mt-1 text-tinta-suave">
                Crea la primera: elige un cliente, agrega tus productos y envíala.
              </p>
            ) : null}
          </div>
        ) : (
          <div aria-busy={isFetching}>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <Th>Folio</Th>
                    <Th>Cliente</Th>
                    <Th>Emitida</Th>
                    <Th>Válida hasta</Th>
                    <Th numeric>Total</Th>
                    <Th>Estado</Th>
                    <Th>
                      <span className="sr-only">Acciones</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {data.filas.map((c) => (
                    <tr key={c.id}>
                      <Td className="monto font-semibold whitespace-nowrap">
                        {c.codigo}
                        {c.version > 1 ? (
                          <span className="t-pequeno ml-1 font-normal text-tinta-suave">
                            v{c.version}
                          </span>
                        ) : null}
                      </Td>
                      <Td>
                        <span className="block font-medium">
                          {c.contactoNombre ?? (
                            <span className="font-normal text-tinta-suave">Sin cliente</span>
                          )}
                        </span>
                        <span className="t-pequeno text-tinta-suave">
                          {c.lineas} ítem{c.lineas === 1 ? "" : "s"}
                        </span>
                      </Td>
                      <Td className="whitespace-nowrap">{fechaCorta(c.creadoEn)}</Td>
                      <Td className="whitespace-nowrap">
                        {c.validaHasta ? fechaCorta(c.validaHasta) : "—"}
                      </Td>
                      <Td numeric className="font-semibold whitespace-nowrap">
                        {formatoCLP(c.total)}
                      </Td>
                      <Td>
                        <Insignia estado={c.estadoVisible} />
                      </Td>
                      <Td>
                        <a
                          href={`/n/${negocio.slug}/cotizaciones/${c.id}`}
                          className="inline-flex min-h-11 items-center font-semibold text-naranjo-700 hover:text-naranjo-800"
                        >
                          Abrir<span className="sr-only"> {c.codigo}</span>
                        </a>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.filas.map((c) => (
                <li key={c.id} className="border-b border-borde last:border-b-0">
                  <TarjetaMovil c={c} href={`/n/${negocio.slug}/cotizaciones/${c.id}`} />
                </li>
              ))}
            </ul>
            {paginas > 1 ? (
              <nav
                aria-label="Paginación"
                className="flex items-center justify-between gap-3 border-t border-borde p-4"
              >
                <Button
                  variant="secundario"
                  disabled={filtros.pagina <= 1}
                  onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina - 1 }))}
                >
                  Anterior
                </Button>
                <span className="monto text-tinta-suave">
                  Página {data.pagina} de {paginas}
                </span>
                <Button
                  variant="secundario"
                  disabled={filtros.pagina >= paginas}
                  onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina + 1 }))}
                >
                  Siguiente
                </Button>
              </nav>
            ) : null}
          </div>
        )}
      </Card>
    </SeccionNegocio>
  );
}

function Indicador({
  titulo,
  valor,
  detalle,
  detalleClase,
  alerta,
}: {
  titulo: string;
  valor: string;
  detalle: string;
  detalleClase?: string;
  alerta?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-5 shadow-tarjeta",
        alerta ? "border-aviso/30 bg-aviso-suave" : "border-borde bg-blanco",
      )}
    >
      <p className={cn("t-pequeno", alerta ? "font-semibold text-aviso" : "text-tinta-suave")}>
        {titulo}
      </p>
      <p className="monto mt-2 text-[28px] leading-8 font-bold">{valor}</p>
      <p className={cn("t-pequeno mt-1", detalleClase ?? "text-tinta-suave")}>{detalle || " "}</p>
    </div>
  );
}

function TarjetaMovil({ c, href }: { c: ResumenCotizacion; href: string }) {
  return (
    <a href={href} className="grid gap-2 p-4 hover:bg-naranjo-50/60">
      <div className="flex items-start justify-between gap-3">
        <span className="monto font-semibold">
          {c.codigo}
          {c.version > 1 ? (
            <span className="t-pequeno ml-1 font-normal text-tinta-suave">v{c.version}</span>
          ) : null}
        </span>
        <Insignia estado={c.estadoVisible} />
      </div>
      <p className="font-medium">
        {c.contactoNombre ?? <span className="font-normal text-tinta-suave">Sin cliente</span>}
      </p>
      <div className="flex items-end justify-between gap-3 text-tinta-suave">
        <span className="t-pequeno">
          {fechaCorta(c.creadoEn)} · {c.lineas} ítem{c.lineas === 1 ? "" : "s"}
        </span>
        <span className="monto text-[17px] font-bold text-tinta">{formatoCLP(c.total)}</span>
      </div>
    </a>
  );
}
