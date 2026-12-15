import type { Config } from "vike/types";

// Catálogo interno de componentes: no se indexa. Se retira de producción en la fase 7 si no hace falta.
export default { title: "Componentes · CotizacionDigital", robots: "noindex" } as Config & {
  robots: string;
};
