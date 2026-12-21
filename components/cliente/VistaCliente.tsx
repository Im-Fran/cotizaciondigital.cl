import { useState } from "react";
import { Radio } from "react-aria-components";
import { toast } from "sonner";
import { LogoNegocio } from "@/components/app/LogoNegocio";
import { HojaCotizacion } from "@/components/cotizaciones/HojaCotizacion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Casilla, CampoTexto, GrupoOpciones } from "@/components/ui/campos";
import { api } from "@/lib/api-client";
import { erroresDeApi } from "@/lib/formularios";
import { diasRestantes, fechaLarga } from "@/shared/fechas";
import { formatoCLP } from "@/shared/formato";
import { MOTIVOS_RECHAZO, type MotivoRechazo } from "@/shared/schemas/respuesta";
import type { VistaPublica } from "@/server/cotizaciones/publica";

type Panel = "acciones" | "aceptar" | "rechazar";

const mailto = (correo: string, asunto: string) =>
  `mailto:${correo}?subject=${encodeURIComponent(asunto)}`;

/** Vista pública de una cotización (`/c/:token`): el documento, el estado y las acciones del cliente. */
export function VistaCliente({ vista: v, token }: { vista: VistaPublica; token: string }) {
  const e = v.emisor;
  const [panel, setPanel] = useState<Panel>("acciones");
  const correo = e.correoRespuesta;
  const aceptada = v.estadoVisible === "aceptada";

  return (
    <div className="min-h-dvh bg-superficie">
      <header className="border-b border-borde bg-blanco print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <LogoNegocio negocio={e} size={44} />
            <div className="min-w-0">
              <p className="t-subtitulo break-words">{e.nombre}</p>
              <p className="t-pequeno text-tinta-suave">Te envió una cotización</p>
            </div>
          </div>
          <DescargarPdf token={token} />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-4">
          <Aviso v={v} />
          <HojaCotizacion
            emisor={e}
            codigo={v.codigo}
            fecha={v.enviadaEn ?? v.validaHasta ?? new Date(0)}
            validaHasta={v.validaHasta}
            validezDias={v.validezDias}
            contactoNombre={v.contacto?.nombre ?? null}
            lineas={v.lineas}
            descuentoPct={v.descuentoPct}
            totales={v.totales}
            modo={v.impuestoModo}
            condiciones={v.condiciones}
            aceptacion={
              aceptada && v.respondidaEn && v.respuesta?.nombre
                ? { nombre: v.respuesta.nombre, fecha: v.respondidaEn }
                : null
            }
          />
        </div>

        <aside className="grid content-start gap-4 print:hidden">
          <Card className="grid gap-4 p-5">
            <div>
              <p className="t-etiqueta text-tinta-suave">Total a pagar</p>
              <p className="monto text-[32px] leading-10 font-bold">
                {formatoCLP(v.totales.total)}
              </p>
              <p className="t-pequeno text-tinta-suave">
                {v.impuestoModo === "exento" ? "Exento de IVA" : "IVA incluido"}
              </p>
            </div>

            {panel === "aceptar" && v.puedeResponder ? (
              <FormAceptar
                token={token}
                nombreInicial={v.contacto?.nombreAtencion ?? ""}
                alCancelar={() => setPanel("acciones")}
              />
            ) : panel === "rechazar" && v.puedeResponder ? (
              <FormRechazar token={token} alCancelar={() => setPanel("acciones")} />
            ) : (
              <Acciones v={v} correo={correo} abrir={setPanel} />
            )}
          </Card>

          <Card className="p-5">
            <h2 className="t-subtitulo">¿Dudas?</h2>
            <p className="mt-1 font-semibold break-words">{e.razonSocial || e.nombre}</p>
            {[e.correoRespuesta, e.telefono].filter(Boolean).map((t) => (
              <p key={t} className="t-pequeno break-words text-tinta-suave">
                {t}
              </p>
            ))}
          </Card>
        </aside>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 md:px-6 print:hidden">
        <p className="t-pequeno text-tinta-suave">
          Enviada con{" "}
          <img
            src="/brand/logo-horizontal.svg"
            alt="CotizacionDigital"
            className="inline h-5 w-auto align-middle"
          />
          . Hecho con ☕ por{" "}
          <a
            href="https://fsolism.cl"
            className="text-naranjo-700 underline hover:text-naranjo-800"
          >
            FranciscoSolis E.I.R.L.
          </a>
        </p>
        <p className="t-pequeno mt-2 max-w-2xl text-tinta-suave">
          Responder aquí deja un registro de tu aceptación, pero no es una firma electrónica.
        </p>
      </footer>
    </div>
  );
}

