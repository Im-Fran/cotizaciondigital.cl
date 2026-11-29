import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Alto 44–48 px (el prototipo manda sobre `.cd-btn` de 40 px; PROMPT.md §8.1). `naranjo-700` es el
// color de acción: botón primario con texto blanco (5,2:1). `naranjo-500` nunca lleva texto blanco.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primario: "bg-naranjo-700 text-blanco hover:bg-naranjo-800",
        secundario: "border-borde-campo bg-blanco text-tinta hover:bg-naranjo-50",
        fantasma: "text-naranjo-700 hover:bg-naranjo-50 hover:text-naranjo-800",
        peligro: "border-peligro bg-blanco text-peligro hover:bg-peligro-suave",
      },
      size: {
        md: "h-11 px-4 text-[15px]",
        lg: "h-12 px-6 text-[15px]",
        sm: "h-10 px-3 text-[13px]",
      },
    },
    defaultVariants: { variant: "primario", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
