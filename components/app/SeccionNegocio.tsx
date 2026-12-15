import { useData } from "vike-react/useData";
import { usePageContext } from "vike-react/usePageContext";
import { AppShell, type Pestana } from "./Header";
import type { Data } from "../../pages/n/@negocio/+data";

/** Marco de una pestaña del negocio. Las pantallas reales llegan en las fases 3 a 6. */
export function SeccionNegocio({
  activa,
  titulo,
  children,
}: {
  activa: Pestana;
  titulo: string;
  children?: React.ReactNode;
}) {
  const { negocio } = useData<Data>();
  const { user } = usePageContext();
  return (
    <AppShell
      negocio={negocio}
      usuario={{ nombre: user?.nombre ?? "", avatarUrl: user?.avatarUrl }}
      activa={activa}
    >
      <h1 className="t-titulo-1">{titulo}</h1>
      {children ?? (
        <p className="mt-3 text-tinta-suave">Esta sección se construye en una próxima fase.</p>
      )}
    </AppShell>
  );
}
