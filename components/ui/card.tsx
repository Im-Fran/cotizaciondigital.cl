import * as React from "react";
import { cn } from "@/lib/utils";

/** Tarjeta blanca, borde `borde`, radio 16 y sombra de tarjeta. */
export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-lg border border-borde bg-blanco p-6 shadow-tarjeta", className)}
      {...props}
    />
  );
}
