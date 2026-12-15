import { usePageContext } from "vike-react/usePageContext";
import { Button } from "@/components/ui/button";

/** Página de error. Un negocio ajeno y uno inexistente muestran exactamente lo mismo (404). */
export default function Page() {
  const { is404 } = usePageContext();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <img src="/brand/logo-horizontal.svg" alt="CotizacionDigital" className="h-10 w-auto" />
      <h1 className="t-titulo-1">{is404 ? "No encontramos esta página" : "Algo salió mal"}</h1>
      <p className="text-tinta-suave">
        {is404
          ? "Puede que el enlace esté mal escrito o que no tengas acceso a este negocio."
          : "Estamos revisando el problema. Inténtalo de nuevo en unos minutos."}
      </p>
      <Button asChild>
        <a href="/negocios">Ir a mis negocios</a>
      </Button>
    </main>
  );
}
