import "./tailwind.css";
import { Toaster } from "@/components/ui/sonner";

// Layout raíz: solo lo verdaderamente global. Un único <Toaster /> para todo el sitio.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <footer className="t-pequeno px-4 py-3 text-center text-tinta-suave print:hidden">
        CotizacionDigital <span className="monto">v{__APP_VERSION__}</span>
      </footer>
      <Toaster />
    </>
  );
}
