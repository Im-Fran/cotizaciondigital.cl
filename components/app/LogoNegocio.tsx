import { logoSemillaSVG } from "@/shared/logo-semilla";

/** Logo generado del negocio (semilla = RUT, o nombre si no hay RUT). Se incrusta como data URI. */
export function LogoNegocio({
  rut,
  nombre,
  variante = 0,
  size = 28,
}: {
  rut: string;
  nombre: string;
  variante?: number;
  size?: number;
}) {
  const svg = logoSemillaSVG(rut, nombre, variante);
  return (
    <img
      src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-md"
    />
  );
}
