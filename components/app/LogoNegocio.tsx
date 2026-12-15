import { logoSemillaSVG } from "@/shared/logo-semilla";

export type LogoDatos = {
  id?: string;
  rut: string;
  nombre: string;
  logoVariante: number;
  logoTipo?: "generado" | "propio";
};

/** Logo del negocio. Propio: se sirve desde /api/logo/:id. Generado: se calcula en línea con la semilla. */
export function LogoNegocio({
  negocio,
  size = 28,
  src,
}: {
  negocio: LogoDatos;
  size?: number;
  src?: string;
}) {
  const url =
    src ??
    (negocio.logoTipo === "propio" && negocio.id
      ? `/api/logo/${negocio.id}`
      : `data:image/svg+xml;utf8,${encodeURIComponent(logoSemillaSVG(negocio.rut, negocio.nombre, negocio.logoVariante))}`);
  return (
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-md object-contain"
    />
  );
}