/** Descarga el PDF guardado; si el servidor no puede generarlo, cae a la impresión del navegador. */
function DescargarPdf({ token }: { token: string }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <Button
      variant="secundario"
      disabled={ocupado}
      onClick={async () => {
        setOcupado(true);
        try {
          const res = await fetch(`/api/c/${token}/pdf`);
          if (!res.ok) throw new Error(String(res.status));
          const url = URL.createObjectURL(await res.blob());
          const a = document.createElement("a");
          a.href = url;
          a.download =
            /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ??
            "cotizacion.pdf";
          a.click();
          URL.revokeObjectURL(url);
        } catch {
          toast.error("No pudimos generar el PDF. Abrimos la impresión para que lo guardes tú.");
          window.print();
        } finally {
          setOcupado(false);
        }
      }}
    >
      {ocupado ? "Preparando PDF…" : "Descargar PDF"}
    </Button>
  );
}

function Aviso({ v }: { v: VistaPublica }) {
  const base = "rounded-md border px-4 py-3";
  if (v.desactualizada)
    return (
      <output className={`${base} block border-aviso/30 bg-aviso-suave text-aviso`}>
        <p className="font-semibold">Desactualizada</p>
        <p>
          {v.emisor.nombre} envió una versión más nueva de esta cotización. Esta ya no se puede
          aceptar ni rechazar.{" "}
          {v.tokenVigente ? (
            <a href={`/c/${v.tokenVigente}`} className="font-semibold underline">
              Ver la versión vigente
            </a>
          ) : (
            "Pronto te llegará un correo con la versión vigente."
          )}
        </p>
      </output>
    );
  switch (v.estadoVisible) {
    case "aceptada":
      return (
        <output className={`${base} block border-exito/30 bg-exito-suave text-exito`}>
          <p className="font-semibold">Cotización aceptada</p>
          <p>
            {v.respuesta?.nombre ? `${v.respuesta.nombre} la aceptó` : "Se aceptó"}
            {v.respondidaEn ? ` el ${fechaLarga(v.respondidaEn)}` : ""}. {v.emisor.nombre} ya fue
            avisado y se pondrá en contacto contigo.
          </p>
        </output>
      );
    case "rechazada":
      return (
        <output className={`${base} block border-peligro/30 bg-peligro-suave text-peligro`}>
          <p className="font-semibold">Cotización rechazada</p>
          <p>
            Registramos tu respuesta
            {v.respuesta?.motivo ? `: ${MOTIVOS_RECHAZO[v.respuesta.motivo]}` : ""}.
            {v.puedeResponder ? " Si cambias de opinión, puedes cambiar tu respuesta." : ""}
          </p>
        </output>
      );
    case "vencida":
      return (
        <output className={`${base} block border-aviso/30 bg-aviso-suave text-aviso`}>
          <p className="font-semibold">Cotización vencida</p>
          <p>
            Esta cotización venció
            {v.validaHasta ? ` el ${fechaLarga(v.validaHasta)}` : ""}. Pide una nueva a{" "}
            {v.emisor.nombre}.
          </p>
        </output>
      );
    default: {
      const dias = v.validaHasta ? diasRestantes(v.validaHasta) : null;
      return (
        <output className={`${base} block border-naranjo-200 bg-naranjo-50`}>
          <p className="font-semibold text-naranjo-800">Esta cotización espera tu respuesta</p>
          {v.validaHasta ? (
            <p>
              Válida hasta el {fechaLarga(v.validaHasta)}.{" "}
              {dias === 0
                ? "Vence hoy."
                : `Te ${dias === 1 ? "queda 1 día" : `quedan ${dias} días`} para responder.`}
            </p>
          ) : null}
        </output>
      );
    }
  }
}

function Acciones({
  v,
  correo,
  abrir,
}: {
  v: VistaPublica;
  correo: string | null;
  abrir: (p: Panel) => void;
}) {
  const consulta = correo ? mailto(correo, `Consulta sobre la cotización ${v.codigo}`) : null;
  return (
    <div className="grid gap-3">
      {v.puedeResponder ? (
        <>
          {v.estadoVisible === "rechazada" ? (
            <Button onClick={() => abrir("aceptar")}>Cambiar mi respuesta: aceptar</Button>
          ) : (
            <>
              <Button onClick={() => abrir("aceptar")}>Aceptar cotización</Button>
              <Button variant="secundario" onClick={() => abrir("rechazar")}>
                Rechazar
              </Button>
            </>
          )}
        </>
      ) : null}
      {v.estadoVisible === "aceptada" ? (
        <div>
          <h2 className="t-subtitulo">¿Qué sigue?</h2>
          <p className="t-pequeno text-tinta-suave">
            {v.emisor.nombre} recibió tu aceptación y se pondrá en contacto contigo para coordinar.
          </p>
        </div>
      ) : null}
      {v.estadoVisible === "vencida" && correo ? (
        <Button asChild>
          <a href={mailto(correo, `Quiero una cotización nueva (antes ${v.codigo})`)}>
            Pedir una cotización nueva
          </a>
        </Button>
      ) : null}
      {consulta && !v.desactualizada && v.estadoVisible !== "vencida" ? (
        <Button asChild variant="fantasma">
          <a href={consulta}>Tengo una pregunta</a>
        </Button>
      ) : null}
    </div>
  );
}

