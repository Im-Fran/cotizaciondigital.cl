# Traspaso de sesión — CotizacionDigital

> Para el agente que retome el proyecto. Escrito el 2026-12-15 al cerrar la fase 4. Léelo entero y luego `CLAUDE.md` (cómo se trabaja), `docs/PROJECT.md` (estado actual) y `docs/PROMPT.md` (el encargo de producto). Si algo de aquí contradice el código o la rama `dev`, manda lo que ves en el repo: verifica antes de afirmar.

> **Actualización 2026-12-18:** la fase 5 está avanzada (envío, vista del cliente, aceptar/rechazar, correos, recordatorios y cron), sin desplegar. Lo que falta de ella (PDF y adjunto, correo real en dev, E2E, HIG) está en `docs/PROJECT.md` → "Gaps abiertos" y en la última entrada de `docs/PROGRESS.md`. Las secciones 2 y 6 de abajo describen el estado al cierre de la fase 4.

## 1. Qué es esto

**CotizacionDigital** (`cotizaciondigital.cl`) es una web app **gratuita** para MiPymes chilenas: arman cotizaciones con su marca, las envían por correo y siguen cada una hasta que el cliente la acepta o rechaza desde un enlace público. Dueño: FranciscoSolis E.I.R.L. (Fran). Todo en español de Chile, trato de **tú**. Acceso solo con el SSO de FranciscoSolis (OIDC con PKCE, `client_id` `cotizaciondigital`).

Orden de lectura: este archivo → `CLAUDE.md` → `docs/PROJECT.md` → `docs/PROMPT.md` (en especial §5 modelo, §6.10 vista del cliente, §7 correos, §8.5 datos chilenos, §6.12 verificación) → `docs/PROGRESS.md` (bitácora por sesión).

## 2. Estado: qué está hecho

| Fase | Estado | Qué trae |
|---|---|---|
| 1 · Base | ✅ | Vike + Hono en un solo Worker, D1 + Drizzle, tokens y Manrope, layout, encabezado, componentes base, CI |
| 2 · Acceso y negocio | ✅ | SSO por PKCE directo, sesión propia en D1, ingreso, selección y creación de negocio, logo generado o subido a R2 |
| 3 · Catálogo | ✅ | Contactos (CRUD, búsqueda, archivar, importar CSV) y productos (CRUD, categorías, desactivar, IVA en la vista); React Aria; máscaras chilenas |
| 4 · Cotizaciones | ✅ | Folio atómico, editor con autoguardado y vista previa, listado con indicadores/filtros/búsqueda, versiones, anular |
| 5 · Envío y cliente | ❌ **siguiente** | Token público, vista del cliente, aceptar/rechazar, PDF, correos, recordatorios |
| 6 · Ajustes y equipo | ❌ | Cuatro secciones, firma, roles e invitaciones, UF/USD, formato del identificador editable |
| 7 · Verificación del negocio | ❌ | Documentos legales (propuesta en `PROMPT.md` §6.12) |
| 8 · Pulido | ❌ | Accesibilidad (hallazgos HIG acumulados), vencimiento automático, auditoría de seguridad |

**Git:** los PR #1 a #4 están fusionados en `dev` (rama por defecto). `prod` existe pero apunta al commit raíz `c18b4ac`: producción **no está desplegada**. Hay 92 tests en verde, `typecheck`, `lint` y `format:check` limpios. Esta rama (`im-fran/docs/traspaso-sesion`) solo agrega documentación.

**Qué NO está hecho ni verificado (sé honesto con esto):**
- El **envío real** de cotizaciones: el botón "Enviar cotización" del editor está deshabilitado. Los estados `enviada`, `aceptada` y `rechazada` solo se probaron **forzándolos por SQL**. Nunca se envió un correo.
- **Producción** sin migrar ni desplegar (la D1 `cotizaciondigital` y el bucket `cotizaciondigital-logos` existen, vacíos).
- **Sin E2E de Playwright**; todo se probó con tests de servicio, `curl` y el navegador a mano.
- Fran informó que "todo funciona" tras probar dev, incluido el login real contra el SSO; yo no pude iniciar sesión por él. El SSO de dev **no** tiene registrado `http://localhost:3000/auth/callback`, así que el login no funciona en local.
- Sin rate limit en ninguna ruta; sin cron; sin backups de D1 verificados.

