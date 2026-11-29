#!/usr/bin/env bash
#
# Registro de progreso por sesión — alimenta docs/PROGRESS.md y docs/PROJECT.md.
#
# Se invoca desde .claude/settings.json en tres eventos, con el modo como primer argumento:
#
#   start  (SessionStart)  Guarda el HEAD con que arranca la sesión y le recuerda la convención
#                          a Claude. El HEAD guardado es la línea base contra la que después se
#                          mide "qué cambió en esta sesión".
#   stop   (Stop)          Al terminar un turno: si la sesión ya produjo cambios y todavía no
#                          escribió su entrada, devuelve `decision: block` con las instrucciones.
#                          Claude escribe la entrada y el siguiente Stop pasa limpio.
#   end    (SessionEnd)    Red de seguridad: si la sesión se cortó sin dejar registro, anota los
#                          hechos crudos (fecha, rama, commits, archivos) marcados como
#                          incompletos, para que no se pierda la sesión entera.
#
# Por qué el corte del modo `stop` es "¿se tocó docs/PROGRESS.md?" y no un archivo de marca: la
# marca puede quedar puesta sin que el archivo se haya escrito (y al revés). Preguntar por el
# archivo real hace que la condición se apague sola justo cuando el trabajo está hecho, y que
# volver a borrar la entrada vuelva a pedirla. También evita el bucle: no hace falta confiar en
# `stop_hook_active` como única defensa.
#
# El hook NUNCA falla de forma ruidosa: cualquier problema (no es un repo git, falta jq, etc.)
# sale con 0 y sin bloquear. Un hook de documentación no puede ser lo que impide trabajar.

set -uo pipefail

MODE="${1:-stop}"
PROGRESS_REL="docs/PROGRESS.md"
PROJECT_REL="docs/PROJECT.md"
MARKER='<!-- nuevas-entradas-aqui -->'

command -v jq >/dev/null 2>&1 || exit 0
command -v git >/dev/null 2>&1 || exit 0

REPO="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
[ -n "$REPO" ] || exit 0
cd "$REPO" || exit 0

STATE_DIR="$REPO/.claude/state"

payload="$(cat 2>/dev/null || true)"
[ -n "$payload" ] || payload='{}'

json_get() { printf '%s' "$payload" | jq -r "$1" 2>/dev/null || true; }

session_id="$(json_get '.session_id // ""')"
[ -n "$session_id" ] || session_id="sin-sesion"
# El id viaja a un nombre de archivo: se deja solo lo que es seguro en una ruta.
session_key="$(printf '%s' "$session_id" | tr -c 'A-Za-z0-9_.-' '_')"
baseline_file="$STATE_DIR/$session_key.head"

head_now() { git rev-parse HEAD 2>/dev/null || true; }

read_baseline() {
  if [ -s "$baseline_file" ]; then
    cat "$baseline_file"
  else
    head_now
  fi
}

# Archivos tocados por la sesión = los sucios en el árbol de trabajo + los que cambiaron entre la
# línea base y HEAD. Lo segundo es lo que hace que una sesión que ya commiteó siga contando como
# "con cambios" en vez de parecer limpia.
changed_files() {
  local base="$1" now
  now="$(head_now)"
  {
    # `--untracked-files=all` y no `normal`: `normal` colapsa un directorio nuevo entero en una
    # línea (`src/`), y lo que sirve al leer la entrada son los archivos. Lo ignorado por
    # .gitignore no entra en ninguno de los dos modos, y la lista se corta a 40 al imprimirse.
    git status --porcelain=v1 --untracked-files=all 2>/dev/null | sed 's/^...//'
    if [ -n "$base" ] && [ -n "$now" ] && [ "$base" != "$now" ]; then
      git diff --name-only "$base" "$now" 2>/dev/null
    fi
  } | sed 's/.* -> //' | tr -d '"' | sed '/^$/d' | sort -u
}

session_commits() {
  local base="$1" now
  now="$(head_now)"
  if [ -n "$base" ] && [ -n "$now" ] && [ "$base" != "$now" ]; then
    git log --oneline "$base..$now" 2>/dev/null | head -20
  fi
}

