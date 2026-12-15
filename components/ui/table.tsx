import * as React from "react";
import { cn } from "@/lib/utils";

// En móvil las tablas pasan a tarjetas: cada fila usa `data-label` en sus celdas para rotularlas.
export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full border-collapse text-left text-[15px]", className)} {...props} />
    </div>
  );
}
export function Th({
  className,
  numeric,
  ...props
}: React.ComponentProps<"th"> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "t-etiqueta border-b border-borde px-4 py-3 text-tinta-suave",
        numeric && "text-right",
        className,
      )}
      {...props}
    />
  );
}
export function Td({
  className,
  numeric,
  ...props
}: React.ComponentProps<"td"> & { numeric?: boolean }) {
  return (
    <td
      className={cn("border-b border-borde px-4 py-3", numeric && "monto text-right", className)}
      {...props}
    />
  );
}
