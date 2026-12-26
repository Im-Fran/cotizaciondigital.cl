import { Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FormContacto } from "@/components/catalogo/FormContacto";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CampoCantidad,
  CampoMonto,
  CampoTexto,
  ComboOpciones,
  Selector,
} from "@/components/ui/campos";
import { erroresDeApi } from "@/lib/formularios";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  useContactos,
  useEnviarCotizacion,
  useGuardarCotizacion,
  useProductos,
  type AccionesCotizacion,
  type DetalleCotizacion,
  type Emisor,
  type ResultadoEnvio,
} from "@/lib/queries";
import { cn } from "@/lib/utils";
import { fechaLarga } from "@/shared/fechas";
import { formatoCLP } from "@/shared/formato";
import { mascaraMonto, parsearMonto } from "@/shared/mascaras";
import { guardarCotizacionSchema } from "@/shared/schemas/cotizacion";
import { calcularCotizacion, precioSegunModo } from "@/shared/totales";
import { AnularCotizacion } from "./AccionesCotizacion";
import { HojaCotizacion } from "./HojaCotizacion";

type LineaForm = {
  key: string;
  productoId: string | null;
  nombre: string;
  unidad: string;
  cantidad: number;
  precio: string;
};
type Descuento = "0" | "5" | "10" | "15" | "otro";
type Form = {
  contactoId: string | null;
  validezDias: string;
  descuento: Descuento;
  descuentoOtro: string;
  condiciones: string;
  lineas: LineaForm[];
};
type Guardado = "guardado" | "pendiente" | "guardando" | "error" | "incompleto";

const PRESETS = ["0", "5", "10", "15"];
const nuevaKey = () => crypto.randomUUID();

function formDesdeDetalle(c: DetalleCotizacion): Form {
  const preset = PRESETS.includes(String(c.descuentoPct));
  return {
    contactoId: c.contactoId,
    validezDias: String(c.validezDias),
    descuento: preset ? (String(c.descuentoPct) as Descuento) : "otro",
    descuentoOtro: preset ? "" : String(c.descuentoPct),
    condiciones: c.condiciones ?? "",
    lineas: c.lineas.map((l) => ({
      key: l.id,
      productoId: l.productoId,
      nombre: l.nombre,
      unidad: l.unidad,
      cantidad: l.cantidad,
      precio: mascaraMonto(String(l.precioNeto)),
    })),
  };
}

const descuentoPct = (f: Form) =>
  f.descuento === "otro"
    ? Math.min(100, Math.max(0, Math.round(Number(f.descuentoOtro.replace(/\D/g, "")) || 0)))
    : Number(f.descuento);

const aPayload = (f: Form) => ({
  contactoId: f.contactoId,
  validezDias: Number(f.validezDias),
  descuentoPct: descuentoPct(f),
  condiciones: f.condiciones,
  // Una línea libre recién agregada, todavía sin nombre, no se guarda ni se muestra en la vista previa:
  // así no bloquea el guardado de las demás.
  lineas: f.lineas
    .filter((l) => l.nombre.trim() !== "")
    .map((l) => ({
      productoId: l.productoId,
      nombre: l.nombre,
      unidad: l.unidad,
      cantidad: l.cantidad,
      precioNeto: parsearMonto(l.precio) ?? 0,
    })),
});

