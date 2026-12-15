import { QueryProvider } from "@/lib/queries";

// Un solo cliente de TanStack Query para todas las pestañas del negocio.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}
