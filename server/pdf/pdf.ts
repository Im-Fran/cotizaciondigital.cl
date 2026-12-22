// PDF de una cotización enviada (docs/PROMPT.md §3, §7). Se genera con Browser Rendering a partir de
// la MISMA hoja que ve el cliente (ruta `/c/:token/pdf`, solo `HojaCotizacion`) y se guarda en un R2
// privado: una cotización enviada es inmutable, así que el PDF no se vuelve a generar.

export type EntornoPdf = {
  SITE_URL: string;
  /** Ausente en local: no hay navegador remoto y el correo sale solo con el enlace. */
  BROWSER?: Pick<BrowserRun, "quickAction">;
  PDFS?: R2Bucket;
};

export type Pdf = { nombre: string; bytes: ArrayBuffer };

/** Tope del adjunto del correo de la cotización; sobre esto va solo el enlace. */
export const MAX_ADJUNTO = 5_000_000;
/** Tope para adjuntarlo a un recordatorio (PROMPT.md §7.3: solo si es liviano). */
export const MAX_ADJUNTO_RECORDATORIO = 1_000_000;

export const clavePdf = (negocioId: string, cotizacionId: string) =>
  `cotizaciones/${negocioId}/${cotizacionId}.pdf`;

/** `N° 0001-18122026-3W2P` → `Cotizacion-0001-18122026-3W2P.pdf` (sin caracteres que rompan cabeceras). */
export function nombreArchivoPdf(codigo: string): string {
  const limpio = codigo
    .replace(/^N°\s*/i, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `Cotizacion-${limpio || "documento"}.pdf`;
}

/** Pide el PDF al navegador. Lanza un error sin la URL (lleva el token) si algo sale mal. */
async function renderizar(browser: Pick<BrowserRun, "quickAction">, url: string) {
  const res = await browser.quickAction("pdf", {
    url,
    emulateMediaType: "print",
    viewport: { width: 1024, height: 1400 },
    gotoOptions: { waitUntil: "networkidle0", timeout: 30_000 },
    pdfOptions: {
      format: "a4",
      printBackground: true,
      margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
    },
  });
  if (!res.ok) throw new Error(`browser_run_${res.status}`);
  if (!(res.headers.get("content-type") ?? "").includes("application/pdf"))
    throw new Error("browser_run_respuesta_no_pdf");
  return res.arrayBuffer();
}

/**
 * El PDF de la cotización: el guardado en R2 o, si no existe, uno nuevo (que se guarda). `null` si no
 * hay navegador (local) o falla; quien llama degrada a "solo enlace" sin perder la cotización.
 */
export async function obtenerPdf(
  entorno: EntornoPdf,
  c: { negocioId: string; id: string; codigo: string; token: string },
): Promise<Pdf | null> {
  const clave = clavePdf(c.negocioId, c.id);
  const nombre = nombreArchivoPdf(c.codigo);
  const guardado = await entorno.PDFS?.get(clave);
  if (guardado) return { nombre, bytes: await guardado.arrayBuffer() };
  if (!entorno.BROWSER) return null;
  try {
    const bytes = await renderizar(entorno.BROWSER, `${entorno.SITE_URL}/c/${c.token}/pdf`);
    await entorno.PDFS?.put(clave, bytes, { httpMetadata: { contentType: "application/pdf" } });
    return { nombre, bytes };
  } catch (e) {
    console.error("pdf_error", { cotizacion: c.id, error: String(e) });
    return null;
  }
}

/** Solo lee el PDF ya guardado y que no pase de `max` bytes (recordatorios: nunca genera uno). */
export async function leerPdfGuardado(
  pdfs: R2Bucket | undefined,
  c: { negocioId: string; id: string; codigo: string },
  max: number,
): Promise<Pdf | null> {
  if (!pdfs) return null;
  const clave = clavePdf(c.negocioId, c.id);
  const cabecera = await pdfs.head(clave);
  if (!cabecera || cabecera.size > max) return null;
  const objeto = await pdfs.get(clave);
  return objeto ? { nombre: nombreArchivoPdf(c.codigo), bytes: await objeto.arrayBuffer() } : null;
}
