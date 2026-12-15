import { MenuUsuario, type UsuarioActual } from "./MenuUsuario";

/** Barra superior de las pantallas previas a un negocio: logo y menú de usuario (o un enlace de salida). */
export function TopBar({
  usuario,
  volver,
}: {
  usuario?: UsuarioActual;
  volver?: { href: string; texto: string };
}) {
  return (
    <header className="border-b border-borde bg-blanco">
      <div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center gap-3 px-4 py-3 md:px-8">
        <a href="/negocios" aria-label="CotizacionDigital, ir a mis negocios">
          <img src="/brand/logo-horizontal.svg" alt="CotizacionDigital" className="h-8 w-auto" />
        </a>
        {volver ? (
          <a
            href={volver.href}
            className="ml-auto inline-flex min-h-11 items-center font-semibold text-naranjo-700 hover:text-naranjo-800"
          >
            ← {volver.texto}
          </a>
        ) : usuario ? (
          <MenuUsuario usuario={usuario} />
        ) : null}
      </div>
    </header>
  );
}
