// Crea y publica el tag de versión con una terminal interactiva.  Uso:  pnpm tag
//
// 1. ¿desarrollo o producción?  2. ¿mayor, menor o parche?  3. versión sugerida (o una propia).
// 4. ¿subir el tag al repositorio?  Un tag `X.Y.Z.dev` despliega a dev (deploy-dev.yml).
import { execFileSync } from "node:child_process";
import { cancel, confirm, intro, isCancel, log, outro, select, text } from "@clack/prompts";
import {
  comparar,
  formatear,
  parsear,
  sugerencias,
  ultima,
  validar,
  type Entorno,
  type Nivel,
} from "./version";

const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** Termina el programa si la persona cancela (Esc o Ctrl+C) en cualquier pregunta. */
function respuesta<T>(valor: T): Exclude<T, symbol> {
  if (isCancel(valor)) {
    cancel("Cancelado. No se creó ningún tag.");
    process.exit(0);
  }
  return valor as Exclude<T, symbol>;
}

/** ¿El commit actual ya está en `origin/<rama>`? El workflow exige que el tag salga de esa rama. */
function enRamaRemota(rama: string): boolean {
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", "HEAD", `origin/${rama}`], {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  intro("Publicar versión de CotizacionDigital");

  try {
    git("rev-parse", "--is-inside-work-tree");
  } catch {
    cancel("Ejecuta este comando dentro del repositorio.");
    process.exit(1);
  }

  try {
    git("fetch", "--tags", "--quiet", "origin");
  } catch {
    log.warn("No pude traer los tags de origin: las sugerencias pueden estar desactualizadas.");
  }
  const tags = git("tag", "--list").split("\n").filter(Boolean);
  const rama = git("rev-parse", "--abbrev-ref", "HEAD");
  log.info(`Rama actual: ${rama} (${git("rev-parse", "--short", "HEAD")})`);
  if (git("status", "--porcelain"))
    log.warn("Hay cambios sin commit: el tag se crea sobre el último commit, sin ellos.");

  const entorno = respuesta(
    await select<Entorno>({
      message: "¿Para qué ambiente es la nueva versión?",
      options: [
        { value: "dev", label: "Desarrollo", hint: "termina en .dev y despliega a dev" },
        { value: "prod", label: "Producción", hint: "sin sufijo (aún no despliega)" },
      ],
    }),
  );

  const base = ultima(tags, entorno);
  log.info(
    base
      ? `Última versión de ${entorno === "dev" ? "desarrollo" : "producción"}: ${formatear(base)}`
      : `Aún no hay versiones de ${entorno === "dev" ? "desarrollo" : "producción"}: se parte de 0.0.0.`,
  );

  const nivel = respuesta(
    await select<Nivel>({
      message: "¿Qué tipo de cambio es?",
      options: [
        { value: "parche", label: "Parche", hint: "corrige errores, sin cambios de uso" },
        { value: "menor", label: "Menor", hint: "agrega funciones sin romper lo anterior" },
        { value: "mayor", label: "Mayor", hint: "cambios grandes o que rompen compatibilidad" },
      ],
    }),
  );

  const propias = "__otra__";
  const elegida = respuesta(
    await select<string>({
      message: "Elige la versión (la primera es la sugerida)",
      options: [
        ...sugerencias(base, nivel, entorno).map((s, i) => ({
          value: s.version,
          label: s.version,
          hint: i === 0 ? `${s.nivel} · sugerida` : s.nivel,
        })),
        { value: propias, label: "Escribir otra versión…" },
      ],
    }),
  );
  const version =
    elegida === propias
      ? respuesta(
          await text({
            message: "Escribe la versión",
            placeholder: entorno === "dev" ? "0.2.0.dev" : "0.2.0",
            validate: (v) => validar(v ?? "", entorno, tags),
          }),
        ).trim()
      : elegida;

  const problema = validar(version, entorno, tags);
  if (problema) {
    cancel(problema);
    process.exit(1);
  }
  const nueva = parsear(version);
  if (base && nueva && comparar(nueva, base) <= 0)
    log.warn(`${version} no es mayor que la última versión (${formatear(base)}).`);

  if (!enRamaRemota(entorno)) {
    log.warn(
      `El commit actual no está en origin/${entorno}. El workflow de ${entorno} solo acepta tags de commits que ya estén ahí.`,
    );
    const seguir = respuesta(
      await confirm({ message: "¿Crear el tag de todos modos?", initialValue: false }),
    );
    if (!seguir) {
      cancel("Cancelado. No se creó ningún tag.");
      process.exit(0);
    }
  }

  git("tag", "-a", version, "-m", `Versión ${version}`);
  log.success(`Tag ${version} creado en local.`);

  const subir = respuesta(
    await confirm({ message: `¿Subir ${version} a origin ahora?`, initialValue: true }),
  );
  if (!subir) {
    outro(`Listo. Para subirlo después:  git push origin ${version}`);
    return;
  }
  try {
    git("push", "origin", version);
  } catch (e) {
    log.error(`No pude subir el tag: ${String((e as { stderr?: string }).stderr ?? e)}`);
    outro(`El tag quedó en local. Reintenta con:  git push origin ${version}`);
    process.exit(1);
  }
  outro(
    entorno === "dev"
      ? `Subido ${version}. El workflow “Deploy dev” lo despliega a dev.cotizaciondigital.cl.`
      : `Subido ${version}. Producción todavía no tiene workflow de despliegue.`,
  );
}

void main();
