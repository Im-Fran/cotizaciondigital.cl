import {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { Indicadores } from "@/shared/indicadores";
import type { Conteos, CotizacionDetalle, CotizacionResumen } from "@/server/cotizaciones/service";
import type { EstadoCotizacion } from "@/shared/estados";
import type { GuardarCotizacionInput } from "@/shared/schemas/cotizacion";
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
  recurso: "contactos" | "productos" | "cotizaciones",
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

// ───────────────────────── Cotizaciones ─────────────────────────

/** Fechas que el servidor manda como texto ISO y aquí se vuelven `Date`. */
const f = (v: string | null): Date | null => (v ? new Date(v) : null);

export type ResumenCotizacion = Omit<CotizacionResumen, "validaHasta" | "creadoEn"> & {
  validaHasta: Date | null;
  creadoEn: Date;
};
export type DetalleCotizacion = Omit<
  CotizacionDetalle,
  "validaHasta" | "creadoEn" | "actualizadoEn" | "enviadaEn" | "respondidaEn"
> & {
  validaHasta: Date | null;
  creadoEn: Date;
  actualizadoEn: Date;
  enviadaEn: Date | null;
  respondidaEn: Date | null;
};

export type Emisor = {
  id: string;
  nombre: string;
  rut: string;
  razonSocial: string | null;
  giro: string | null;
  direccion: string | null;
  telefono: string | null;
  correoRespuesta: string | null;
  logoTipo: "generado" | "propio";
  logoVariante: number;
  impuestoModo: "iva_sobre_neto" | "iva_incluido" | "exento";
};

export type AccionesCotizacion = { editar: boolean; nuevaVersion: boolean; anular: boolean };
export type FiltrosCotizaciones = { estado: EstadoCotizacion | null; q: string; pagina: number };

type ListaJson = {
  conteos: Conteos;
  filas: (Omit<CotizacionResumen, "validaHasta" | "creadoEn"> & {
    validaHasta: string | null;
    creadoEn: string;
  })[];
  total: number;
  pagina: number;
  porPagina: number;
  indicadores: Omit<Indicadores, "venceSemana"> & {
    venceSemana: { cantidad: number; proxima: string | null };
  };
};

export const useCotizaciones = (slug: string, filtros: FiltrosCotizaciones) =>
  useQuery({
    queryKey: ["cotizaciones", slug, "lista", filtros],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const q = new URLSearchParams();
      if (filtros.estado) q.set("estado", filtros.estado);
      if (filtros.q.trim()) q.set("q", filtros.q.trim());
      if (filtros.pagina > 1) q.set("pagina", String(filtros.pagina));
      const d = await api<ListaJson>(`${base(slug)}/cotizaciones${q.size ? `?${q}` : ""}`);
      return {
        ...d,
        filas: d.filas.map((r): ResumenCotizacion => ({
          ...r,
          validaHasta: f(r.validaHasta),
          creadoEn: new Date(r.creadoEn),
        })),
        indicadores: {
          ...d.indicadores,
          venceSemana: {
            ...d.indicadores.venceSemana,
            proxima: f(d.indicadores.venceSemana.proxima),
          },
        },
      };
    },
  });

type DetalleJson = {
  cotizacion: Omit<
    CotizacionDetalle,
    "validaHasta" | "creadoEn" | "actualizadoEn" | "enviadaEn" | "respondidaEn"
  > & {
    validaHasta: string | null;
    creadoEn: string;
    actualizadoEn: string;
    enviadaEn: string | null;
    respondidaEn: string | null;
  };
  acciones: AccionesCotizacion;
  emisor: Emisor;
};

const detalle = (d: DetalleJson) => ({
  cotizacion: {
    ...d.cotizacion,
    validaHasta: f(d.cotizacion.validaHasta),
    creadoEn: new Date(d.cotizacion.creadoEn),
    actualizadoEn: new Date(d.cotizacion.actualizadoEn),
    enviadaEn: f(d.cotizacion.enviadaEn),
    respondidaEn: f(d.cotizacion.respondidaEn),
  } as DetalleCotizacion,
  acciones: d.acciones,
  emisor: d.emisor,
});

/** El editor lee una vez y manda sus cambios: sin refresco automático que pise lo que se está escribiendo. */
export const useCotizacion = (slug: string, id: string) =>
  useQuery({
    queryKey: ["cotizaciones", slug, "detalle", id],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => detalle(await api<DetalleJson>(`${base(slug)}/cotizaciones/${id}`)),
  });

export const useCrearCotizacion = (slug: string) =>
  useMutacion(
    "cotizaciones",
    slug,
    (opts: { contactoId?: string | null; productoId?: string | null } = {}) =>
      api<{ id: string }>(`${base(slug)}/cotizaciones`, json("POST", opts)),
  );

/** Autoguardado: no invalida el detalle (el editor ya tiene lo último) pero sí la lista. */
export const useGuardarCotizacion = (slug: string, id: string) => {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (datos: GuardarCotizacionInput) =>
      detalle(await api<DetalleJson>(`${base(slug)}/cotizaciones/${id}`, json("PATCH", datos))),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ["cotizaciones", slug, "lista"] }),
  });
};

export const useNuevaVersion = (slug: string) =>
  useMutacion("cotizaciones", slug, (id: string) =>
    api<{ id: string }>(`${base(slug)}/cotizaciones/${id}/nueva-version`, json("POST", {})),
  );

export const useAnularCotizacion = (slug: string) =>
  useMutacion("cotizaciones", slug, (id: string) =>
    api(`${base(slug)}/cotizaciones/${id}/anular`, json("POST", {})),
  );

export type ResultadoEnvio = {
  id: string;
  enlace: string;
  correo: { enviado: boolean; a?: string; conPdf?: boolean };
};

export const useEnviarCotizacion = (slug: string) =>
  useMutacion("cotizaciones", slug, (id: string) =>
    api<ResultadoEnvio>(`${base(slug)}/cotizaciones/${id}/enviar`, json("POST", {})),
  );