## 3. Ambientes y recursos

| Ambiente | Rama | Dominio | Worker | D1 | R2 (logos) |
|---|---|---|---|---|---|
| Local | — | `localhost:3000` | — | emulada en `.wrangler/state` | emulado |
| Desarrollo | `dev` | `dev.cotizaciondigital.cl` ✅ desplegado | `cotizaciondigital-dev` | `cotizaciondigital-dev` | `cotizaciondigital-logos-dev` |
| Producción | `prod` | `cotizaciondigital.cl` ❌ | `cotizaciondigital` | `cotizaciondigital` | `cotizaciondigital-logos` |

- Cuenta de Cloudflare: **"Fran Account"** (`account_id` fijo en `wrangler.jsonc`; el login de wrangler también ve la cuenta de UTEM y sin `account_id` falla en modo no interactivo). Los ids de D1 están en `wrangler.jsonc` (no son secretos).
- Los Custom Domains los crea el propio deploy (`routes` con `custom_domain: true`).
- Dominios de correo ya dados de alta en Email Service: `mail.cotizaciondigital.cl` (prod) y `mail-dev.cotizaciondigital.cl` (dev), remitentes `<area>@…` (`cotizaciones`, `notificaciones`). **Falta el binding `send_email`** en `wrangler.jsonc`.
- Hoy **no hay secretos** (`secrets.required` está vacío en los tres bloques); las `vars` por ambiente están en `wrangler.jsonc`.
- Orden de un despliegue: `pnpm drizzle:migrate:<env>` (usa `--remote`, **antes**) → `pnpm run deploy:<env>` → `curl <dominio>/api/health`. Nunca `pnpm deploy` (es un comando propio de pnpm).

## 4. Cómo trabajar y verificar

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test   # las cuatro deben pasar
pnpm dev            # http://localhost:3000 (reutiliza el que corra; no abras un segundo)
pnpm generate-types # tras tocar wrangler.jsonc (regenera worker-configuration.d.ts)
pnpm drizzle:generate && pnpm drizzle:migrate   # tras tocar database/drizzle/schema/
```

**Datos locales de prueba.** El SSO no funciona en local, así que se inserta una sesión a mano y se pone la cookie `cd_sesion` en el navegador. La base guarda el **hash SHA-256** del token:

```bash
H=$(printf 'token-de-prueba-local' | shasum -a 256 | cut -d' ' -f1)
pnpm exec wrangler d1 execute cotizaciondigital --local --command "
 INSERT OR IGNORE INTO usuario (id, sub_sso, nombre, correo) VALUES ('u-test','sub-test','Francisco Solís','test@example.cl');
 INSERT OR REPLACE INTO sesion (id_hash, usuario_id, expira_en) VALUES ('$H','u-test', unixepoch()+86400);"
