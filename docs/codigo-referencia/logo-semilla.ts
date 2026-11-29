/**
 * Logo abstracto generado a partir de una semilla (RUT o nombre del negocio).
 * Algoritmo idéntico al del prototipo (pantalla "Crear negocio"), para que el
 * mismo RUT produzca siempre el mismo logo. `variante` cambia al presionar
 * "Generar otra variante".
 *
 * Corrección respecto del prototipo: se usa `>>>` (desplazamiento sin signo).
 * Con `>>` los hash sobre 2^31 daban índices negativos (radio "undefined" y
 * bloque en el cuadrante 0). Usa esta versión.
 *
 * Devuelve un SVG 64×64 listo para guardar en R2 o incrustar.
 */
const PALETAS: ReadonlyArray<readonly [string, string, string, string]> = [
  // [fondo, bloque, círculo, tinta de la inicial]
  ["#ffe4d1", "#ff6a13", "#c2410c", "#1f1611"],
  ["#c2410c", "#ffe4d1", "#ff6a13", "#ffffff"],
  ["#1f1611", "#ff6a13", "#ffe4d1", "#ffffff"],
  ["#fff1e6", "#c2410c", "#ff6a13", "#1f1611"],
  ["#ff6a13", "#1f1611", "#fff1e6", "#1f1611"],
];

/** Cuadrantes de 30×30 dentro del lienzo de 64×64. */
const Q = [
  [0, 0],
  [34, 0],
  [0, 34],
  [34, 34],
] as const;
const RADIOS_BLOQUE = [6, 10, 15, 30];
const RADIOS_FONDO = [12, 16, 32];

export function hashSemilla(semilla: string): number {
  let h = 0;
  for (let i = 0; i < semilla.length; i++) h = (h * 31 + semilla.charCodeAt(i)) >>> 0;
  return h;
}

export interface LogoSemilla {
  fondo: string;
  bloque: string;
  circulo: string;
  tinta: string;
  radioFondo: number;
  radioBloque: number;
  bloqueX: number;
  bloqueY: number;
  circuloCx: number;
  circuloCy: number;
  inicialX: number;
  inicialY: number;
  inicial: string;
}

export function calcularLogo(rut: string, nombre: string, variante = 0): LogoSemilla {
  const semilla = (rut.trim() || nombre.trim() || "x") + "#" + variante;
  const h = hashSemilla(semilla);
  const [fondo, bloque, circulo, tinta] = PALETAS[h % PALETAS.length];

  // El bloque nunca va en el cuadrante 0 (ahí suele ir la inicial en lectura natural)
  const qb = 1 + ((h >>> 3) % 3);
  const tentativo = (qb + 1 + ((h >>> 4) % 2)) % 4;
  const qc = tentativo === 0 ? (qb === 1 ? 2 : 1) : tentativo;
  const qt = [0, 1, 2, 3].find((q) => q !== qb && q !== qc)!;

  return {
    fondo,
    bloque,
    circulo,
    tinta,
    radioFondo: RADIOS_FONDO[(h >>> 5) % 3],
    radioBloque: RADIOS_BLOQUE[(h >>> 7) % RADIOS_BLOQUE.length],
    bloqueX: Q[qb][0],
    bloqueY: Q[qb][1],
    circuloCx: Q[qc][0] + 15,
    circuloCy: Q[qc][1] + 15,
    inicialX: Q[qt][0] + 15,
    inicialY: Q[qt][1] + 24,
    inicial: (nombre.trim().charAt(0) || "?").toUpperCase(),
  };
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function logoSemillaSVG(rut: string, nombre: string, variante = 0): string {
  const l = calcularLogo(rut, nombre, variante);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="Logo de ${esc(nombre)}">` +
    `<rect width="64" height="64" rx="${l.radioFondo}" fill="${l.fondo}"/>` +
    `<rect x="${l.bloqueX}" y="${l.bloqueY}" width="30" height="30" rx="${l.radioBloque}" fill="${l.bloque}"/>` +
    `<circle cx="${l.circuloCx}" cy="${l.circuloCy}" r="9" fill="${l.circulo}"/>` +
    `<text x="${l.inicialX}" y="${l.inicialY}" font-family="Manrope, sans-serif" font-size="26" font-weight="800" fill="${l.tinta}" text-anchor="middle">${esc(l.inicial)}</text>` +
    `</svg>`
  );
}
