import * as React from "react";
import { cn } from "@/lib/utils";

// Campos: borde `borde-campo` (contraste de control), radio 10, foco naranjo-700 + anillo naranjo-100.
const control =
  "w-full rounded-md border border-borde-campo bg-blanco px-3 text-[15px] text-tinta placeholder:text-tinta-suave transition-colors duration-150 focus-visible:border-naranjo-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-naranjo-100 aria-[invalid=true]:border-peligro disabled:opacity-45";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 py-2", className)} {...props} />;
}

/** `<select>` nativo con estilo de marca: accesible y con el selector del sistema en móvil. */
export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(control, "h-11 appearance-none pr-9", className)} {...props} />;
}

type FieldProps = {
  label: string;
  /** El `id` del control: une `<label>`, ayuda y error con `aria-describedby`. */
  htmlFor: string;
  help?: string;
  error?: string;
  children: React.ReactNode;
};

/** Etiqueta + control + ayuda/error. El control debe llevar `id={htmlFor}`; el error se anuncia. */
export function Field({ label, htmlFor, help, error, children }: FieldProps) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] leading-[18px] font-medium text-tinta">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="t-pequeno text-peligro">
          {error}
        </p>
      ) : help ? (
        <p id={`${htmlFor}-help`} className="t-pequeno text-tinta-suave">
          {help}
        </p>
      ) : null}
    </div>
  );
}
