import { RefreshCw, Upload } from "lucide-react";
import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { navigate } from "vike/client/router";
import { LogoNegocio } from "@/components/app/LogoNegocio";
import { TopBar } from "@/components/app/TopBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { ApiError, api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { formatearRut } from "@/shared/formato";
import { crearNegocioSchema } from "@/shared/schemas/negocio";

type Errores = Partial<Record<"nombre" | "rut" | "logo" | "general", string>>;
const MAX_BYTES = 2 * 1024 * 1024;
const TIPOS = ["image/png", "image/jpeg", "image/svg+xml"];

function OpcionLogo({
  valor,
  actual,
  onElegir,
  titulo,
  texto,
}: {
  valor: "generado" | "propio";
  actual: string;
  onElegir: (v: "generado" | "propio") => void;
  titulo: string;
  texto: string;
}) {
  const activa = actual === valor;
  return (
    <label
      className={cn(
        "block cursor-pointer rounded-lg border-2 p-4 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-naranjo-700",
        activa ? "border-naranjo-700 bg-naranjo-50" : "border-borde hover:bg-naranjo-50/50",
      )}
    >
      <input
        type="radio"
        name="logoTipo"
        value={valor}
        checked={activa}
        onChange={() => onElegir(valor)}
        className="sr-only"
      />
      <span className="block font-semibold">{titulo}</span>
      <span className="t-pequeno text-tinta-suave">{texto}</span>
    </label>
  );
}

