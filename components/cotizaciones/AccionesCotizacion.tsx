import { useState } from "react";
import { navigate } from "vike/client/router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { erroresDeApi } from "@/lib/formularios";
import { useAnularCotizacion, useNuevaVersion } from "@/lib/queries";

/** Anular una cotización, con confirmación: no se puede deshacer. Sirve para borradores, enviadas y aceptadas. */
export function AnularCotizacion({
  slug,
  id,
  codigo,
}: {
  slug: string;
  id: string;
  codigo: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const anular = useAnularCotizacion(slug);
  return (
    <>
      <Button variant="peligro" onClick={() => setAbierto(true)}>
        Anular cotización
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent
          title="¿Anular esta cotización?"
          description={`La cotización ${codigo} quedará anulada y tu cliente ya no podrá responderla. Esto no se puede deshacer.`}
        >
          <div className="flex justify-end gap-3">
            <Button variant="secundario" onClick={() => setAbierto(false)}>
              No, volver
            </Button>
            <Button
              variant="peligro"
              disabled={anular.isPending}
              onClick={async () => {
                try {
                  await anular.mutateAsync(id);
                  toast.success("Cotización anulada");
                  setAbierto(false);
                } catch (e) {
                  toast.error(erroresDeApi(e).general ?? "No pudimos anular la cotización.");
                }
              }}
            >
              {anular.isPending ? "Anulando…" : "Sí, anular"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Editar una ya enviada: crea una versión nueva (mismo folio, versión + 1) y abre su editor. */
export function NuevaVersion({ slug, id }: { slug: string; id: string }) {
  const nueva = useNuevaVersion(slug);
  return (
    <Button
      disabled={nueva.isPending}
      onClick={async () => {
        try {
          const { id: nuevoId } = await nueva.mutateAsync(id);
          toast.success("Creamos una versión nueva para editar");
          await navigate(`/n/${slug}/cotizaciones/${nuevoId}`);
        } catch (e) {
          toast.error(erroresDeApi(e).general ?? "No pudimos crear la versión nueva.");
        }
      }}
    >
      {nueva.isPending ? "Creando…" : "Editar (crear versión nueva)"}
    </Button>
  );
}
