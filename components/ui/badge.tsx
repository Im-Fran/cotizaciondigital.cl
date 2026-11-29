import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Insignias de estado de una cotización. `rechazada` no estaba en el kit base: usa peligro.
const badgeVariants = cva(
  "t-etiqueta inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 before:size-1.5 before:rounded-full before:bg-current",
  {
    variants: {
      estado: {
        borrador: "bg-superficie text-tinta-suave ring-1 ring-borde ring-inset",
        enviada: "bg-naranjo-50 text-naranjo-800",
        aceptada: "bg-exito-suave text-exito",
        rechazada: "bg-peligro-suave text-peligro",
        vencida: "bg-aviso-suave text-aviso",
        anulada: "bg-peligro-suave text-peligro",
      },
    },
  },
);

export type EstadoCotizacion = NonNullable<VariantProps<typeof badgeVariants>["estado"]>;

export function Insignia({
  estado,
  className,
  children,
}: {
  estado: EstadoCotizacion;
  className?: string;
  children?: React.ReactNode;
}) {
  return <span className={cn(badgeVariants({ estado }), className)}>{children ?? estado}</span>;
}
