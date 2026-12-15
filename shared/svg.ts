// Validación de SVG subidos por usuarios (logo, firma). Un SVG es XML con scripts posibles: se
// rechaza todo lo que pueda ejecutar código o cargar recursos externos, en vez de intentar "limpiarlo".
// Defensa en profundidad: además se sirve con CSP `sandbox` y solo se muestra dentro de <img>.

export type ResultadoSvg = { ok: true; svg: string } | { ok: false; motivo: string };

const PROHIBIDOS: [RegExp, string][] = [
  [/<\s*script/i, "contiene scripts"],
  [/<\s*foreignObject/i, "contiene elementos incrustados"],
  [
    /<\s*(iframe|embed|object|audio|video|image|animate|set|handler|listener)\b/i,
    "contiene elementos no permitidos",
  ],
  [/<!\s*(ENTITY|DOCTYPE)/i, "contiene declaraciones XML no permitidas"],
  [/<\?(?!xml\b)/i, "contiene instrucciones de procesamiento"],
  [/\bon[a-z]+\s*=/i, "contiene manejadores de eventos"],
  [/javascript\s*:/i, "contiene enlaces javascript"],
  [/data\s*:\s*text\/html/i, "contiene datos HTML"],
  [/@import|url\s*\(\s*['"]?\s*(https?:|\/\/|data:)/i, "carga recursos externos"],
  // Referencias de enlace: solo fragmentos internos (#id); nada de http(s)://, data: ni rutas.
  [/href\s*=\s*(?!["']?\s*#)/i, "contiene enlaces externos"],
  // Entidades numéricas o con nombre que puedan esconder lo anterior (`&#x6a;avascript:`).
  [/&(?!(amp|lt|gt|quot|apos);)/i, "contiene entidades no permitidas"],
];

export function validarSvg(texto: string, maxBytes = 2 * 1024 * 1024): ResultadoSvg {
  if (new TextEncoder().encode(texto).length > maxBytes)
    return { ok: false, motivo: "es demasiado pesado" };
  const limpio = texto.replace(/^﻿/, "").trim();
  if (!/^(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(limpio))
    return { ok: false, motivo: "no es un SVG" };
  for (const [patron, motivo] of PROHIBIDOS) if (patron.test(limpio)) return { ok: false, motivo };
  return { ok: true, svg: limpio };
}

export type TipoLogo = "png" | "jpeg" | "svg";

/** Detecta el tipo por el contenido (magic bytes), sin confiar en el nombre ni en el Content-Type. */
export function detectarTipoImagen(bytes: Uint8Array): TipoLogo | null {
  if (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  )
    return "png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpeg";
  const inicio = new TextDecoder().decode(bytes.slice(0, 512)).replace(/^﻿/, "").trimStart();
  return /^(<\?xml|<!--|<svg)/i.test(inicio) ? "svg" : null;
}

export const CONTENT_TYPE: Record<TipoLogo, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  svg: "image/svg+xml",
};
