import { Package, Plus } from "lucide-react";
import { useState } from "react";
import { SeccionNegocio, useNegocio } from "@/components/app/SeccionNegocio";
import { FormProducto } from "@/components/catalogo/FormProducto";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Interruptor } from "@/components/ui/campos";
import { useProductos, type ProductoDatos } from "@/lib/queries";
import { useIniciarCotizacion } from "@/lib/iniciar-cotizacion";
import { cn } from "@/lib/utils";
import { calcularTotales, formatoCLP } from "@/shared/formato";

const conIva = (precioNeto: number) => calcularTotales([{ precioNeto, cantidad: 1 }]).total;

export default function Page() {
  const { negocio, puedeEditar } = useNegocio();
  const { iniciar, cargando } = useIniciarCotizacion(negocio.slug);
  const [inactivos, setInactivos] = useState(false);
  const { data, isPending, isError, refetch } = useProductos(negocio.slug, inactivos);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [mostrarIva, setMostrarIva] = useState(false);
  const [formulario, setFormulario] = useState<{ producto: ProductoDatos | null } | null>(null);

  const categorias = data?.categorias ?? [];
  const productos = (data?.productos ?? []).filter((p) => !categoria || p.categoria === categoria);

  return (
    <SeccionNegocio activa="productos">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-titulo-1">Productos</h1>
          <p className="mt-1 text-tinta-suave">
            Tu catálogo. Lo que agregues aquí aparece al armar cada cotización.
          </p>
        </div>
        {puedeEditar ? (
          <Button onClick={() => setFormulario({ producto: null })}>
            <Plus aria-hidden /> Agregar producto
          </Button>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Filtrar por categoría</legend>
          {[null, ...categorias].map((c) => (
            <button
              key={c ?? "todos"}
              type="button"
              aria-pressed={categoria === c}
              onClick={() => setCategoria(c)}
              className={cn(
                "min-h-11 rounded-full border px-4 font-medium transition-colors duration-150",
                categoria === c
                  ? "border-tinta bg-tinta text-blanco"
                  : "border-borde bg-blanco hover:bg-naranjo-50",
              )}
            >
              {c ?? "Todos"}
            </button>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-x-6">
          <Interruptor isSelected={inactivos} onChange={setInactivos}>
            Ver desactivados
          </Interruptor>
          <Interruptor isSelected={mostrarIva} onChange={setMostrarIva}>
            Mostrar precios con IVA
          </Interruptor>
        </div>
      </div>

      {isPending ? (
        <p className="mt-8 text-tinta-suave">Cargando productos…</p>
      ) : isError ? (
        <div className="mt-8">
          <p role="alert" className="text-peligro">
            No pudimos cargar los productos.
          </p>
          <Button variant="secundario" className="mt-3" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : productos.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="t-subtitulo">
            {inactivos
              ? "No tienes productos desactivados"
              : categoria
                ? "No hay productos en esta categoría"
                : "Aún no tienes productos"}
          </p>
          {!inactivos && !categoria ? (
            <p className="mt-1 text-tinta-suave">
              Agrega lo que vendes para armar cotizaciones más rápido.
            </p>
          ) : null}
        </Card>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {productos.map((p) => (
            <li key={p.id}>
              <Card className={cn("flex h-full flex-col gap-4", !p.activo && "opacity-70")}>
                <div className="flex items-start justify-between">
                  <span
                    aria-hidden
                    className="flex size-11 items-center justify-center rounded-md bg-naranjo-50 text-naranjo-700"
                  >
                    <Package className="size-5" />
                  </span>
                  <span className="monto t-pequeno font-semibold text-tinta-suave">
                    {p.sku ?? ""}
                  </span>
                </div>
                <div>
                  <h2 className="t-subtitulo break-words">{p.nombre}</h2>
                  <p className="t-pequeno text-tinta-suave">
                    {[p.categoria, p.unidad].filter(Boolean).join(" · ")}
                  </p>
                  {!p.activo ? (
                    <p className="t-pequeno font-semibold text-aviso">Desactivado</p>
                  ) : null}
                </div>
                <div className="mt-auto flex items-end justify-between border-t border-borde pt-4">
                  <span className="t-pequeno text-tinta-suave">
                    {mostrarIva ? "Precio con IVA" : "Precio neto"}
                  </span>
                  <span className="monto text-[22px] leading-7 font-bold">
                    {formatoCLP(mostrarIva ? conIva(p.precioNeto) : p.precioNeto)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="t-pequeno text-tinta-suave">
                    Usado en {p.usos} {p.usos === 1 ? "cotización" : "cotizaciones"}
                  </span>
                  {puedeEditar ? (
                    <div className="flex">
                      {p.activo ? (
                        <Button
                          size="sm"
                          variant="fantasma"
                          disabled={cargando}
                          onClick={() => iniciar({ productoId: p.id })}
                        >
                          Cotizar<span className="sr-only"> {p.nombre}</span>
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="fantasma"
                        onClick={() => setFormulario({ producto: p })}
                      >
                        Editar<span className="sr-only"> {p.nombre}</span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <FormProducto
        slug={negocio.slug}
        abierto={!!formulario}
        producto={formulario?.producto}
        categorias={categorias}
        onCerrar={() => setFormulario(null)}
      />
    </SeccionNegocio>
  );
}
