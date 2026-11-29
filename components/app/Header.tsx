import { DropdownMenu } from "radix-ui";
import { ChevronDown, FileText, Package, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoNegocio } from "./LogoNegocio";

export type Pestana = "cotizaciones" | "contactos" | "productos" | "ajustes";

const PESTANAS = [
  { id: "cotizaciones", etiqueta: "Cotizaciones", Icono: FileText },
  { id: "contactos", etiqueta: "Contactos", Icono: Users },
  { id: "productos", etiqueta: "Productos", Icono: Package },
  { id: "ajustes", etiqueta: "Ajustes", Icono: Settings },
] as const;

export type NegocioActual = { slug: string; nombre: string; rut: string; logoVariante: number };
export type UsuarioActual = { nombre: string; avatarUrl?: string | null };

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

function Avatar({ usuario }: { usuario: UsuarioActual }) {
  return usuario.avatarUrl ? (
    <img src={usuario.avatarUrl} alt="" className="size-9 rounded-full object-cover" />
  ) : (
    <span
      aria-hidden
      className="inline-flex size-9 items-center justify-center rounded-full bg-tinta text-[13px] font-bold text-blanco"
    >
      {iniciales(usuario.nombre)}
    </span>
  );
}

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
            className="hidden h-8 w-auto md:block"
          />
          <img src="/brand/isotipo.svg" alt="CotizacionDigital" className="h-8 w-auto md:hidden" />
        </a>

        <a
          href="/negocios"
          className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md border border-borde py-1.5 pr-2.5 pl-1.5 hover:bg-naranjo-50"
        >
          <LogoNegocio rut={negocio.rut} nombre={negocio.nombre} variante={negocio.logoVariante} />
          <span className="min-w-0 max-w-40 truncate font-semibold">{negocio.nombre}</span>
          <ChevronDown aria-hidden className="size-4 text-tinta-suave" />
          <span className="sr-only">Cambiar de negocio</span>
        </a>

        <nav aria-label="Secciones del negocio" className="hidden flex-1 gap-1 md:flex">
          {PESTANAS.map(({ id, etiqueta }) => (
            <a
              key={id}
              href={`${base}/${id}`}
              aria-current={activa === id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full px-4 py-2 font-semibold transition-colors duration-150",
                activa === id
                  ? "bg-naranjo-50 text-naranjo-800"
                  : "text-tinta-suave hover:bg-naranjo-50 hover:text-naranjo-800",
              )}
            >
              {etiqueta}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden font-medium md:inline">{usuario.nombre}</span>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              aria-label="Menú de tu cuenta"
              className="inline-flex size-11 items-center justify-center rounded-full"
            >
              <Avatar usuario={usuario} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 min-w-52 rounded-md border border-borde bg-blanco p-1 shadow-flotante"
              >
                <DropdownMenu.Item asChild>
                  <a
                    href="https://franciscosolis.cl"
                    className="flex min-h-11 items-center rounded-sm px-3 outline-none data-[highlighted]:bg-naranjo-50"
                  >
                    Mi cuenta en franciscosolis.cl
                  </a>
                </DropdownMenu.Item>
                <DropdownMenu.Item asChild>
                  {/* Ruta real en la fase 2 (SSO). */}
                  <a
                    href="/auth/logout"
                    className="flex min-h-11 items-center rounded-sm px-3 outline-none data-[highlighted]:bg-naranjo-50"
                  >
                    Cerrar sesión
                  </a>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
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
