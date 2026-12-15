import { navigate } from "vike/client/router";
import { toast } from "sonner";
import { erroresDeApi } from "./formularios";
import { useCrearCotizacion } from "./queries";

/**
 * Crea un borrador (con el siguiente folio) y abre el editor. La usan "Nueva cotización", "Cotizarle"
 * (contacto) y "Cotizar" (producto). Se crea al presionar, no al abrir una página: así un refresco o
 * un doble render no consumen folios de más.
 */
export function useIniciarCotizacion(slug: string) {
  const crear = useCrearCotizacion(slug);
  return {
    cargando: crear.isPending,
    iniciar: async (opts: { contactoId?: string | null; productoId?: string | null } = {}) => {
      if (crear.isPending) return;
      try {
        const { id } = await crear.mutateAsync(opts);
        await navigate(`/n/${slug}/cotizaciones/${id}`);
      } catch (e) {
        toast.error(erroresDeApi(e).general ?? "No pudimos crear la cotización.");
      }
    },
  };
}