case "$MODE" in
  start)
    mkdir -p "$STATE_DIR" 2>/dev/null || exit 0
    head_now >"$baseline_file" 2>/dev/null || true
    jq -n --arg c "Convención de este repo: si esta sesión deja cambios, tiene que anotarlos en $PROGRESS_REL (fecha, qué cambió y por qué) y reflejar en $PROJECT_REL lo que haya cambiado de estado — gaps cerrados o abiertos, próximos pasos, cifras. El hook de Stop lo va a pedir si se olvida." \
      '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $c}}'
    exit 0
    ;;

  stop)
    # Si ya estamos dentro de una continuación provocada por este mismo hook, no se vuelve a
    # bloquear: es la segunda defensa contra el bucle, además del corte por archivo.
    [ "$(json_get '.stop_hook_active // false')" = "true" ] && exit 0

    base="$(read_baseline)"
    files="$(changed_files "$base")"
    [ -n "$files" ] || exit 0
    printf '%s\n' "$files" | grep -qxF "$PROGRESS_REL" && exit 0

    reason="Esta sesión dejó cambios y todavía no registró su progreso.

Antes de terminar:

1. Agrega una entrada en \`$PROGRESS_REL\`, justo debajo de la línea \`$MARKER\` (las entradas van de la más nueva a la más vieja). Incluye:
   - fecha y rama;
   - qué se hizo, en prosa breve — el *qué* y el *por qué*, no la lista de archivos, que ya está en el diff;
   - qué se verificó y cómo (comandos corridos, cifras medidas, lo que se probó a mano);
   - qué quedó pendiente o a medias, si algo quedó.
2. Actualiza \`$PROJECT_REL\` con lo que haya cambiado de estado: gaps cerrados o nuevos, próximos pasos, cifras de tests, entornos. Si el estado del proyecto no cambió, no lo toques.
3. Si además arreglaste un bug, el mensaje de commit sigue siendo el lugar del detalle completo (ver CLAUDE.md); \`$PROGRESS_REL\` es el resumen de la sesión, no su reemplazo.

Archivos tocados en esta sesión:
$(printf '%s\n' "$files" | head -40 | sed 's/^/  - /')"

    jq -n --arg r "$reason" '{decision: "block", reason: $r}'
    exit 0
    ;;

  end)
    base="$(read_baseline)"
    files="$(changed_files "$base")"
    if [ -z "$files" ] || printf '%s\n' "$files" | grep -qxF "$PROGRESS_REL"; then
      rm -f "$baseline_file" 2>/dev/null || true
      exit 0
    fi
    [ -f "$PROGRESS_REL" ] || { rm -f "$baseline_file" 2>/dev/null || true; exit 0; }

    entry_file="$(mktemp 2>/dev/null)" || exit 0
    {
      printf '## %s — sesión sin registrar (anotación automática)\n\n' "$(date +%Y-%m-%d)"
      printf -- '- **Rama**: `%s` · **HEAD**: `%s`\n' \
        "$(git rev-parse --abbrev-ref HEAD 2>/dev/null)" "$(head_now | cut -c1-7)"
      commits="$(session_commits "$base")"
      if [ -n "$commits" ]; then
        printf -- '- **Commits de la sesión**:\n'
        printf '%s\n' "$commits" | sed 's/^/  - /'
      else
        printf -- '- **Commits de la sesión**: ninguno (los cambios quedaron sin commitear)\n'
      fi
      printf -- '- **Archivos tocados**:\n'
      printf '%s\n' "$files" | head -40 | sed 's/^/  - `/; s/$/`/'
      printf '\n> Entrada generada por el hook `SessionEnd`: la sesión terminó sin dejar su propio\n'
      printf '> registro, así que acá están los hechos y falta el porqué. Complétala en la próxima\n'
      printf '> sesión y revisa si `%s` necesita actualizarse.\n' "$PROJECT_REL"
    } >"$entry_file"

    tmp="$(mktemp 2>/dev/null)" || { rm -f "$entry_file"; exit 0; }
    if grep -qF "$MARKER" "$PROGRESS_REL"; then
      awk -v marker="$MARKER" -v ef="$entry_file" '
        { print }
        index($0, marker) && !done {
          print ""
          while ((getline line < ef) > 0) print line
          close(ef)
          done = 1
        }
      ' "$PROGRESS_REL" >"$tmp" && mv "$tmp" "$PROGRESS_REL"
    else
      { cat "$PROGRESS_REL"; printf '\n'; cat "$entry_file"; } >"$tmp" && mv "$tmp" "$PROGRESS_REL"
    fi

    rm -f "$entry_file" "$tmp" 2>/dev/null || true
    rm -f "$baseline_file" 2>/dev/null || true
    exit 0
    ;;

  *)
    exit 0
    ;;
esac