# En el navegador: document.cookie='cd_sesion=token-de-prueba-local; path=/'
```

El negocio de prueba local es `panaderia-los-aromos` (créalo desde `/negocios/nuevo` con un RUT válido, p. ej. `76.123.456-0`). **El RUT de ejemplo del prompt (`76.123.456-7`) NO tiene dígito verificador válido.** Para forzar un estado sin el envío real: `UPDATE cotizacion SET estado='enviada', valida_hasta=unixepoch()+5*86400 WHERE id='…'`.

**Cómo se verifica aquí (lo que se hizo en cada fase, repítelo):** tests en `tests/` (Vitest dentro de workerd, D1 real, sin mocks) → `curl` contra la API (401 sin sesión, 404 idéntico para otro negocio, 403 por rol u origen ajeno, 422 con mensajes) → navegador contra `pnpm dev` y contra el build (`pnpm build && pnpm preview`) con clics reales (los menús de React Aria no se prueban bien con JS sintético) → revisar a 375 px que no haya desborde horizontal → desplegar a dev y comprobar `/api/health`.

## 5. Arquitectura y decisiones (el porqué está en `PROJECT.md`)

- **Un solo Worker** sirve SSR (Vike), la API (`/api`, Hono) y, desde la fase 5, los cron. Raíz plana sin `src/`: `pages/`, `server/`, `shared/` (código **puro**, sin `cloudflare:*`/`hono`/`react`), `components/`, `lib/`, `database/`, `tests/`, `docs/`.
- **Auth:** PKCE directo (sin Better Auth). Sesión propia en D1 (`sesion` guarda solo el hash del token; cookie `cd_sesion` HttpOnly, SameSite=Lax). Estado del login en `login_estado` (un solo uso). CSRF: SameSite + comprobación de `Origin` (`server/csrf.ts`).
- **Autorización por negocio, una sola vía:** todo endpoint bajo un negocio se declara con `negocioHandler` (`server/api/negocio-handler.ts`): sesión + origen + membresía + rol. Un negocio ajeno responde **404 igual que uno inexistente**. Los servicios reciben el `negocioId` ya autorizado y lo ponen en todo `WHERE`. En páginas la autorización va en `pages/n/@negocio/+data.ts`; **un `+data.ts` hijo reemplaza al del padre**, por eso las secciones cargan por API con TanStack Query (`lib/queries.tsx`).
- **Modelo:** `usuario`, `negocio`, `miembro`, `sesion`, `login_estado`, `contacto`, `producto`, `cotizacion`, `cotizacion_linea`, `evento_cotizacion` (migraciones `0000`–`0003`). Montos en CLP **enteros**; fechas en UTC y se muestran en `America/Santiago` (`shared/fechas.ts`).
- **Cotizaciones:**
  - Folio atómico con `UPDATE negocio SET siguiente_folio = siguiente_folio + 1 … RETURNING` (sin Durable Object); nunca se reutiliza.
  - El `codigo` visible (`N° 0001-15122026-ZG5N`) lo genera `shared/folio.ts` desde el formato del negocio; cada versión tiene el suyo.
  - **Versiones:** editar una enviada crea otra fila con el mismo `folio` y `version + 1`; la anterior queda con `reemplazada_por_id` ("desactualizada", una marca, no un estado) y el servidor rechaza editarla, versionarla o responderla. Una `aceptada` no se edita, solo se anula.
  - **`vencida` se deriva** (`enviada` con `valida_hasta` pasada); no se guarda. Las reglas de qué se puede hacer en cada estado están en `shared/estados.ts` (`puedeEditar`, `puedeAnular`, `puedeNuevaVersion`, **`puedeResponder`** — ya existe y está testeada, úsala en la fase 5).
  - **El servidor recalcula siempre los totales** (`shared/totales.ts`: IVA sobre neto, IVA incluido, exento; descuento libre 0–100 %).
  - `HojaCotizacion` (`components/cotizaciones/`) es la hoja del cliente; **reutilízala** para la vista pública y el PDF.
- **Datos chilenos** en `shared/mascaras.ts` (RUT con módulo 11 y K, teléfono E.164, monto CLP, correo, SKU), usados igual en cliente y servidor (`PROMPT.md` §8.5). Los campos de formulario salen de `components/ui/campos.tsx` (React Aria); no uses `<input>` sueltos.
- **Logos:** generados (`shared/logo-semilla.ts`) o subidos a R2, validados por **contenido**; los SVG se rechazan si traen scripts, eventos o enlaces externos (`shared/svg.ts`). `/api/logo/:id` es público y se sirve con CSP `sandbox`.
- **CSP con nonce** emitida por `pages/+headersResponse.ts`; no la declares en `secureHeaders`.

## 6. Qué sigue: fase 5 (envío y vista del cliente)

Alcance según `PROMPT.md` §6.10, §6.6 ("Enviar") y §7. Decisiones **ya tomadas por Fran**: el PDF va **adjunto** al correo; los recordatorios automáticos entran en v1 (a los 7, 5, 3 y 1 días **antes del vencimiento**, apagables por negocio; un aviso nunca se manda dos veces ni si su fecha ya pasó al enviar); remitentes `cotizaciones@` y `notificaciones@` por ambiente; el correo de dev lleva `[DEV]` en el asunto y no debe salir a contactos reales fuera de una lista permitida.

Piezas a construir, en este orden sugerido:
1. **Enviar** (`POST /api/n/:negocio/cotizaciones/:id/enviar`, rol que escribe): valida contacto con correo y al menos una línea, fija `valida_hasta` (`validaHasta(desde, validezDias)` ya existe), congela montos, pasa a `enviada`, genera `token_publico` (aleatorio **≥128 bits**, base64url, único; `tokenAleatorio()` en `server/auth/pkce.ts` sirve), evento `enviada`. Requiere una **migración** que agregue a `cotizacion` las columnas que faltan (`token_publico` único, `respondida_en` ya está, `respuesta_nombre`, `respuesta_oc`, `rechazo_motivo`, `rechazo_comentario`, IP y user-agent de la respuesta) y habilitar el botón del editor (`EditorCotizacion.tsx`).
2. **Vista pública `/c/:token`** (sin login, `noindex`, sin encabezado de la app): hoja + aviso de estado (pendiente, aceptada, rechazada, vencida, **desactualizada** con enlace a la vigente), formularios de aceptar (nombre precargado, OC opcional, check obligatorio) y rechazar (motivo + comentario, con "Cambiar mi respuesta" mientras esté vigente), "Tengo una pregunta" (`mailto:`), registro del evento `abierta` (primera vez, luego con límite). **Exige `puedeResponder` en el servidor**: no se acepta una vencida, anulada, ya reemplazada ni un borrador. **Rate limit** en aceptar/rechazar. El token **no debe aparecer en logs ni analytics**. Esta vista **no es firma electrónica**: es un registro de aceptación.
3. **Correo** (Cloudflare Email Service): agregar el binding `send_email` en los tres bloques de `wrangler.jsonc` (recuerda: no se heredan); plantillas HTML simples con estilos en línea; correo al cliente (resumen, botón "Ver cotización", **PDF adjunto**, copia a `correos_copia`, reply-to del negocio), aviso al negocio al aceptar/rechazar y recordatorios. Un Worker desplegado **no puede usar SMTP**.
4. **PDF** con Cloudflare Browser Rendering a partir de la misma `HojaCotizacion`, guardado en R2 (bucket nuevo por ambiente, privado) y reutilizado en el correo.
5. **Cron** diario (`triggers.crons` + `scheduled` en `+server.ts`) para los recordatorios; la caducidad sigue derivándose.
6. Tests mínimos: aceptar y rechazar por token, no aceptar vencida/anulada/desactualizada, aislamiento, token imposible de adivinar, y un E2E de Playwright del flujo completo (crear negocio → producto → contacto → cotización → enviar → aceptar como cliente).

Antes de empezar confirma con Fran: dominio/bucket del PDF, si el recordatorio sale con el PDF o solo con el enlace, y el límite de reenvíos. Los bindings nuevos (`send_email`, Browser Rendering, R2 del PDF, rate limit) hay que crearlos con wrangler en **dev y prod** y repetirlos en cada `env.*`.

## 7. Pendientes que son de Fran (no los hagas solo)

- Proteger `dev` y `prod` en GitHub (PR obligatorio y `check` requerido), y un token de Cloudflare como secreto del repo si quiere deploy automático.
- Registrar `http://localhost:3000/auth/callback` y `/ingresar` (post-logout) en el cliente **dev** del SSO.
- Decidir cuándo desplegar **producción** (migrar y desplegar `prod`) y la verificación con documentos legales (`PROMPT.md` §6.12: quién revisa, plazos, si es obligatoria, validación contra el SII, retención).
- Merge de cada PR: **siempre lo hace o lo confirma él**.

