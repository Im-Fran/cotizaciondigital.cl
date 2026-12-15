import { Toaster as Sonner } from "sonner";

/** Un solo <Toaster /> en el layout raíz (pages/+Layout.tsx). Colores de marca. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        style: {
          background: "var(--blanco)",
          color: "var(--tinta)",
          border: "1px solid var(--borde)",
          borderRadius: "var(--radius-md)",
          fontFamily: "var(--font-sans)",
        },
      }}
    />
  );
}