/** Envía la respuesta y recarga: la página vuelve a leer el estado real desde el servidor. */
async function enviarRespuesta(token: string, accion: "aceptar" | "rechazar", cuerpo: unknown) {
  await api(`/api/c/${token}/${accion}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  window.location.reload();
}

function FormAceptar({
  token,
  nombreInicial,
  alCancelar,
}: {
  token: string;
  nombreInicial: string;
  alCancelar: () => void;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [oc, setOc] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const listo = acepto && nombre.trim().length >= 2;

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (ev) => {
        ev.preventDefault();
        setOcupado(true);
        setErrores({});
        try {
          await enviarRespuesta(token, "aceptar", {
            nombre,
            ordenCompra: oc || null,
            acepto,
          });
        } catch (e) {
          setOcupado(false);
          const r = erroresDeApi(e);
          setErrores(r);
          toast.error(r.general ?? "No pudimos registrar tu aceptación.");
        }
      }}
    >
      <h2 className="t-subtitulo">Aceptar cotización</h2>
      <CampoTexto
        label="Tu nombre"
        value={nombre}
        onChange={setNombre}
        error={errores.nombre}
        isRequired
        autoComplete="name"
        maxLength={80}
      />
      <CampoTexto
        label="Orden de compra (opcional)"
        value={oc}
        onChange={setOc}
        error={errores.ordenCompra}
        maxLength={40}
      />
      <Casilla isSelected={acepto} onChange={setAcepto} error={errores.acepto}>
        Acepto el detalle, el total y las condiciones de esta cotización
      </Casilla>
      <div className="grid gap-2">
        <Button type="submit" disabled={!listo || ocupado}>
          {ocupado ? "Registrando…" : "Confirmar y aceptar"}
        </Button>
        <Button type="button" variant="fantasma" onClick={alCancelar} disabled={ocupado}>
          Volver
        </Button>
      </div>
    </form>
  );
}

function FormRechazar({ token, alCancelar }: { token: string; alCancelar: () => void }) {
  const [motivo, setMotivo] = useState<string>("");
  const [comentario, setComentario] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (ev) => {
        ev.preventDefault();
        setOcupado(true);
        setErrores({});
        try {
          await enviarRespuesta(token, "rechazar", { motivo, comentario: comentario || null });
        } catch (e) {
          setOcupado(false);
          const r = erroresDeApi(e);
          setErrores(r);
          toast.error(r.general ?? "No pudimos registrar tu respuesta.");
        }
      }}
    >
      <h2 className="t-subtitulo">Rechazar cotización</h2>
      <GrupoOpciones
        label="¿Cuál es el motivo?"
        value={motivo}
        onChange={setMotivo}
        className="grid-cols-1 sm:grid-cols-1"
      >
        {(Object.keys(MOTIVOS_RECHAZO) as MotivoRechazo[]).map((k) => (
          <Radio
            key={k}
            value={k}
            className="flex min-h-11 cursor-default items-center gap-3 rounded-md border-2 border-borde px-3 py-2 outline-none data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-naranjo-700 data-[selected]:border-naranjo-700 data-[selected]:bg-naranjo-50"
          >
            <span
              aria-hidden
              className="size-4 shrink-0 rounded-full border-2 border-borde-campo [[data-selected]_&]:border-[5px] [[data-selected]_&]:border-naranjo-700"
            />
            {MOTIVOS_RECHAZO[k]}
          </Radio>
        ))}
      </GrupoOpciones>
      {errores.motivo ? (
        <p role="alert" className="t-pequeno text-peligro">
          {errores.motivo}
        </p>
      ) : null}
      <CampoTexto
        label="Comentario (opcional)"
        value={comentario}
        onChange={setComentario}
        error={errores.comentario}
        multiline
        maxLength={1000}
      />
      <div className="grid gap-2">
        <Button type="submit" variant="peligro" disabled={!motivo || ocupado}>
          {ocupado ? "Registrando…" : "Confirmar rechazo"}
        </Button>
        <Button type="button" variant="fantasma" onClick={alCancelar} disabled={ocupado}>
          Volver
        </Button>
      </div>
    </form>
  );
}
