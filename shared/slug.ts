/** Slug de negocio: minúsculas, números y guiones (PROMPT.md §2). "Panadería Los Aromos" → "panaderia-los-aromos". */
export function slugify(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return base || "negocio";
}

/** Slugs que chocarían con rutas del sitio si algún día se usan fuera de `/n/`. */
const RESERVADOS = new Set(["nuevo", "api", "auth", "admin", "c", "n"]);

/** `base`, `base-2`, `base-3`… según el intento (1 = sin sufijo). */
export function slugConSufijo(base: string, intento: number): string {
  const b = RESERVADOS.has(base) ? `${base}-negocio` : base;
  return intento <= 1 ? b : `${b}-${intento}`;
}
