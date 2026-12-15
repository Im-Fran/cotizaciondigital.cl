import { FileUp } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Selector } from "@/components/ui/campos";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, Td, Th } from "@/components/ui/table";
import { erroresDeApi } from "@/lib/formularios";
import { useImportarContactos } from "@/lib/queries";
import {
  CAMPOS_CONTACTO,
  parsearCsv,
  sugerirMapeo,
  type CampoContacto,
  type TablaCsv,
} from "@/shared/csv";
import { contactoSchema } from "@/shared/schemas/catalogo";

const ETIQUETAS: Record<CampoContacto, string> = {
  nombre: "Nombre",
  rut: "RUT",
  nombreAtencion: "Persona de atención",
  correo: "Correo",
  telefono: "Teléfono",
  direccion: "Dirección",
  correosCopia: "Correos con copia",
  notas: "Notas",
};
const NINGUNO = "ninguno";
const MAX_BYTES = 1024 * 1024;

/** Importar contactos desde un CSV: elige el archivo, mapea las columnas, revisa la vista previa y confirma. */
export function ImportarContactos({
  slug,
  abierto,
  onCerrar,
}: {
  slug: string;
  abierto: boolean;
  onCerrar: () => void;
}) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent
        title="Importar contactos desde CSV"
        description="Sube una planilla exportada a CSV (desde Excel o Google Sheets). La primera fila debe tener los títulos de las columnas."
        className="max-h-[90dvh] max-w-3xl overflow-y-auto"
      >
        {abierto ? <Cuerpo slug={slug} onCerrar={onCerrar} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Cuerpo({ slug, onCerrar }: { slug: string; onCerrar: () => void }) {
  const [tabla, setTabla] = useState<TablaCsv | null>(null);
  const [mapeo, setMapeo] = useState<(CampoContacto | null)[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{
    creados: number;
    errores: { fila: number; mensaje: string }[];
  } | null>(null);
  const importar = useImportarContactos(slug);

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    if (archivo.size > MAX_BYTES) return setError("El archivo pesa más de 1 MB.");
    const t = parsearCsv(await archivo.text(), 500);
    if (!t.encabezados.length || !t.filas.length)
      return setError("No encontramos filas en el archivo. Revisa que tenga títulos y datos.");
    setError(null);
    setTabla(t);
    setMapeo(sugerirMapeo(t.encabezados));
  }

  // Filas ya convertidas a contactos según el mapeo, con su validación para la vista previa.
  const filas = useMemo(() => {
    if (!tabla) return [];
    return tabla.filas.map((f, i) => {
      const dato: Record<string, string> = {};
      mapeo.forEach((campo, col) => {
        if (campo) dato[campo] = (f[col] ?? "").trim();
      });
      const r = contactoSchema.safeParse(dato);
      return {
        n: i + 1,
        dato,
        error: r.success ? null : (r.error.issues[0]?.message ?? "Fila inválida"),
      };
    });
  }, [tabla, mapeo]);

  const mapeaNombre = mapeo.includes("nombre");
  const buenas = filas.filter((f) => !f.error);

  async function confirmar() {
    try {
      const r = await importar.mutateAsync(buenas.map((f) => f.dato));
      setResultado(r);
      if (r.creados)
        toast.success(
          `${r.creados} contacto${r.creados === 1 ? "" : "s"} importado${r.creados === 1 ? "" : "s"}`,
        );
    } catch (e) {
      setError(erroresDeApi(e).general ?? "No pudimos importar. Inténtalo otra vez.");
    }
  }

  if (resultado) {
    return (
      <div className="grid gap-4">
        <p className="t-subtitulo">
          Se importaron {resultado.creados} contacto{resultado.creados === 1 ? "" : "s"}.
        </p>
        {resultado.errores.length ? (
          <div>
            <p className="font-medium">
              No se pudieron importar {resultado.errores.length} fila(s):
            </p>
            <ul className="mt-2 max-h-48 list-disc overflow-auto pl-5 text-tinta-suave">
              {resultado.errores.map((e) => (
                <li key={`${e.fila}-${e.mensaje}`}>
                  Fila {e.fila}: {e.mensaje}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button onClick={onCerrar}>Listo</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-borde-campo px-4 py-5 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-naranjo-700">
        <FileUp aria-hidden className="size-6 text-naranjo-700" />
        <span className="font-semibold">
          {tabla ? "Elegir otro archivo" : "Elegir un archivo CSV"}
        </span>
        <span className="t-pequeno text-tinta-suave">
          Hasta 500 filas y 1 MB. Acepta comas o punto y coma.
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => elegir(e.target.files?.[0])}
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-md bg-peligro-suave px-4 py-3 text-peligro">
          {error}
        </p>
      ) : null}

      {tabla ? (
        <>
          <section>
            <h3 className="t-subtitulo">1. Elige qué es cada columna</h3>
            <p className="t-pequeno mb-3 text-tinta-suave">
              Ya sugerimos un orden según los títulos. Las columnas sin uso se ignoran.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {tabla.encabezados.map((h, col) => (
                <Selector
                  key={`${col}-${h}`}
                  label={`Columna «${h || `Columna ${col + 1}`}»`}
                  value={mapeo[col] ?? NINGUNO}
                  onChange={(id) =>
                    setMapeo((m) =>
                      m.map((c, i) =>
                        i === col ? (id === NINGUNO ? null : (id as CampoContacto)) : c,
                      ),
                    )
                  }
                  opciones={[
                    { id: NINGUNO, etiqueta: "No importar" },
                    ...CAMPOS_CONTACTO.map((c) => ({ id: c, etiqueta: ETIQUETAS[c] })),
                  ]}
                />
              ))}
            </div>
            {!mapeaNombre ? (
              <p role="alert" className="t-pequeno mt-2 text-peligro">
                Falta elegir la columna del nombre.
              </p>
            ) : null}
          </section>

          <section>
            <h3 className="t-subtitulo">2. Revisa la vista previa</h3>
            <p className="t-pequeno mb-3 text-tinta-suave">
              {buenas.length} de {filas.length} filas se pueden importar. Las marcadas en rojo se
              omiten.
            </p>
            <Table>
              <thead>
                <tr>
                  <Th>Fila</Th>
                  <Th>Nombre</Th>
                  <Th>RUT</Th>
                  <Th>Correo</Th>
                  <Th>Estado</Th>
                </tr>
              </thead>
              <tbody>
                {filas.slice(0, 8).map((f) => (
                  <tr key={f.n}>
                    <Td>{f.n}</Td>
                    <Td>{f.dato.nombre || "—"}</Td>
                    <Td>{f.dato.rut || "—"}</Td>
                    <Td>{f.dato.correo || "—"}</Td>
                    <Td className={f.error ? "text-peligro" : "text-exito"}>
                      {f.error ?? "Lista"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {filas.length > 8 ? (
              <p className="t-pequeno mt-2 text-tinta-suave">Y {filas.length - 8} filas más.</p>
            ) : null}
          </section>

          <div className="flex justify-end gap-3 border-t border-borde pt-4">
            <Button variant="secundario" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button
              onClick={confirmar}
              disabled={!mapeaNombre || !buenas.length || importar.isPending}
            >
              {importar.isPending
                ? "Importando…"
                : `Importar ${buenas.length} contacto${buenas.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
