import "./tailwind.css";
import { Toaster } from "@/components/ui/sonner";

// Layout raíz: solo lo verdaderamente global. Un único <Toaster /> para todo el sitio.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
