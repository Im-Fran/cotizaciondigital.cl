// Lector de CSV mínimo para importar contactos (PROMPT.md §6.7): comillas, comas y saltos de línea
// dentro de campos, y separador `,` o `;` (Excel en español exporta con `;`). Sin dependencias.

export type TablaCsv = { encabezados: string[]; filas: string[][] };

/** Detecta el separador mirando la primera línea (fuera de comillas): el que más aparece, `;` o `,`. */
function detectarSeparador(texto: string): string {
  let comillas = false;
  let comas = 0;
  let puntoYComas = 0;
  for (const c of texto) {
    if (c === '"') comillas = !comillas;
    else if (!comillas && (c === "\n" || c === "\r")) break;
    else if (!comillas && c === ",") comas++;
    else if (!comillas && c === ";") puntoYComas++;
  }
  return puntoYComas > comas ? ";" : ",";
}

export function parsearCsv(texto: string, maxFilas = 1000): TablaCsv {
  const entrada = texto.replace(/^﻿/, "");
  const sep = detectarSeparador(entrada);
  const filas: string[][] = [];
  let campo = "";
  let fila: string[] = [];
  let comillas = false;

  const cerrarCampo = () => {
    fila.push(campo);
    campo = "";
  };
  const cerrarFila = () => {
    cerrarCampo();
    // Se ignoran las líneas completamente vacías.
    if (fila.some((c) => c.trim() !== "")) filas.push(fila);
    fila = [];
  };

  for (let i = 0; i < entrada.length; i++) {
    const c = entrada[i]!;
    if (comillas) {
      if (c === '"' && entrada[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) cerrarCampo();
    else if (c === "\n") cerrarFila();
    else if (c !== "\r") campo += c;
  }
  if (campo !== "" || fila.length) cerrarFila();

  const [encabezados = [], ...datos] = filas;
  return { encabezados: encabezados.map((e) => e.trim()), filas: datos.slice(0, maxFilas) };
}

/** Campos de un contacto a los que se puede mapear una columna del CSV. */
export const CAMPOS_CONTACTO = [
  "nombre",
  "rut",
  "nombreAtencion",
  "correo",
  "telefono",
  "direccion",
  "correosCopia",
  "notas",
] as const;
export type CampoContacto = (typeof CAMPOS_CONTACTO)[number];

/** Sinónimos frecuentes en planillas chilenas para sugerir el mapeo de columnas automáticamente. */
const SINONIMOS: Record<CampoContacto, string[]> = {
  nombre: ["nombre", "razon social", "razón social", "empresa", "cliente", "contacto"],
  rut: ["rut", "r.u.t", "rut empresa", "run"],
  nombreAtencion: [
    "atencion",
    "atención",
    "nombre atencion",
    "persona de contacto",
    "a quien",
    "encargado",
  ],
  correo: ["correo", "email", "e-mail", "mail", "correo electronico", "correo electrónico"],
  telefono: ["telefono", "teléfono", "fono", "celular", "movil", "móvil", "whatsapp"],
  direccion: ["direccion", "dirección", "domicilio"],
  correosCopia: ["copia", "cc", "correos copia", "correos en copia"],
  notas: ["notas", "observaciones", "comentarios"],
};

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Sugiere a qué campo corresponde cada columna (`null` = ignorar). Un campo no se repite. */
export function sugerirMapeo(encabezados: string[]): (CampoContacto | null)[] {
  const usados = new Set<CampoContacto>();
  return encabezados.map((h) => {
    const n = norm(h);
    const campo = CAMPOS_CONTACTO.find(
      (c) => !usados.has(c) && SINONIMOS[c].some((s) => norm(s) === n),
    );
    if (campo) usados.add(campo);
    return campo ?? null;
  });
}