## 8. Reglas del repo y flujo de trabajo

- **Ramas** `im-fran/<tipo>/<descripcion-kebab>`, **Conventional Commits en español**, un PR por fase hacia `dev`. **Nunca** commit ni push directo a `dev` o `prod`; no hagas merge, push de tags ni force-push sin que Fran lo confirme.
- **Gate de accesibilidad:** el plugin `apple-hig` bloquea commits que incluyan archivos de UI sin una revisión aprobada. Flujo: `git add -A` → `/hig-review --staged` (lanza un subagente `design-reviewer`) → si el veredicto es **`high=0`**, ejecutar `node ~/.claude/plugins/cache/apple-hig/apple-hig/1.10.0/hooks/hig-gate.mjs --pass` → hacer los commits. Un hallazgo **alto** bloquea: arréglalo y repite. Los medios y bajos se anotan en `docs/PROJECT.md` para la fase 8. **No uses** `HIG_GATE_BYPASS`.
- **Bitácora:** un hook (`.claude/hooks/session-progress.sh`) exige una entrada en `docs/PROGRESS.md` por sesión con cambios, y reflejar en `docs/PROJECT.md` lo que cambie de estado.
- **Un PR por fase** con descripción (qué trae, verificación, pendiente) que termina en `🤖 Generated with [Claude Code](https://claude.com/claude-code)`; los commits terminan con la línea `Co-Authored-By` que indique el sistema.
- **Verifica antes de afirmar** y **reporta con honestidad** lo que no pudiste comprobar (p. ej. el login real, el envío de correos).

