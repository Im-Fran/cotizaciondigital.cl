import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Insignia } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AccionesCotizacion, DetalleCotizacion, Emisor, ResultadoEnvio } from "@/lib/queries";
import { fechaLarga } from "@/shared/fechas";
import { MOTIVOS_RECHAZO } from "@/shared/schemas/respuesta";
import { AnularCotizacion, NuevaVersion } from "./AccionesCotizacion";
import { HojaCotizacion } from "./HojaCotizacion";

const MENSAJE: Record<string, string> = {
  enviada:
    "Esta cotización ya se envió. Para cambiarla se crea una versión nueva: la actual quedará desactualizada y tu cliente ya no podrá responderla.",
  aceptada: "Tu cliente aceptó esta cotización. Ya no se edita; si hace falta, puedes anularla.",
  rechazada: "Tu cliente rechazó esta cotización. Puedes crear una versión nueva con los cambios.",
  vencida:
    "Esta cotización venció sin respuesta. Puedes crear una versión nueva y volver a enviarla.",
  anulada: "Esta cotización está anulada. Ya no se puede editar ni responder.",
};

/** Cotización que ya no es borrador: solo lectura, con sus acciones (versión nueva, anular). */
export function VistaCotizacion({
  slug,
  cotizacion: c,
  emisor,
  acciones,
  envioReciente,
}: {
  slug: string;
  cotizacion: DetalleCotizacion;
  emisor: Emisor;
  acciones: AccionesCotizacion;
  /** Resultado del envío que se acaba de hacer desde el editor (solo en esa visita). */
  envioReciente?: ResultadoEnvio | null;
}) {
  const desactualizada = c.reemplazadaPorId !== null;
  const enlace =
    c.tokenPublico && c.estado !== "anulada" && !desactualizada
      ? `${window.location.origin}/c/${c.tokenPublico}`
      : null;
  const copiar = async () => {
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No pudimos copiar el enlace. Selecciónalo y cópialo a mano.");
    }
  };
  return (
    <>
      <a
        href={`/n/${slug}/cotizaciones`}
        className="inline-flex min-h-11 items-center font-semibold text-naranjo-700 hover:text-naranjo-800"
      >
        ← Cotizaciones
      </a>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="t-titulo-1 break-words">Cotización {c.codigo}</h1>
        <Insignia estado={c.estadoVisible} />
        {c.version > 1 ? (
          <span className="t-pequeno text-tinta-suave">Versión {c.version}</span>
        ) : null}
      </div>

      {desactualizada ? (
        <output className="mt-4 block rounded-md border border-aviso/30 bg-aviso-suave px-4 py-3 text-aviso">
          <p className="font-semibold">Desactualizada</p>
          <p>
            Hay una versión más nueva de esta cotización, y esta ya no se puede aceptar ni rechazar.{" "}
            <a
              href={`/n/${slug}/cotizaciones/${c.reemplazadaPorId}`}
              className="font-semibold underline"
            >
              Ver la versión vigente
            </a>
          </p>
        </output>
      ) : (
        <p className="mt-4 max-w-3xl text-tinta-suave">{MENSAJE[c.estadoVisible]}</p>
      )}

      {envioReciente ? (
        <output className="mt-4 block rounded-md border border-exito/30 bg-exito-suave px-4 py-3">
          <p className="font-semibold text-exito">Cotización enviada</p>
          <p>
            {envioReciente.correo.enviado
              ? `Le enviamos el correo a ${envioReciente.correo.a}${envioReciente.correo.conPdf ? ", con el PDF adjunto" : " (sin PDF: no pudimos generarlo, pero el enlace funciona)"}. Si quieres, también puedes mandarle el enlace por WhatsApp.`
              : "La cotización quedó enviada, pero no pudimos mandar el correo. Copia el enlace y envíaselo a tu cliente."}
          </p>
        </output>
      ) : null}

      {enlace ? (
        <div className="mt-4 flex max-w-3xl flex-wrap items-center gap-3 rounded-md border border-borde bg-blanco p-3">
          <div className="min-w-0 flex-1">
            <p className="t-etiqueta text-tinta-suave">Enlace para tu cliente</p>
            <p className="t-pequeno break-all">{enlace}</p>
          </div>
          <Button variant="secundario" onClick={() => void copiar()}>
            <Copy aria-hidden />
            Copiar enlace
          </Button>
        </div>
      ) : null}

      {c.respuesta ? (
        <section className="mt-4 max-w-3xl rounded-md border border-borde bg-blanco p-4">
          <h2 className="t-subtitulo">Respuesta del cliente</h2>
          {c.estado === "aceptada" ? (
            <p>
              {c.respuesta.nombre ?? "Tu cliente"} aceptó
              {c.respondidaEn ? ` el ${fechaLarga(c.respondidaEn)}` : ""}.
              {c.respuesta.ordenCompra ? ` Orden de compra: ${c.respuesta.ordenCompra}.` : ""}
            </p>
          ) : (
            <p>
              Rechazó
              {c.respondidaEn ? ` el ${fechaLarga(c.respondidaEn)}` : ""}
              {c.respuesta.motivo ? `: ${MOTIVOS_RECHAZO[c.respuesta.motivo]}` : ""}.
              {c.respuesta.comentario ? ` “${c.respuesta.comentario}”` : ""}
            </p>
          )}
        </section>
      ) : null}

      {acciones.nuevaVersion || acciones.anular ? (
        <div className="mt-5 flex flex-wrap gap-3">
          {acciones.nuevaVersion ? <NuevaVersion slug={slug} id={c.id} /> : null}
          {acciones.anular ? <AnularCotizacion slug={slug} id={c.id} codigo={c.codigo} /> : null}
        </div>
      ) : null}

      <div className="mt-8 max-w-3xl">
        <HojaCotizacion
          emisor={emisor}
          codigo={c.codigo}
          fecha={c.creadoEn}
          validaHasta={c.validaHasta}
          validezDias={c.validezDias}
          contactoNombre={c.contactoNombre}
          lineas={c.lineas}
          descuentoPct={c.descuentoPct}
          totales={{
            neto: c.neto,
            descuento: c.descuento,
            base: c.neto - c.descuento,
            iva: c.iva,
            total: c.total,
          }}
          modo={c.impuestoModo}
          condiciones={c.condiciones}
          estado={c.estadoVisible}
        />
        {c.validaHasta ? (
          <p className="t-pequeno mt-3 text-tinta-suave">
            Válida hasta el {fechaLarga(c.validaHasta)}.
          </p>
        ) : null}
      </div>
    </>
  );
}