/** Editor de un borrador: formulario a la izquierda, vista previa en vivo a la derecha (pestañas en móvil). */
export function EditorCotizacion({
  slug,
  cotizacion,
  emisor,
  acciones,
  alEnviar,
}: {
  slug: string;
  cotizacion: DetalleCotizacion;
  emisor: Emisor;
  acciones: AccionesCotizacion;
  /** Se llama con el resultado cuando la cotización ya quedó enviada (la pantalla pasa a solo lectura). */
  alEnviar: (r: ResultadoEnvio) => void;
}) {
  const [form, setForm] = useState<Form>(() => formDesdeDetalle(cotizacion));
  const [vista, setVista] = useState<"editar" | "previa">("editar");
  const [estado, setEstado] = useState<Guardado>("guardado");
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [nuevoContacto, setNuevoContacto] = useState(false);
  const guardar = useGuardarCotizacion(slug, cotizacion.id);
  const contactos = useContactos(slug, false);
  const productos = useProductos(slug, false);
  const modo = cotizacion.impuestoModo;
  const enviar = useEnviarCotizacion(slug);
  const [confirmando, setConfirmando] = useState(false);

  // ── Autoguardado: 1 s después del último cambio. No se guarda mientras algo esté incompleto. ──
  const ultimo = useRef(form);
  const sucio = useRef(false);
  const ocupado = useRef(false);
  const guardarAhora = useCallback(async (): Promise<boolean> => {
    if (ocupado.current) return false;
    const parsed = guardarCotizacionSchema.safeParse(aPayload(ultimo.current));
    if (!parsed.success) {
      setEstado("incompleto");
      return false;
    }
    ocupado.current = true;
    setEstado("guardando");
    const enviado = ultimo.current;
    try {
      await guardar.mutateAsync(parsed.data);
      sucio.current = ultimo.current !== enviado;
      setErrorGeneral(null);
      setEstado(sucio.current ? "pendiente" : "guardado");
      return true;
    } catch (e) {
      setErrorGeneral(erroresDeApi(e).general ?? "No pudimos guardar los cambios.");
      setEstado("error");
      return false;
    } finally {
      ocupado.current = false;
    }
    // `guardar.mutateAsync` es estable entre renders.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [guardar.mutateAsync]);

  const primera = useRef(true);
  useEffect(() => {
    ultimo.current = form;
    if (primera.current) {
      primera.current = false;
      return;
    }
    sucio.current = true;
    setEstado("pendiente");
    const t = setTimeout(() => void guardarAhora(), 1000);
    return () => clearTimeout(t);
  }, [form, guardarAhora]);

  // Al salir con cambios pendientes se intenta guardarlos (la petición sigue aunque la pantalla se cierre).
  useEffect(
    () => () => {
      if (sucio.current && !ocupado.current) void guardarAhora();
    },
    [guardarAhora],
  );

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setLinea = (key: string, cambios: Partial<LineaForm>) =>
    setForm((f) => ({
      ...f,
      lineas: f.lineas.map((l) => (l.key === key ? { ...l, ...cambios } : l)),
    }));

  const payload = useMemo(() => aPayload(form), [form]);
  const totales = useMemo(
    () => calcularCotizacion(payload.lineas, payload.descuentoPct, modo),
    [payload, modo],
  );

  const opcionesContacto = useMemo(() => {
    const o = (contactos.data ?? []).map((c) => ({ id: c.id, etiqueta: c.nombre }));
    // El contacto de la cotización puede estar archivado: se conserva como opción para no perderlo.
    if (form.contactoId && !o.some((x) => x.id === form.contactoId) && cotizacion.contactoNombre)
      o.push({ id: form.contactoId, etiqueta: cotizacion.contactoNombre });
    return o;
  }, [contactos.data, form.contactoId, cotizacion.contactoNombre]);
  const contactoNombre = opcionesContacto.find((o) => o.id === form.contactoId)?.etiqueta ?? null;

  const destinatario = contactos.data?.find((c) => c.id === form.contactoId) ?? null;
  const sinCorreo = !destinatario?.correo;
  const sinLineas = payload.lineas.length === 0;
  const motivoNoEnviar = !form.contactoId
    ? "Elige un cliente para poder enviar."
    : sinCorreo
      ? "Este cliente no tiene correo: agrégalo en Contactos para enviarle la cotización."
      : sinLineas
        ? "Agrega al menos un producto o servicio para enviar."
        : null;

  /** Guarda lo pendiente (esperando un guardado en curso) y envía. Tras enviar, la cotización es inmutable. */
  const enviarAhora = async () => {
    for (let i = 0; i < 5 && ocupado.current; i++) await new Promise((r) => setTimeout(r, 400));
    if (sucio.current || estado !== "guardado") {
      if (!(await guardarAhora())) {
        setConfirmando(false);
        toast.error("Corrige los datos de la cotización antes de enviarla.");
        return;
      }
    }
    try {
      const r = await enviar.mutateAsync(cotizacion.id);
      sucio.current = false; // nada que autoguardar: ya no es borrador
      setConfirmando(false);
      alEnviar(r);
    } catch (e) {
      setConfirmando(false);
      setErrorGeneral(erroresDeApi(e).general ?? "No pudimos enviar la cotización.");
    }
  };

  const disponibles = (productos.data?.productos ?? []).filter(
    (p) => !form.lineas.some((l) => l.productoId === p.id),
  );

  const agregarProducto = (p: { id: string; nombre: string; unidad: string; precioNeto: number }) =>
    set("lineas", [
      ...form.lineas,
      {
        key: nuevaKey(),
        productoId: p.id,
        nombre: p.nombre,
        unidad: p.unidad,
        cantidad: 1,
        precio: mascaraMonto(String(precioSegunModo(p.precioNeto, modo))),
      },
    ]);
  const agregarLibre = () =>
    set("lineas", [
      ...form.lineas,
      {
        key: nuevaKey(),
        productoId: null,
        nombre: "",
        unidad: "Por unidad",
        cantidad: 1,
        precio: "",
      },
    ]);

  const textoEstado: Record<Guardado, string> = {
    guardado: "Guardado",
    pendiente: "Cambios sin guardar…",
    guardando: "Guardando…",
    error: "No se pudo guardar",
    incompleto: "Completa las líneas para guardar",
  };

  const columnaEditar = (
    <div className={cn("grid content-start gap-6", vista !== "editar" && "hidden xl:grid")}>
      <Card className="grid gap-5">
        <h2 className="t-titulo-2">Cliente y condiciones</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <ComboOpciones
              label="Contacto"
              value={form.contactoId}
              onChange={(id) => set("contactoId", id)}
              opciones={opcionesContacto}
              placeholder="Busca por nombre"
              className="flex-[1_1_16rem]"
            />
            <Button type="button" variant="secundario" onClick={() => setNuevoContacto(true)}>
              <Plus aria-hidden /> Nuevo contacto
            </Button>
          </div>
          <Selector
            label="Validez"
            value={form.validezDias}
            onChange={(v) => set("validezDias", v)}
            opciones={[
              { id: "7", etiqueta: "7 días" },
              { id: "15", etiqueta: "15 días" },
              { id: "30", etiqueta: "30 días" },
            ]}
          />
          <Selector
            label="Descuento"
            value={form.descuento}
            onChange={(v) => set("descuento", v as Descuento)}
            opciones={[
              { id: "0", etiqueta: "Sin descuento" },
              { id: "5", etiqueta: "5 %" },
              { id: "10", etiqueta: "10 %" },
              { id: "15", etiqueta: "15 %" },
              { id: "otro", etiqueta: "Otro porcentaje" },
            ]}
          />
          {form.descuento === "otro" ? (
            <CampoTexto
              label="Porcentaje de descuento"
              value={form.descuentoOtro}
              onChange={(v) => set("descuentoOtro", v.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              sufijo="%"
              description="Un número de 0 a 100."
              autoComplete="off"
              className="sm:col-start-2"
            />
          ) : null}
        </div>
      </Card>

      <Card className="grid gap-4 p-0">
        <div className="flex items-baseline justify-between gap-3 px-6 pt-6">
          <h2 className="t-titulo-2">Productos y servicios</h2>
          <span className="t-pequeno text-tinta-suave">
            {modo === "iva_incluido"
              ? "Precios con IVA incluido"
              : modo === "exento"
                ? "Exento de IVA"
                : "Precios netos, sin IVA"}
          </span>
        </div>
        {form.lineas.length === 0 ? (
          <p className="px-6 text-tinta-suave">Agrega productos del catálogo o una línea libre.</p>
        ) : (
          <ul>
            {form.lineas.map((l) => {
              const subtotal = (parsearMonto(l.precio) ?? 0) * l.cantidad;
              return (
                <li key={l.key} className="grid gap-3 border-t border-borde px-6 py-4">
                  <div className="flex items-start gap-3">
                    {l.productoId ? (
                      <div className="min-w-0 flex-1">
                        <p className="font-medium break-words">{l.nombre}</p>
                        <p className="t-pequeno text-tinta-suave">{l.unidad}</p>
                      </div>
                    ) : (
                      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                        <CampoTexto
                          label="Nombre"
                          value={l.nombre}
                          onChange={(v) => setLinea(l.key, { nombre: v })}
                          maxLength={120}
                          autoComplete="off"
                        />
                        <CampoTexto
                          label="Unidad"
                          value={l.unidad}
                          onChange={(v) => setLinea(l.key, { unidad: v })}
                          maxLength={40}
                          autoComplete="off"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        set(
                          "lineas",
                          form.lineas.filter((x) => x.key !== l.key),
                        )
                      }
                      aria-label={`Quitar ${l.nombre || "la línea"}`}
                      // En la línea libre baja los 24 px de la etiqueta para quedar junto al campo.
                      className={cn(
                        "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-peligro outline-none hover:bg-peligro-suave focus-visible:outline-2 focus-visible:outline-naranjo-700",
                        !l.productoId && "mt-6",
                      )}
                    >
                      <Trash2 aria-hidden className="size-5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)] gap-3 sm:grid-cols-[150px_minmax(0,1fr)_minmax(7rem,auto)]">
                    <CampoCantidad
                      label={
                        <>
                          Cantidad<span className="sr-only"> de {l.nombre || "la línea"}</span>
                        </>
                      }
                      value={l.cantidad}
                      onChange={(n) => setLinea(l.key, { cantidad: n })}
                    />
                    <CampoMonto
                      label="Precio unitario"
                      value={l.precio}
                      onChange={(v) => setLinea(l.key, { precio: v })}
                      placeholder="$0"
                    />
                    <div className="col-span-2 flex items-baseline justify-between gap-1.5 sm:col-span-1 sm:grid sm:content-start sm:justify-items-end">
                      <span className="t-pequeno font-medium">Subtotal</span>
                      <span className="monto font-semibold sm:flex sm:h-11 sm:items-center">
                        {formatoCLP(subtotal)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-borde px-6 py-4">
          <span className="t-pequeno mr-1 text-tinta-suave">Agregar del catálogo:</span>
          {disponibles.slice(0, 12).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => agregarProducto(p)}
              className="min-h-11 rounded-full border border-borde bg-blanco px-4 font-medium transition-colors duration-150 hover:bg-naranjo-50"
            >
              + {p.nombre}
            </button>
          ))}
          <button
            type="button"
            onClick={agregarLibre}
            className="min-h-11 rounded-full border border-dashed border-borde-campo px-4 font-medium text-naranjo-700 transition-colors duration-150 hover:bg-naranjo-50"
          >
            + Línea libre
          </button>
        </div>
      </Card>

      <Card>
        <CampoTexto
          label="Notas para el cliente"
          value={form.condiciones}
          onChange={(v) => set("condiciones", v)}
          multiline
          description="Aparecen al pie de la cotización. Parten con las condiciones por defecto de tu negocio."
        />
      </Card>
    </div>
  );

  const hoja = (
    <div className={cn("xl:sticky xl:top-24", vista !== "previa" && "hidden xl:block")}>
      <p className="t-etiqueta mb-3 text-tinta-suave">Vista previa</p>
      <HojaCotizacion
        emisor={emisor}
        codigo={cotizacion.codigo}
        fecha={cotizacion.creadoEn}
        validaHasta={null}
        validezDias={Number(form.validezDias)}
        contactoNombre={contactoNombre}
        lineas={payload.lineas}
        descuentoPct={payload.descuentoPct}
        totales={totales}
        modo={modo}
        condiciones={form.condiciones.trim() || null}
      />
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <a
            href={`/n/${slug}/cotizaciones`}
            className="inline-flex min-h-11 items-center font-semibold text-naranjo-700 hover:text-naranjo-800"
          >
            ← Cotizaciones
          </a>
          <h1 className="t-titulo-1 break-words">Cotización {cotizacion.codigo}</h1>
          <p className="t-pequeno text-tinta-suave">Creada el {fechaLarga(cotizacion.creadoEn)}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="secundario"
              disabled={estado === "guardando"}
              onClick={async () => {
                if (await guardarAhora()) toast.success("Borrador guardado");
              }}
            >
              Guardar borrador
            </Button>
            <Button
              disabled={motivoNoEnviar !== null || estado === "incompleto"}
              aria-describedby="aviso-envio"
              onClick={() => setConfirmando(true)}
            >
              Enviar cotización
            </Button>
          </div>
          <output
            className={cn(
              "t-pequeno",
              estado === "error" || estado === "incompleto" ? "text-peligro" : "text-tinta-suave",
            )}
          >
            {textoEstado[estado]}
          </output>
          <p id="aviso-envio" className="t-pequeno max-w-64 text-right text-tinta-suave">
            {motivoNoEnviar ??
              "Al enviar, la cotización queda fija: para cambiarla crearás una versión nueva."}
          </p>
        </div>
      </div>
      {errorGeneral ? (
        <p role="alert" className="mt-4 rounded-md bg-peligro-suave px-4 py-3 text-peligro">
          {errorGeneral}
        </p>
      ) : null}

      <fieldset className="mt-6 grid grid-cols-2 gap-2 xl:hidden">
        <legend className="sr-only">Qué ver</legend>
        {(["editar", "previa"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => setVista(v)}
            className={cn(
              "min-h-11 rounded-full border font-medium",
              vista === v ? "border-tinta bg-tinta text-blanco" : "border-borde bg-blanco",
            )}
          >
            {v === "editar" ? "Editar" : "Vista previa"}
          </button>
        ))}
      </fieldset>

      <div className="mt-6 grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        {columnaEditar}
        {hoja}
      </div>

      <FormContacto
        slug={slug}
        abierto={nuevoContacto}
        onCerrar={() => setNuevoContacto(false)}
        onGuardado={(id) => set("contactoId", id)}
      />
      <Dialog open={confirmando} onOpenChange={(v) => !enviar.isPending && setConfirmando(v)}>
        <DialogContent
          title="¿Enviar esta cotización?"
          description={`Se enviará a ${destinatario?.nombre ?? "tu cliente"}${destinatario?.correo ? ` (${destinatario.correo})` : ""}. Después no podrás editarla: si necesitas cambiarla, crearás una versión nueva.`}
        >
          <div className="flex justify-end gap-3">
            <Button
              variant="secundario"
              disabled={enviar.isPending}
              onClick={() => setConfirmando(false)}
            >
              No, volver
            </Button>
            <Button disabled={enviar.isPending} onClick={() => void enviarAhora()}>
              {enviar.isPending ? "Enviando…" : "Sí, enviar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {acciones.anular ? (
        <div className="mt-10 border-t border-borde pt-6">
          <AnularCotizacion slug={slug} id={cotizacion.id} codigo={cotizacion.codigo} />
        </div>
      ) : null}
    </>
  );
}
