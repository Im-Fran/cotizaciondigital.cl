import { ArrowRight, Plus, Store } from "lucide-react";
import { useData } from "vike-react/useData";
import { usePageContext } from "vike-react/usePageContext";
import { LogoNegocio } from "@/components/app/LogoNegocio";
import { TopBar } from "@/components/app/TopBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatearRut } from "@/shared/formato";
import type { Data } from "./+data";

export default function Page() {
  const { negocios, ultimoNegocioId } = useData<Data>();
  const { user } = usePageContext();
  const primerNombre = user?.nombre.split(" ")[0] ?? "";
  // El último negocio usado va primero y marcado: es el que casi siempre se quiere abrir.
  const ordenados = [...negocios].sort(
    (a, b) => Number(b.id === ultimoNegocioId) - Number(a.id === ultimoNegocioId),
  );
  return (
    <div className="min-h-dvh">
      <TopBar usuario={user ?? undefined} />
      <main className="mx-auto max-w-5xl px-4 py-12 md:px-8">
        <h1 className="t-titulo-1">Hola, {primerNombre}. ¿Con qué negocio trabajas hoy?</h1>
        <p className="mt-3 max-w-3xl text-tinta-suave">
          Cada negocio tiene sus propias cotizaciones, contactos y productos. Puedes cambiar de
          negocio cuando quieras desde el encabezado.
        </p>
        {negocios.length === 0 ? (
          <div className="mt-10 flex flex-col items-center rounded-lg border border-dashed border-borde-campo bg-blanco px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-lg bg-naranjo-50 text-naranjo-700">
              <Store aria-hidden className="size-7" />
            </span>
            <h2 className="t-titulo-2 mt-5">Aún no tienes negocios</h2>
            <p className="mt-2 max-w-md text-tinta-suave">
              Crea tu negocio con nombre y RUT para empezar a cotizar. El logo es opcional: si no
              tienes, te generamos uno.
            </p>
            <Button asChild className="mt-6">
              <a href="/negocios/nuevo">Crear mi negocio</a>
            </Button>
          </div>
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ordenados.map((n) => (
              <li key={n.id}>
                <Card className="flex h-full flex-col p-0">
                  <a
                    href={`/n/${n.slug}/cotizaciones`}
                    className="group flex h-full flex-col rounded-lg p-6"
                  >
                    <LogoNegocio negocio={n} size={52} />
                    <h2 className="t-subtitulo mt-5">{n.nombre}</h2>
                    <p className="monto t-pequeno text-tinta-suave">RUT {formatearRut(n.rut)}</p>
                    <div className="mt-auto flex items-center justify-between border-t border-borde pt-4 mt-6">
                      <span className="t-pequeno text-tinta-suave">
                        {n.id === ultimoNegocioId ? "Último que usaste" : " "}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-naranjo-700 group-hover:text-naranjo-800">
                        Entrar <ArrowRight aria-hidden className="size-4" />
                      </span>
                    </div>
                  </a>
                </Card>
              </li>
            ))}
            <li>
              <a
                href="/negocios/nuevo"
                className="flex h-full min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-borde-campo text-naranjo-700 hover:bg-naranjo-50"
              >
                <Plus aria-hidden className="size-8" />
                <span className="font-semibold">Crear otro negocio</span>
              </a>
            </li>
          </ul>
        )}
      </main>
    </div>
  );
}
