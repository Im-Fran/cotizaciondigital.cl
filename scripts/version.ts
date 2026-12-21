// Versiones de los tags de despliegue. Lógica pura (sin git ni terminal) para poder testearla.
//
//   0.0.6.dev  → despliega a desarrollo (lo toma .github/workflows/deploy-dev.yml)
//   0.0.6      → producción (todavía sin workflow)

export type Entorno = "dev" | "prod";
export type Nivel = "mayor" | "menor" | "parche";
export type Version = { mayor: number; menor: number; parche: number; entorno: Entorno };

const TAG = /^(\d+)\.(\d+)\.(\d+)(\.dev)?$/;

/** Interpreta un tag; `null` si no es una versión de despliegue. */
export function parsear(tag: string): Version | null {
  const m = TAG.exec(tag.trim());
  if (!m) return null;
  return {
    mayor: Number(m[1]),
    menor: Number(m[2]),
    parche: Number(m[3]),
    entorno: m[4] ? "dev" : "prod",
  };
}

export const formatear = (v: Version): string =>
  `${v.mayor}.${v.menor}.${v.parche}${v.entorno === "dev" ? ".dev" : ""}`;

/** Orden de menor a mayor por número (el entorno no cuenta). */
export const comparar = (a: Version, b: Version): number =>
  a.mayor - b.mayor || a.menor - b.menor || a.parche - b.parche;

/** La versión más alta de un entorno entre los tags dados, o `null` si no hay ninguna. */
export function ultima(tags: readonly string[], entorno: Entorno): Version | null {
  let mejor: Version | null = null;
  for (const t of tags) {
    const v = parsear(t);
    if (v && v.entorno === entorno && (!mejor || comparar(v, mejor) > 0)) mejor = v;
  }
  return mejor;
}

/** Sube un nivel y pone a cero los de menor rango: 0.0.5 + menor → 0.1.0. */
export function subir(base: Version | null, nivel: Nivel, entorno: Entorno): Version {
  const b = base ?? { mayor: 0, menor: 0, parche: 0, entorno };
  if (nivel === "mayor") return { mayor: b.mayor + 1, menor: 0, parche: 0, entorno };
  if (nivel === "menor") return { mayor: b.mayor, menor: b.menor + 1, parche: 0, entorno };
  return { mayor: b.mayor, menor: b.menor, parche: b.parche + 1, entorno };
}

/** El nivel elegido primero (la sugerencia) y luego los otros dos, para tener todas las alternativas. */
export function sugerencias(
  base: Version | null,
  nivel: Nivel,
  entorno: Entorno,
): { nivel: Nivel; version: string }[] {
  const orden: Nivel[] = [
    nivel,
    ...(["parche", "menor", "mayor"] as const).filter((n) => n !== nivel),
  ];
  return orden.map((n) => ({ nivel: n, version: formatear(subir(base, n, entorno)) }));
}

/** Mensaje de error si `texto` no sirve como tag nuevo del entorno; `undefined` si está bien. */
export function validar(
  texto: string,
  entorno: Entorno,
  existentes: readonly string[],
): string | undefined {
  const t = texto.trim();
  const v = parsear(t);
  if (!v) return "Usa el formato 1.2.3 (producción) o 1.2.3.dev (desarrollo).";
  if (v.entorno !== entorno)
    return entorno === "dev"
      ? "Una versión de desarrollo debe terminar en .dev."
      : "Una versión de producción no lleva sufijo.";
  if (existentes.includes(t)) return `El tag ${t} ya existe.`;
  return undefined;
}
