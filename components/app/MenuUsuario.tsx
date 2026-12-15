import { DropdownMenu } from "radix-ui";

export type UsuarioActual = { nombre: string; avatarUrl?: string | null };

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function Avatar({ usuario }: { usuario: UsuarioActual }) {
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

const item =
  "flex min-h-11 w-full items-center rounded-sm px-3 text-left outline-none data-[highlighted]:bg-naranjo-50";

/** Nombre + avatar con menú: cuenta en franciscosolis.cl y cierre de sesión (POST con comprobación de origen). */
export function MenuUsuario({ usuario }: { usuario: UsuarioActual }) {
  return (
    <div className="ml-auto flex items-center gap-3">
      <span className="hidden whitespace-nowrap font-medium xl:inline">{usuario.nombre}</span>
      {/* El cierre de sesión es un POST nativo: el servidor borra la sesión y la cookie. */}
      <form id="form-logout" method="post" action="/auth/logout" />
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
              <a href="https://franciscosolis.cl" className={item}>
                Mi cuenta en franciscosolis.cl
              </a>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild>
              <button type="submit" form="form-logout" className={item}>
                Cerrar sesión
              </button>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
