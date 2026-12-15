import { useData } from "vike-react/useData";
import { usePageContext } from "vike-react/usePageContext";
import { puedeEditar } from "@/shared/roles";
import { AppShell, type Pestana } from "./Header";
import type { Data } from "../../pages/n/@negocio/+data";

/** Negocio actual y permisos del usuario, tal como los autorizó el servidor en `+data.ts`. */
export function useNegocio() {
  const { negocio, roles } = useData<Data>();
  return { negocio, roles, puedeEditar: puedeEditar(roles) };
}

/** Marco de una pestaña del negocio (encabezado, barra inferior y contenedor). */
export function SeccionNegocio({
  activa,
  children,
}: {
  activa: Pestana;
  children: React.ReactNode;
}) {
  const { negocio } = useNegocio();
  const { user } = usePageContext();
  return (
    <AppShell
      negocio={negocio}
      usuario={{ nombre: user?.nombre ?? "", avatarUrl: user?.avatarUrl }}
      activa={activa}
    >
      {children}
    </AppShell>
  );
}

/** Pestañas que aún no se construyen. */
export function SeccionPendiente({ activa, titulo }: { activa: Pestana; titulo: string }) {
  return (
    <SeccionNegocio activa={activa}>
      <h1 className="t-titulo-1">{titulo}</h1>
      <p className="mt-3 text-tinta-suave">Esta sección se construye en una próxima fase.</p>
    </SeccionNegocio>
  );
}
