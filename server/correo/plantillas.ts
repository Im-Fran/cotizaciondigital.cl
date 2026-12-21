// Plantillas de correo: HTML simple con estilos en línea (Gmail, Outlook y celular los respetan).
// Los colores son los tokens de marca; el texto de un botón nunca va en blanco sobre naranjo-500.
import { fechaLarga } from "../../shared/fechas";
import { formatoCLP } from "../../shared/formato";
import { MOTIVOS_RECHAZO, type MotivoRechazo } from "../../shared/schemas/respuesta";

const C = {
  accion: "#c2410c",
  tinta: "#1f1611",
  suave: "#6b5b50",
  borde: "#ead9cb",
  fondo: "#fffaf6",
};

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type Plantilla = { html: string; texto: string };

function marco(o: {
  titulo: string;
  parrafos: string[];
  resumen?: [string, string][];
  boton?: { texto: string; url: string };
  pie?: string;
}): string {
  const filas = (o.resumen ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:${C.suave};font-size:14px">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:600;font-size:15px">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="es-CL"><body style="margin:0;background:${C.fondo};font-family:Manrope,Arial,Helvetica,sans-serif;color:${C.tinta}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${C.borde};border-radius:16px">
<tr><td style="padding:28px 28px 8px"><h1 style="margin:0;font-size:22px;line-height:28px">${esc(o.titulo)}</h1></td></tr>
<tr><td style="padding:8px 28px;font-size:15px;line-height:22px">${o.parrafos.map((p) => `<p style="margin:0 0 12px">${p}</p>`).join("")}</td></tr>
${filas ? `<tr><td style="padding:0 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.borde};border-bottom:1px solid ${C.borde}">${filas}</table></td></tr>` : ""}
${o.boton ? `<tr><td style="padding:24px 28px"><a href="${esc(o.boton.url)}" style="display:inline-block;background:${C.accion};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:10px">${esc(o.boton.texto)}</a><p style="margin:12px 0 0;font-size:13px;color:${C.suave}">Si el botón no abre, copia este enlace: <a href="${esc(o.boton.url)}" style="color:${C.accion}">${esc(o.boton.url)}</a></p></td></tr>` : ""}
${o.pie ? `<tr><td style="padding:0 28px 8px;font-size:13px;color:${C.suave}">${o.pie}</td></tr>` : ""}
<tr><td style="padding:16px 28px 24px;font-size:12px;color:${C.suave}">Enviada con <strong style="color:${C.tinta}">Cotizacion</strong><strong style="color:#ff6a13">Digital</strong></td></tr>
</table></td></tr></table></body></html>`;
}

export function correoCotizacion(d: {
  negocio: string;
  codigo: string;
  contacto: string;
  total: number;
  validaHasta: Date;
  lineas: number;
  url: string;
  version: boolean;
  correoRespuesta: string | null;
}): Plantilla {
  const intro = d.version
    ? `${esc(d.negocio)} actualizó la cotización. Esta versión reemplaza a la anterior: usa el enlace de este correo.`
    : `${esc(d.negocio)} te envió una cotización. Revísala y, cuando estés listo, acéptala o recházala desde el enlace.`;
  return {
    html: marco({
      titulo: `Cotización ${d.codigo}`,
      parrafos: [`Hola, ${esc(d.contacto)}.`, intro],
      resumen: [
        ["Total", formatoCLP(d.total)],
        ["Válida hasta", fechaLarga(d.validaHasta)],
        ["Detalle", `${d.lineas} ${d.lineas === 1 ? "línea" : "líneas"}`],
      ],
      boton: { texto: "Ver cotización", url: d.url },
      pie: d.correoRespuesta
        ? `¿Dudas? Responde este correo o escribe a ${esc(d.correoRespuesta)}.`
        : undefined,
    }),
    texto: `Hola, ${d.contacto}.\n\n${d.negocio} te envió la cotización ${d.codigo}.\nTotal: ${formatoCLP(d.total)}\nVálida hasta: ${fechaLarga(d.validaHasta)}\n\nVer cotización: ${d.url}\n`,
  };
}

export function correoRecordatorio(d: {
  negocio: string;
  codigo: string;
  contacto: string;
  total: number;
  validaHasta: Date;
  dias: number;
  url: string;
}): Plantilla {
  const cuando = d.dias === 1 ? "mañana" : `en ${d.dias} días`;
  return {
    html: marco({
      titulo: `Tu cotización vence ${cuando}`,
      parrafos: [
        `Hola, ${esc(d.contacto)}.`,
        `La cotización ${esc(d.codigo)} de ${esc(d.negocio)} vence el ${fechaLarga(d.validaHasta)} y aún no tiene respuesta.`,
      ],
      resumen: [
        ["Total", formatoCLP(d.total)],
        ["Válida hasta", fechaLarga(d.validaHasta)],
      ],
      boton: { texto: "Responder cotización", url: d.url },
    }),
    texto: `Hola, ${d.contacto}.\n\nLa cotización ${d.codigo} de ${d.negocio} vence el ${fechaLarga(d.validaHasta)} y aún no tiene respuesta.\n\nResponder: ${d.url}\n`,
  };
}

export function correoRespuesta(d: {
  codigo: string;
  respuesta: "aceptada" | "rechazada";
  nombre: string | null;
  ordenCompra: string | null;
  motivo: MotivoRechazo | null;
  comentario: string | null;
  total: number;
  url: string;
}): Plantilla {
  const acepto = d.respuesta === "aceptada";
  const resumen: [string, string][] = [["Total", formatoCLP(d.total)]];
  if (acepto && d.nombre) resumen.push(["Aceptada por", d.nombre]);
  if (acepto && d.ordenCompra) resumen.push(["Orden de compra", d.ordenCompra]);
  if (!acepto && d.motivo) resumen.push(["Motivo", MOTIVOS_RECHAZO[d.motivo]]);
  const parrafos = [
    acepto
      ? `Tu cliente aceptó la cotización ${esc(d.codigo)}.`
      : `Tu cliente rechazó la cotización ${esc(d.codigo)}.`,
  ];
  if (!acepto && d.comentario) parrafos.push(`Comentario: “${esc(d.comentario)}”`);
  return {
    html: marco({
      titulo: acepto ? "Aceptaron tu cotización" : "Rechazaron tu cotización",
      parrafos,
      resumen,
      boton: { texto: "Abrir cotización", url: d.url },
    }),
    texto: `${acepto ? "Aceptaron" : "Rechazaron"} la cotización ${d.codigo}.\n${resumen.map(([k, v]) => `${k}: ${v}`).join("\n")}\n${d.comentario ? `Comentario: ${d.comentario}\n` : ""}\nAbrir: ${d.url}\n`,
  };
}