## 9. Trampas ya pagadas (resumen; el detalle está en `CLAUDE.md` §8)

- `vitest` debe quedarse en `^4.1` (el pool de Cloudflare no soporta la 5; el pool fue renombrado a `@cloudflare/vitest-plugin`, migración pendiente).
- **No uses el CLI de shadcn** (pisó los tokens); los componentes son propios. Modal con **React Aria**, no Radix (los menús de `Select`/`ComboBox` no registran el clic dentro de un modal de Radix). `validationBehavior="aria"` en los campos.
- `throw render(404)` en un `+data.ts` necesita `pages/_error/+Page.tsx`; si no, responde 500.
- `wrangler.jsonc`: `vars`, `secrets` y bindings **no se heredan** entre `env.*`; repite todo en `dev` y `prod`. Aplica las migraciones con `--remote` **antes** del deploy.
- `pnpm preview` deja el servidor anterior vivo: `pkill -f vike; pkill -f workerd` antes de lanzar otro.
- `oxfmt` reformatea el JSX y los scripts que editan por texto exacto dejan de calzar en silencio; usa expresiones regulares o lee el archivo antes. Para quitar tildes usa `/\p{M}/gu`.
- **Nunca** edites un documento con `open(p, "w").write(open(p).read()…)`: trunca el archivo antes de leerlo. Así se perdió la bitácora entre las fases 2 y 4 (restaurada el 2026-12-15 desde el historial de git). Lee a una variable primero.
- Los RUT de prueba deben tener dígito verificador válido (el ejemplo `76.123.456-7` del prompt no lo tiene).

## 10. Hallazgos pendientes (todos para la fase 8)

Los hallazgos de las revisiones HIG de las fases 2, 3 y 4 (varios medios y bajos por fase) están listados con su verificación en `docs/PROJECT.md` → "Gaps abiertos". Los más relevantes: el borde de los campos (`borde-campo`) tiene 2,8:1 de contraste y debería oscurecerse; la pestaña activa se distingue solo por color; la tipografía está en px; el texto de aviso sobre fondo amarillo da 4,49:1.

Otros pendientes técnicos: eliminar contactos sin cotizaciones (hoy solo se archivan), búsqueda de cotizaciones sin ignorar tildes (SQLite `LIKE`), borradores vacíos que se acumulan, comprobar que el CI **falla** de verdad en una rama de prueba, y la migración del pool de tests.
