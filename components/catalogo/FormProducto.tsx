import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  CampoMonto,
  CampoSku,
  CampoSugerido,
  CampoTexto,
  Interruptor,
} from "@/components/ui/campos";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Errores, erroresDeApi, erroresDeZod } from "@/lib/formularios";
import { useGuardarProducto, type ProductoDatos } from "@/lib/queries";
import { mascaraMonto, parsearMonto } from "@/shared/mascaras";
import { productoSchema } from "@/shared/schemas/catalogo";

/** Alta y edición de producto en un modal. Valida con el mismo esquema Zod que el servidor. */
export function FormProducto({
  slug,
  abierto,
  onCerrar,
  producto,
  categorias,
}: {
  slug: string;
  abierto: boolean;
  onCerrar: () => void;
  producto?: ProductoDatos | null;
  /** Categorías existentes, para sugerirlas al escribir. */
  categorias: string[];
}) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent
        title={producto ? "Editar producto" : "Agregar producto"}
        description="Cambiar el nombre o el precio no modifica las cotizaciones que ya enviaste."
        className="max-h-[90dvh] overflow-y-auto"
      >
        {abierto ? (
          <Cuerpo
            key={producto?.id ?? "nuevo"}
            slug={slug}
            producto={producto}
            categorias={categorias}
            onCerrar={onCerrar}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Cuerpo({
  slug,
  producto,
  categorias,
  onCerrar,
}: {
  slug: string;
  producto?: ProductoDatos | null;
  categorias: string[];
  onCerrar: () => void;
}) {
  const [sku, setSku] = useState(producto?.sku ?? "");
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [unidad, setUnidad] = useState(producto?.unidad ?? "Por unidad");
  const [categoria, setCategoria] = useState(producto?.categoria ?? "");
  const [precio, setPrecio] = useState(producto ? mascaraMonto(String(producto.precioNeto)) : "");
  const [activo, setActivo] = useState(producto?.activo ?? true);
  const [errores, setErrores] = useState<Errores>({});
  const guardar = useGuardarProducto(slug);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const datos = {
      sku,
      nombre,
      unidad,
      categoria,
      precioNeto: parsearMonto(precio) ?? undefined,
      activo,
    };
    const parsed = productoSchema.safeParse(datos);
    if (!parsed.success) return setErrores(erroresDeZod(parsed.error));
    setErrores({});
    try {
      await guardar.mutateAsync({ id: producto?.id, datos: parsed.data });
      toast.success(producto ? "Producto actualizado" : "Producto agregado");
      onCerrar();
    } catch (e) {
      setErrores(erroresDeApi(e));
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <CampoSku
          label="Código"
          value={sku}
          onChange={setSku}
          error={errores.sku}
          description="Opcional. Ej.: PAN-001"
        />
        <CampoTexto
          label="Nombre"
          value={nombre}
          onChange={setNombre}
          error={errores.nombre}
          isRequired
          maxLength={120}
          autoComplete="off"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          label="Unidad"
          value={unidad}
          onChange={setUnidad}
          error={errores.unidad}
          description="Por unidad, Hogaza 800 g, Por hora…"
          maxLength={40}
          autoComplete="off"
        />
        <CampoSugerido
          label="Categoría"
          value={categoria}
          onChange={setCategoria}
          sugerencias={categorias}
          error={errores.categoria}
          description="Elige una o escribe una nueva."
        />
      </div>
      <CampoMonto
        label="Precio neto"
        value={precio}
        onChange={setPrecio}
        error={errores.precioNeto}
        description="En pesos, sin IVA."
        isRequired
      />
      {producto ? (
        <Interruptor isSelected={activo} onChange={setActivo}>
          Disponible para cotizar
        </Interruptor>
      ) : null}
      {errores.general ? (
        <p role="alert" className="rounded-md bg-peligro-suave px-4 py-3 text-peligro">
          {errores.general}
        </p>
      ) : null}
      <div className="flex justify-end gap-3 border-t border-borde pt-4">
        <Button type="button" variant="secundario" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardar.isPending}>
          {guardar.isPending ? "Guardando…" : producto ? "Guardar cambios" : "Agregar producto"}
        </Button>
      </div>
    </form>
  );
}
