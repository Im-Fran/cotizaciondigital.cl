import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SeccionNegocio, useNegocio } from "@/components/app/SeccionNegocio";
import { FormContacto } from "@/components/catalogo/FormContacto";
import { ImportarContactos } from "@/components/catalogo/ImportarContactos";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CampoTexto, Interruptor } from "@/components/ui/campos";
import { useArchivarContacto, useContactos, type ContactoDatos } from "@/lib/queries";
import { useIniciarCotizacion } from "@/lib/iniciar-cotizacion";
import { cn } from "@/lib/utils";
import { formatearRut, formatoCLP } from "@/shared/formato";
import { telefonoParaMostrar } from "@/shared/mascaras";

const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/** Texto sin tildes y en minúsculas, para buscar "penalolen" y encontrar "Peñalolén". */
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default function Page() {
  const { negocio, puedeEditar } = useNegocio();
  const [archivados, setArchivados] = useState(false);
  const { data: contactos, isPending, isError, refetch } = useContactos(negocio.slug, archivados);
  const [q, setQ] = useState("");
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<{ contacto: ContactoDatos | null } | null>(null);
  const [importando, setImportando] = useState(false);

  const filtrados = useMemo(() => {
    const t = plano(q.trim()).replace(/[.\s-]/g, "");
    if (!t) return contactos ?? [];
    return (contactos ?? []).filter((c) =>
      [c.nombre, c.rut ?? "", c.correo ?? "", c.nombreAtencion ?? ""].some((v) =>
        plano(v)
          .replace(/[.\s-]/g, "")
          .includes(t),
      ),
    );
  }, [contactos, q]);

  const seleccionado = filtrados.find((c) => c.id === seleccionId) ?? null;

  return (
    <SeccionNegocio activa="contactos">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-titulo-1">Contactos</h1>
          <p className="mt-1 text-tinta-suave">
            Las personas y empresas a las que les envías cotizaciones.
          </p>
        </div>
        {puedeEditar ? (
          <div className="flex gap-3">
            <Button variant="secundario" onClick={() => setImportando(true)}>
              Importar CSV
            </Button>
            <Button onClick={() => setFormulario({ contacto: null })}>
              <Plus aria-hidden /> Agregar contacto
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden p-0">
          <div className="grid gap-3 border-b border-borde p-4">
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 z-10 size-5 -translate-y-1/2 text-tinta-suave"
              />
              <CampoTexto
                label="Buscar contactos"
                type="search"
                value={q}
                onChange={setQ}
                placeholder="Buscar por nombre, RUT o correo"
                className="[&>label]:sr-only [&_input]:pl-10"
              />
            </div>
            <Interruptor isSelected={archivados} onChange={setArchivados}>
              Ver archivados
            </Interruptor>
          </div>
          {isPending ? (
            <p className="p-6 text-tinta-suave">Cargando contactos…</p>
          ) : isError ? (
            <div className="p-6">
              <p role="alert" className="text-peligro">
                No pudimos cargar los contactos.
              </p>
              <Button variant="secundario" className="mt-3" onClick={() => refetch()}>
                Reintentar
              </Button>
            </div>
          ) : filtrados.length === 0 ? (
            <div className="p-8 text-center">
              <p className="t-subtitulo">
                {q
                  ? "No encontramos contactos con esa búsqueda"
                  : archivados
                    ? "No tienes contactos archivados"
                    : "Aún no tienes contactos"}
              </p>
              {!q && !archivados ? (
                <p className="mt-1 text-tinta-suave">
                  Agrega el primero o importa una planilla CSV para empezar a cotizar.
                </p>
              ) : null}
            </div>
          ) : (
            <ul>
              {filtrados.map((c) => (
                <li key={c.id} className="border-b border-borde last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setSeleccionId(c.id)}
                    aria-pressed={c.id === seleccionId}
                    className={cn(
                      "flex min-h-16 w-full items-center gap-4 border-l-4 px-4 py-3 text-left transition-colors duration-150 hover:bg-naranjo-50/60",
                      c.id === seleccionId
                        ? "border-naranjo-500 bg-naranjo-50"
                        : "border-transparent",
                    )}
                  >
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-naranjo-100 font-bold text-naranjo-800"
                    >
                      {iniciales(c.nombre)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.nombre}</span>
                      <span className="t-pequeno block truncate text-tinta-suave">
                        {[c.nombreAtencion, c.correo].filter(Boolean).join(" · ") ||
                          "Sin correo todavía"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {seleccionado ? (
          <Detalle
            contacto={seleccionado}
            slug={negocio.slug}
            puedeEditar={puedeEditar}
            onEditar={() => setFormulario({ contacto: seleccionado })}
          />
        ) : (
          <Card className="hidden text-tinta-suave lg:block">
            Elige un contacto de la lista para ver sus datos.
          </Card>
        )}
      </div>

      <FormContacto
        slug={negocio.slug}
        abierto={!!formulario}
        contacto={formulario?.contacto}
        onCerrar={() => setFormulario(null)}
        onGuardado={setSeleccionId}
      />
      <ImportarContactos
        slug={negocio.slug}
        abierto={importando}
        onCerrar={() => setImportando(false)}
      />
    </SeccionNegocio>
  );
}

function Detalle({
  contacto: c,
  slug,
  puedeEditar,
  onEditar,
}: {
  contacto: ContactoDatos;
  slug: string;
  puedeEditar: boolean;
  onEditar: () => void;
}) {
  const archivar = useArchivarContacto(slug);
  const { iniciar, cargando } = useIniciarCotizacion(slug);
  const filas: [string, string | null][] = [
    ["Contacto", c.nombreAtencion],
    ["Correo", c.correo],
    ["Teléfono", telefonoParaMostrar(c.telefono) || null],
    ["Dirección", c.direccion],
    ["Con copia", c.correosCopia.join(", ") || null],
    ["Notas", c.notas],
  ];
  return (
    <Card aria-label={`Datos de ${c.nombre}`} className="grid gap-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-naranjo-500 text-lg font-bold text-tinta"
        >
          {iniciales(c.nombre)}
        </span>
        <div className="min-w-0">
          <h2 className="t-titulo-2 break-words">{c.nombre}</h2>
          {c.rut ? (
            <p className="monto t-pequeno text-tinta-suave">RUT {formatearRut(c.rut)}</p>
          ) : null}
        </div>
      </div>
      <dl className="grid grid-cols-[88px_1fr] gap-x-4 gap-y-2">
        {filas.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-tinta-suave">{k}</dt>
            <dd className="font-medium break-words">{v ?? "—"}</dd>
          </div>
        ))}
      </dl>
      {/* Cifras de las cotizaciones vigentes (sin borradores ni anuladas). */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md bg-superficie p-4">
          <p className="t-pequeno text-tinta-suave">Cotizado</p>
          <p className="monto font-bold">{formatoCLP(c.stats.cotizado)}</p>
        </div>
        <div className="rounded-md bg-superficie p-4">
          <p className="t-pequeno text-tinta-suave">Aceptadas</p>
          <p className="monto font-bold">
            {c.stats.aceptadas} de {c.stats.cotizaciones}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {puedeEditar && !c.archivado ? (
          <Button
            className="flex-1"
            disabled={cargando}
            onClick={() => iniciar({ contactoId: c.id })}
          >
            {cargando ? "Creando…" : "Cotizarle"}
          </Button>
        ) : null}
        {puedeEditar ? (
          <>
            <Button variant="secundario" onClick={onEditar}>
              Editar
            </Button>
            <Button
              variant="fantasma"
              disabled={archivar.isPending}
              onClick={() =>
                archivar.mutate(
                  { id: c.id, archivado: !c.archivado },
                  {
                    onSuccess: () =>
                      toast.success(c.archivado ? "Contacto restaurado" : "Contacto archivado"),
                    onError: () => toast.error("No pudimos actualizar el contacto"),
                  },
                )
              }
            >
              {c.archivado ? "Restaurar" : "Archivar"}
            </Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
