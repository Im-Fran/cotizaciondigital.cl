import { useData } from "vike-react/useData";
import { HojaCotizacion } from "@/components/cotizaciones/HojaCotizacion";
import type { Data } from "./+data";

/** Solo la hoja, sin encabezado, acciones ni estado: el PDF es el documento tal como se envió. */
export default function Page() {
  const { vista: v } = useData<Data>();
  return (
    <main className="bg-blanco p-0">
      <HojaCotizacion
        emisor={v.emisor}
        codigo={v.codigo}
        fecha={v.enviadaEn ?? v.validaHasta ?? new Date(0)}
        validaHasta={v.validaHasta}
        validezDias={v.validezDias}
        contactoNombre={v.contacto?.nombre ?? null}
        lineas={v.lineas}
        descuentoPct={v.descuentoPct}
        totales={v.totales}
        modo={v.impuestoModo}
        condiciones={v.condiciones}
      />
    </main>
  );
}
