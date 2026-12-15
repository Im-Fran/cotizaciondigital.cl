import { ChevronDown, FileText, Package, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoNegocio } from "./LogoNegocio";
import { MenuUsuario, type UsuarioActual } from "./MenuUsuario";

export type Pestana = "cotizaciones" | "contactos" | "productos" | "ajustes";

const PESTANAS = [
  { id: "cotizaciones", etiqueta: "Cotizaciones", Icono: FileText },
  { id: "contactos", etiqueta: "Contactos", Icono: Users },
  { id: "productos", etiqueta: "Productos", Icono: Package },
  { id: "ajustes", etiqueta: "Ajustes", Icono: Settings },
] as const;

export type NegocioActual = {
  id: string;
  slug: string;
  nombre: string;
  rut: string;
  logoVariante: number;
  logoTipo: "generado" | "propio";
};

/** Encabezado compartido (spec 10): 72 px, logo, selector de negocio, pestañas en píldora y menú de usuario. */
export function Header({
  negocio,
  usuario,
  activa,
}: {
  negocio: NegocioActual;
  usuario: UsuarioActual;
  activa: Pestana;
}) {
  const base = `/n/${negocio.slug}`;
  return (
    <header className="sticky top-0 z-40 border-b border-borde bg-blanco">
      <div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center gap-3 px-4 py-3 md:gap-6 md:px-8">
        <a
          href={`${base}/cotizaciones`}
          aria-label="CotizacionDigital, ir a Cotizaciones"
          className="shrink-0"
        >
          <img
            src="/brand/logo-horizontal.svg"
            alt="CotizacionDigital"
            className="hidden h-8 w-auto lg:block"
          />
          <img src="/brand/isotipo.svg" alt="CotizacionDigital" className="h-8 w-auto lg:hidden" />
        </a>

        <a
          href="/negocios"
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-md border border-borde py-1.5 pr-2.5 pl-1.5 hover:bg-naranjo-50"
        >
          <LogoNegocio negocio={negocio} />
          <span className="max-w-28 truncate lg:max-w-48 font-semibold">{negocio.nombre}</span>
          <ChevronDown aria-hidden className="size-4 text-tinta-suave" />
          <span className="sr-only">Cambiar de negocio</span>
        </a>

        <nav aria-label="Secciones del negocio" className="hidden min-w-0 flex-1 gap-1 md:flex">
          {PESTANAS.map(({ id, etiqueta }) => (
            <a
              key={id}
              href={`${base}/${id}`}
              aria-current={activa === id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full px-3 py-2 lg:px-4 font-semibold transition-colors duration-150",
                activa === id
                  ? "bg-naranjo-50 text-naranjo-800"
                  : "text-tinta-suave hover:bg-naranjo-50 hover:text-naranjo-800",
              )}
            >
              {etiqueta}
            </a>
          ))}
        </nav>

        <MenuUsuario usuario={usuario} />
      </div>
    </header>
  );
}

/** En móvil las pestañas pasan a una barra inferior fija con ícono y etiqueta. */
export function BarraInferior({ negocio, activa }: { negocio: NegocioActual; activa: Pestana }) {
  return (
    <nav
      aria-label="Secciones del negocio"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-borde bg-blanco pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {PESTANAS.map(({ id, etiqueta, Icono }) => (
        <a
          key={id}
          href={`/n/${negocio.slug}/${id}`}
          aria-current={activa === id ? "page" : undefined}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold",
            activa === id ? "text-naranjo-800" : "text-tinta-suave",
          )}
        >
          <Icono aria-hidden className="size-5" />
          {etiqueta}
        </a>
      ))}
    </nav>
  );
}

/** Marco de las pantallas autenticadas dentro de un negocio. */
export function AppShell(props: {
  negocio: NegocioActual;
  usuario: UsuarioActual;
  activa: Pestana;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <Header negocio={props.negocio} usuario={props.usuario} activa={props.activa} />
      <main className="mx-auto max-w-[1280px] px-4 py-8 pb-24 md:px-8 md:pb-8">
        {props.children}
      </main>
      <BarraInferior negocio={props.negocio} activa={props.activa} />
    </div>
  );
}
