import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { ContactoDatos } from "@/server/catalogo/contactos";
import type { ProductoDatos } from "@/server/catalogo/productos";
import { api } from "./api-client";

// Solo tipos del servidor: se borran al compilar y no llevan código del Worker al navegador.
export type { ContactoDatos, ProductoDatos };

/** Proveedor de TanStack Query para las secciones del negocio (datos del usuario, sin SSR de datos). */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } }),
  );
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}

const base = (slug: string) => `/api/n/${slug}`;

export const useContactos = (slug: string, archivados: boolean) =>
  useQuery({
    queryKey: ["contactos", slug, archivados],
    queryFn: async () =>
      (
        await api<{ contactos: ContactoDatos[] }>(
          `${base(slug)}/contactos${archivados ? "?archivados=1" : ""}`,
        )
      ).contactos,
  });

export const useProductos = (slug: string, inactivos: boolean) =>
  useQuery({
    queryKey: ["productos", slug, inactivos],
    queryFn: () =>
      api<{ productos: ProductoDatos[]; categorias: string[] }>(
        `${base(slug)}/productos${inactivos ? "?inactivos=1" : ""}`,
      ),
  });

const json = (metodo: string, cuerpo: unknown): RequestInit => ({
  method: metodo,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(cuerpo),
});

/** Mutación que, al terminar bien, refresca todas las listas de ese recurso del negocio. */
function useMutacion<T, V>(
  recurso: "contactos" | "productos",
  slug: string,
  fn: (v: V) => Promise<T>,
) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => cliente.invalidateQueries({ queryKey: [recurso, slug] }),
  });
}

export const useGuardarContacto = (slug: string) =>
  useMutacion("contactos", slug, ({ id, datos }: { id?: string; datos: unknown }) =>
    api<{ id: string }>(
      id ? `${base(slug)}/contactos/${id}` : `${base(slug)}/contactos`,
      json(id ? "PATCH" : "POST", datos),
    ),
  );

export const useArchivarContacto = (slug: string) =>
  useMutacion("contactos", slug, ({ id, archivado }: { id: string; archivado: boolean }) =>
    api(`${base(slug)}/contactos/${id}/archivar`, json("POST", { archivado })),
  );

export const useImportarContactos = (slug: string) =>
  useMutacion("contactos", slug, (filas: Record<string, unknown>[]) =>
    api<{ creados: number; errores: { fila: number; mensaje: string }[] }>(
      `${base(slug)}/contactos-importar`,
      json("POST", { filas }),
    ),
  );

export const useGuardarProducto = (slug: string) =>
  useMutacion("productos", slug, ({ id, datos }: { id?: string; datos: unknown }) =>
    api<{ id: string }>(
      id ? `${base(slug)}/productos/${id}` : `${base(slug)}/productos`,
      json(id ? "PATCH" : "POST", datos),
    ),
  );