export default function Page() {
  const [nombre, setNombre] = useState("");
  const [rut, setRut] = useState("");
  const [logoTipo, setLogoTipo] = useState<"generado" | "propio">("generado");
  const [variante, setVariante] = useState(0);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  // Vista previa del archivo subido; se libera la URL al cambiar o desmontar.
  const urlArchivo = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
  useEffect(
    () => () => {
      if (urlArchivo) URL.revokeObjectURL(urlArchivo);
    },
    [urlArchivo],
  );

  function elegirArchivo(f: File | undefined | null) {
    if (!f) return;
    if (!TIPOS.includes(f.type))
      return setErrores((e) => ({ ...e, logo: "Sube un logo en PNG, SVG o JPG." }));
    if (f.size > MAX_BYTES) return setErrores((e) => ({ ...e, logo: "El logo pesa más de 2 MB." }));
    setErrores((e) => ({ ...e, logo: undefined }));
    setArchivo(f);
  }
  const alSoltar = (ev: DragEvent) => {
    ev.preventDefault();
    setArrastrando(false);
    elegirArchivo(ev.dataTransfer.files[0]);
  };

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const parsed = crearNegocioSchema.safeParse({ nombre, rut, logoTipo, logoVariante: variante });
    const nuevos: Errores = {};
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      if (f.nombre?.[0]) nuevos.nombre = f.nombre[0];
      if (f.rut?.[0]) nuevos.rut = f.rut[0];
    }
    if (logoTipo === "propio" && !archivo) nuevos.logo = "Sube tu logo o elige que generemos uno.";
    if (Object.keys(nuevos).length) return setErrores(nuevos);

    const form = new FormData();
    form.set("nombre", nombre);
    form.set("rut", rut);
    form.set("logoTipo", logoTipo);
    form.set("logoVariante", String(variante));
    if (logoTipo === "propio" && archivo) form.set("logo", archivo);
    setEnviando(true);
    setErrores({});
    try {
      const { slug } = await api<{ slug: string }>("/api/negocios", { method: "POST", body: form });
      await navigate(`/n/${slug}/cotizaciones`);
    } catch (e) {
      const err = e instanceof ApiError ? e : null;
      setErrores({
        nombre: err?.details?.nombre?.[0],
        rut: err?.details?.rut?.[0],
        logo: err?.details?.logo?.[0],
        general: err && !err.details ? err.message : undefined,
      });
      setEnviando(false);
    }
  }

  const negocioVista = { rut: rut || "0", nombre: nombre || "Tu negocio", logoVariante: variante };
  return (
    <div className="min-h-dvh">
      <TopBar volver={{ href: "/negocios", texto: "Volver a mis negocios" }} />
      <main className="mx-auto max-w-5xl px-4 py-12 md:px-8">
        <p className="t-etiqueta text-naranjo-800">Paso 1 de 1</p>
        <h1 className="t-titulo-1 mt-2">Crea tu negocio</h1>
        <p className="mt-3 text-tinta-suave">
          Con estos datos armamos el encabezado de tus cotizaciones. Puedes completar dirección,
          giro y firma después, en Ajustes.
        </p>

        <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_340px]">
          <Card className="p-6 md:p-8">
            <form onSubmit={enviar} noValidate className="grid gap-6">
              <Field
                label="Nombre del negocio"
                htmlFor="nombre"
                help="Como quieres que lo vean tus clientes."
                error={errores.nombre}
              >
                <Input
                  id="nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  maxLength={80}
                  autoComplete="organization"
                  aria-invalid={!!errores.nombre}
                  aria-describedby={errores.nombre ? "nombre-error" : "nombre-help"}
                />
              </Field>
              <Field
                label="RUT"
                htmlFor="rut"
                help="De la empresa o persona natural que emite. Con puntos y guion."
                error={errores.rut}
              >
                <Input
                  id="rut"
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  onBlur={() => rut && setRut(formatearRut(rut))}
                  inputMode="text"
                  autoComplete="off"
                  className="monto"
                  aria-invalid={!!errores.rut}
                  aria-describedby={errores.rut ? "rut-error" : "rut-help"}
                />
              </Field>

              <fieldset>
                <legend className="mb-1.5 text-[13px] leading-[18px] font-medium">Logo</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <OpcionLogo
                    valor="generado"
                    actual={logoTipo}
                    onElegir={setLogoTipo}
                    titulo="Generar uno"
                    texto="Abstracto, con los colores de CotizacionDigital"
                  />
                  <OpcionLogo
                    valor="propio"
                    actual={logoTipo}
                    onElegir={setLogoTipo}
                    titulo="Subir el mío"
                    texto="PNG, SVG o JPG, ideal cuadrado"
                  />
                </div>
                {logoTipo === "propio" ? (
                  // Arrastrar y soltar es solo una comodidad con el mouse: el teclado y los lectores de
                  // pantalla usan el <input type="file"> de adentro.
                  // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setArrastrando(true);
                    }}
                    onDragLeave={() => setArrastrando(false)}
                    onDrop={alSoltar}
                    className={cn(
                      "mt-3 flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-6 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-naranjo-700",
                      arrastrando ? "border-naranjo-700 bg-naranjo-50" : "border-borde-campo",
                    )}
                  >
                    <Upload aria-hidden className="size-6 text-naranjo-700" />
                    <span className="font-semibold">
                      {archivo ? archivo.name : "Arrastra tu logo aquí o elige un archivo"}
                    </span>
                    <span className="t-pequeno text-tinta-suave">Máximo 2 MB</span>
                    <input
                      type="file"
                      accept={TIPOS.join(",")}
                      className="sr-only"
                      onChange={(e) => elegirArchivo(e.target.files?.[0])}
                    />
                  </label>
                ) : null}
                {errores.logo ? (
                  <p role="alert" className="t-pequeno mt-2 text-peligro">
                    {errores.logo}
                  </p>
                ) : null}
              </fieldset>

              {errores.general ? (
                <p role="alert" className="rounded-md bg-peligro-suave px-4 py-3 text-peligro">
                  {errores.general}
                </p>
              ) : null}
              <div className="flex justify-end gap-3 border-t border-borde pt-6">
                <Button asChild variant="secundario">
                  <a href="/negocios">Cancelar</a>
                </Button>
                <Button type="submit" disabled={enviando}>
                  {enviando ? "Creando…" : "Crear negocio"}
                </Button>
              </div>
            </form>
          </Card>

          <aside aria-label="Vista previa">
            <p className="t-etiqueta mb-3 text-tinta-suave">Así se verá en tus cotizaciones</p>
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <LogoNegocio
                  negocio={negocioVista}
                  size={72}
                  src={logoTipo === "propio" ? (urlArchivo ?? undefined) : undefined}
                />
                <div className="min-w-0">
                  <p className="t-subtitulo break-words">{negocioVista.nombre}</p>
                  <p className="monto t-pequeno text-tinta-suave">RUT {rut || "00.000.000-0"}</p>
                </div>
              </div>
              <div aria-hidden className="mt-6 grid gap-2">
                <span className="h-2.5 w-full rounded-full bg-borde" />
                <span className="h-2.5 w-3/5 rounded-full bg-borde" />
                <span className="h-2.5 w-4/5 rounded-full bg-borde" />
              </div>
              {logoTipo === "generado" ? (
                <Button
                  type="button"
                  variant="secundario"
                  className="mt-6"
                  onClick={() => setVariante(Math.floor(Math.random() * 10000))}
                >
                  <RefreshCw aria-hidden /> Generar otra variante
                </Button>
              ) : null}
            </Card>
            <p className="t-pequeno mt-4 text-tinta-suave">
              El logo generado usa tu RUT como semilla: siempre sale igual para tu negocio, y puedes
              probar otras variantes.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
