import { usePageContext } from "vike-react/usePageContext";
import { SeccionNegocio, useNegocio } from "@/components/app/SeccionNegocio";
import { EditorCotizacion } from "@/components/cotizaciones/EditorCotizacion";
import { VistaCotizacion } from "@/components/cotizaciones/VistaCotizacion";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { useCotizacion } from "@/lib/queries";

/** `/n/:negocio/cotizaciones/:id`: editor si es un borrador vigente; si no, vista de solo lectura. */
export default function Page() {
  const { negocio } = useNegocio();
  const { routeParams } = usePageContext();
  const id = routeParams.id!;
  const consulta = useCotizacion(negocio.slug, id);
  const { data, isPending, error } = consulta;

  return (
    <SeccionNegocio activa="cotizaciones">
      {isPending ? (
        <output className="block text-tinta-suave">Cargando la cotización…</output>
      ) : error ? (
        <div>
          <p role="alert" className="t-subtitulo">
            {error instanceof ApiError && error.status === 404
              ? "No encontramos esta cotización."
              : "No pudimos cargar la cotización."}
          </p>
          <div className="mt-4 flex gap-3">
            <Button asChild variant="secundario">
              <a href={`/n/${negocio.slug}/cotizaciones`}>Volver a cotizaciones</a>
            </Button>
            {!(error instanceof ApiError && error.status === 404) ? (
              <Button onClick={() => void consulta.refetch()}>Reintentar</Button>
            ) : null}
          </div>
        </div>
      ) : data.acciones.editar ? (
        // `key` por id: al pasar de una versión a otra se reinicia todo el estado del editor.
        <EditorCotizacion
          key={id}
          slug={negocio.slug}
          cotizacion={data.cotizacion}
          emisor={data.emisor}
          acciones={data.acciones}
        />
      ) : (
        <VistaCotizacion
          slug={negocio.slug}
          cotizacion={data.cotizacion}
          emisor={data.emisor}
          acciones={data.acciones}
        />
      )}
    </SeccionNegocio>
  );
}
