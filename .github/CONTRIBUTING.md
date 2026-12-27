# Cómo contribuir

Las reglas completas de trabajo están en [CLAUDE.md](../CLAUDE.md), el producto en [docs/PROMPT.md](../docs/PROMPT.md) y el estado actual en [docs/PROJECT.md](../docs/PROJECT.md).

## Reglas que no se negocian

- Toda consulta de un negocio verifica membresía y rol.
- El servidor recalcula los totales; los montos son CLP enteros.
- Una cotización enviada no se modifica: se crea una versión nueva.
- Colores, radios y sombras salen de los tokens de marca.

## Preparar el entorno

Necesitas Node 22 y pnpm (la versión está en `package.json`).

```sh
pnpm install
cp .dev.vars.example .dev.vars
pnpm generate-types
pnpm drizzle:migrate
pnpm dev
```

## Dónde va cada cosa

| Carpeta       | Contenido                         |
| ------------- | --------------------------------- |
| `pages/`      | Rutas de Vike                     |
| `server/`     | Lo que solo corre en el Worker    |
| `shared/`     | Lógica pura de cliente y servidor |
| `components/` | Interfaz                          |
| `database/`   | Esquema y migraciones generadas   |
| `tests/`      | Vitest                            |

## Ramas, commits y pull requests

1. Crea la rama desde `dev`: `<usuario>/<tipo>/<descripcion-kebab>`.
2. Escribe los commits con [Conventional Commits](https://www.conventionalcommits.org/es/), en español, y fírmalos.
3. Corre `pnpm typecheck`, `pnpm lint`, `pnpm format:check` y `pnpm test`.
4. Abre el PR contra `dev` y completa la plantilla. A `prod` solo se llega por PR desde `dev`.

Los errores y las ideas van por las [plantillas de issues](https://github.com/Im-Fran/cotizaciondigital.cl/issues/new/choose); las vulnerabilidades, por [SECURITY.md](SECURITY.md). Participar implica seguir el [Código de Conducta](CODE_OF_CONDUCT.md).
