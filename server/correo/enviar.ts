// Envío de correo por Cloudflare Email Service (binding `EMAIL`). Un Worker no puede abrir SMTP.
// Remitente `<area>@<EMAIL_DOMAIN>` (PROMPT.md §3). Fuera de producción el asunto lleva `[DEV]` y solo
// se escribe a las direcciones de `EMAIL_ALLOWLIST`, para que una prueba no llegue a un contacto real.

export type AreaCorreo = "cotizaciones" | "notificaciones";

export type EntornoCorreo = {
  ENVIRONMENT: string;
  EMAIL_DOMAIN: string;
  EMAIL_ALLOWLIST?: string;
  EMAIL?: Pick<SendEmail, "send">;
};

export type Correo = {
  area: AreaCorreo;
  /** Nombre que ve el destinatario como remitente, p. ej. "Panadería Los Aromos vía CotizacionDigital". */
  deNombre: string;
  para: string[];
  cc?: string[];
  responderA?: string | null;
  asunto: string;
  html: string;
  texto: string;
  adjuntos?: { nombre: string; tipo: string; contenido: ArrayBuffer }[];
};

export type ResultadoCorreo = { ok: true; enviados: number } | { ok: false; motivo: string };

/** Entradas de la lista: una dirección completa o `@dominio`. Comparación sin distinguir mayúsculas. */
export function destinoPermitido(correo: string, lista: string): boolean {
  const c = correo.trim().toLowerCase();
  return lista
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .some((e) => (e.startsWith("@") ? c.endsWith(e) : c === e));
}

export async function enviarCorreo(entorno: EntornoCorreo, c: Correo): Promise<ResultadoCorreo> {
  const prod = entorno.ENVIRONMENT === "prod";
  const permitido = (d: string) => prod || destinoPermitido(d, entorno.EMAIL_ALLOWLIST ?? "");
  const para = [...new Set(c.para.map((d) => d.trim()).filter(Boolean))].filter(permitido);
  const cc = [...new Set((c.cc ?? []).map((d) => d.trim()).filter(Boolean))]
    .filter((d) => !para.includes(d))
    .filter(permitido);
  if (para.length === 0) {
    console.warn("correo_omitido", { motivo: "destino_no_permitido", area: c.area });
    return { ok: false, motivo: "destino_no_permitido" };
  }
  if (!entorno.EMAIL) {
    console.warn("correo_omitido", { motivo: "sin_binding", area: c.area });
    return { ok: false, motivo: "sin_binding" };
  }
  try {
    await entorno.EMAIL.send({
      from: { name: c.deNombre, email: `${c.area}@${entorno.EMAIL_DOMAIN}` },
      to: para,
      ...(cc.length ? { cc } : {}),
      ...(c.responderA ? { replyTo: c.responderA } : {}),
      subject: prod ? c.asunto : `[DEV] ${c.asunto}`,
      html: c.html,
      text: c.texto,
      ...(c.adjuntos?.length
        ? {
            attachments: c.adjuntos.map((a) => ({
              disposition: "attachment" as const,
              filename: a.nombre,
              type: a.tipo,
              content: a.contenido,
            })),
          }
        : {}),
    });
    return { ok: true, enviados: para.length + cc.length };
  } catch (e) {
    console.error("correo_error", { area: c.area, error: String(e) });
    return { ok: false, motivo: "error_de_envio" };
  }
}
