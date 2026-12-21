# CotizacionDigital — cómo se trabaja aquí

Web app gratuita para MiPymes chilenas: arman cotizaciones con su marca, las envían por correo y siguen cada una hasta que el cliente la acepta o rechaza desde un enlace. El encargo completo está en `docs/PROMPT.md` (**manda sobre este archivo en producto; este manda en cómo se trabaja**). Estado actual: `docs/PROJECT.md`. Bitácora: `docs/PROGRESS.md`.

## 1. Reglas que no se negocian

1. **Aislamiento por negocio en toda consulta.** Cada endpoint verifica membresía y rol del usuario en ese negocio con `obtenerMembresia` (`server/negocios/service.ts`); ningún ID se acepta sin ese chequeo. En páginas la autorización va en `+data.ts` (servidor), no en guards de cliente. Un fallo aquí expone datos de otro cliente.
2. **El servidor recalcula siempre los totales.** Nunca confíes en montos del cliente. El cálculo vive en `shared/formato.ts` y se usa igual en cliente y servidor.
3. **Montos en CLP enteros**, sin decimales. Fechas en UTC en la base; se muestran en `America/Santiago`.
4. **Una cotización enviada es inmutable.** Editarla crea una versión nueva; la anterior queda "desactualizada" y el servidor rechaza aceptar/rechazar sobre ella (`docs/PROMPT.md` §5). Una `aceptada` no se edita, solo se anula.
5. **El folio nunca se reutiliza** y se asigna con una sola sentencia atómica (`UPDATE negocio SET siguiente_folio = siguiente_folio + 1 … RETURNING`, ver `crearBorrador`) para que dos personas no tomen el mismo número. No lo calcules con un `SELECT MAX` ni lo leas y luego lo escribas.
6. **Nada de colores, radios ni sombras fuera de los tokens** (`pages/tailwind.css`, fuente: `docs/marca/tokens/tokens.json`). `naranjo-500` nunca lleva texto blanco; el color de acción es `naranjo-700`.
7. **Los bindings y vars no se heredan entre `env.*` de wrangler.** Repite la lista completa en `dev` y `prod`.
8. **Nunca commit ni push directo a `dev` o `prod`.** Todo entra por PR a `dev`; `dev` → `prod` también por PR.
9. **Verifica antes de afirmar.** "Debería funcionar" no cuenta: corre el comando o abre el navegador.

## 2. Ambientes y ramas

| Ambiente   | Rama   | Dominio                    | Worker                  | SSO                              | Correo                                 |
| ---------- | ------ | -------------------------- | ----------------------- | -------------------------------- | -------------------------------------- |
| Local      | —      | `localhost:3000`           | —                       | issuer dev                       | binding simulado                       |
| Desarrollo | `dev`  | `dev.cotizaciondigital.cl` | `cotizaciondigital-dev` | `api-dev.franciscosolis.cl/auth` | `<area>@mail-dev.cotizaciondigital.cl` |
| Producción | `prod` | `cotizaciondigital.cl`     | `cotizaciondigital`     | `api.franciscosolis.cl/auth`     | `<area>@mail.cotizaciondigital.cl`     |

Cada ambiente tiene sus propios recursos (D1, R2, KV, secretos). Nunca los compartas: una prueba en dev no debe tocar producción.

## 3. Estructura

Raíz plana, sin `src/`. La capa decide qué puede importar.

```
+server.ts        Entry del Worker (fetch; después scheduled para los cron)
pages/            Rutas de Vike (+config, +Layout, +headersResponse, tailwind.css, <ruta>/+Page.tsx)
server/           Todo lo que solo corre en el Worker (hono.ts, db-middleware, api/<recurso>.ts)
shared/           Código PURO cliente/servidor: formato CLP/RUT/totales, logo semilla, csp, schemas Zod
components/ui/    Primitivas (botón, insignia, tarjeta, tabla, modal, toast) y `campos.tsx` (React Aria: texto, RUT, teléfono, monto, SKU, selector, sugerido, interruptor, opciones)
components/app/   Piezas de la app (Header, BarraInferior, AppShell, LogoNegocio, SeccionNegocio)
components/catalogo/ Formularios y diálogos de contactos y productos
lib/              Utilidades de cliente (cn)
database/         drizzle/schema/ (fuente de verdad), migrations/ (generadas, NUNCA a mano), d1/
tests/            Vitest dentro de workerd (D1 real, sin mocks)
public/           Fuentes Manrope, favicon, logos de marca
docs/             PROMPT.md (encargo), PROJECT.md, PROGRESS.md, design/, marca/, codigo-referencia/
```

| Si el código…                             | Va en                                                    |
| ----------------------------------------- | -------------------------------------------------------- |
| Es lógica pura y testeable sola           | `shared/` (no importa `cloudflare:*`, `hono` ni `react`) |
| Necesita la base, un binding o un secreto | `server/`                                                |
| Es un handler HTTP                        | `server/api/` (un archivo por recurso)                   |
| Es una ruta                               | `pages/`                                                 |

## 4. Stack (versiones consultadas al registro el 2026-11-29)

| Pieza        | Elección                                                                          | Por qué esta y no otra                                                                       |
| ------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Runtime      | Cloudflare Workers (`compatibility_date` 2026-03-12, `nodejs_compat`)             | Un solo Worker sirve SSR, API y cron; mismo modelo que YoAgendo                              |
| Framework    | Vike `0.4.270` **exacto** + `vike-react`                                          | SSR con control por página; sus minors mueven APIs, por eso se pinea                         |
| Servidor     | Hono `4.13` + `@vikejs/hono`                                                      | Web Standards, arranque casi nulo                                                            |
| Base         | D1 + Drizzle `0.45` + drizzle-kit                                                 | SQL plano tipado, migraciones `.sql` revisables; Prisma no corre en Workers                  |
| Estilos      | Tailwind `4.3` (config en CSS, **sin `tailwind.config.js`**)                      | Los tokens de marca se mapean con `@theme inline`                                            |
| Inputs       | **React Aria Components** (`react-aria-components`) en `components/ui/campos.tsx` | Teclado, foco y lectores de pantalla resueltos; los campos chilenos son wrappers con máscara |
| Componentes  | Propios; modal con React Aria, menú de usuario con Radix (`radix-ui`) + `cva`     | Ver trampa 3: el CLI de shadcn pisó los tokens; el patrón es el mismo                        |
| Validación   | Zod `4`                                                                           | Un schema por recurso, usado por formulario y handler                                        |
| Lint/formato | oxlint (`--type-aware`) + oxfmt                                                   | Una pasada en milisegundos; reemplaza a ESLint y Prettier                                    |
| Tests        | Vitest **`^4.1`** + `@cloudflare/vitest-pool-workers`                             | El pool exige Vitest 4 (ver trampa 2)                                                        |
| TypeScript   | `7.0` (`strict`)                                                                  | —                                                                                            |
| Paquetes     | pnpm `12.6`                                                                       | `pnpm-workspace.yaml` con `allowBuilds` (esbuild, workerd)                                   |

Opt-in aún **sin añadir** (se agregan cuando su fase lo pida): R2 (logos, firma, PDF), KV (indicadores UF/USD), Cron (vencimiento y recordatorios), Email Service, Browser Rendering (PDF), Durable Object (folio), Rate limiting y Turnstile (vista pública). Prohibido: ESLint/Prettier, Prisma, `axios`, `nodemailer`, `moment`/`date-fns`, MUI/Chakra, Google Fonts en producción.

## 5. Comandos

| Qué                 | Comando                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Servidor local      | `pnpm dev` (reutiliza el que ya corra; no abras un segundo)                                                                                                                                |
| Tipos de Cloudflare | `pnpm generate-types` (regenera `worker-configuration.d.ts`; no se edita)                                                                                                                  |
| Calidad             | `pnpm typecheck` · `pnpm lint` · `pnpm format:check` · `pnpm test`                                                                                                                         |
| Migración           | cambiar `database/drizzle/schema/` → `pnpm drizzle:generate` (**lee el `.sql`**) → `pnpm drizzle:migrate`                                                                                  |
| Build/Preview       | `pnpm build` · `pnpm preview`                                                                                                                                                              |
| Deploy              | `pnpm run deploy:dev` / `pnpm run deploy:prod` (nunca `pnpm deploy`: es un comando propio de pnpm)                                                                                         |
| Publicar versión    | `pnpm tag` (terminal interactiva: ambiente, mayor/menor/parche, versión, push). Un tag `X.Y.Z.dev` despliega a dev con `.github/workflows/deploy-dev.yml`; `X.Y.Z` (prod) aún no despliega |

## 6. Entorno y secretos

`vars` (públicas, versionadas) y `secrets.required` (solo los **nombres**) viven en `wrangler.jsonc`; los valores locales, en `.dev.vars` (gitignored, plantilla en `.dev.vars.example`). Nunca subas `.dev.vars` como archivo de secretos: pisa las `vars`. Para subir secretos usa un `.dev.vars.deploy` aparte. El `client_id` del SSO es `cotizaciondigital` en todos los ambientes.

## 7. Convenciones

- **Idioma:** UI y textos en español de Chile, trato de **tú**, verbos concretos ("Crear negocio"). Código e identificadores en español de dominio (`negocio`, `cotizacion`) y términos técnicos en inglés.
- **Datos chilenos:** máscara, normalización y validación viven en `shared/mascaras.ts` (RUT, teléfono E.164, monto CLP, correo, SKU) y se usan igual en cliente y servidor (`docs/PROMPT.md` §8.5). Nunca valides un RUT o un teléfono con una regex suelta. Los campos de formulario salen de `components/ui/campos.tsx`; no uses `<input>` sueltos.
- **Endpoints bajo un negocio:** se declaran SIEMPRE con `negocioHandler` (`server/api/negocio-handler.ts`), que exige sesión, origen válido y membresía (y rol si `escribe`). Los servicios de `server/catalogo/` reciben el `negocioId` ya autorizado y lo ponen en todo `WHERE`.
- **Respuesta de la API:** siempre `{ data }` o `{ error: { code, message } }` con `code` en `SCREAMING_SNAKE_CASE` (`server/api/response.ts`). No uses `Response.redirect()` en handlers: usa el helper `redirect()`.
- **CSP:** la emite `pages/+headersResponse.ts` con nonce por request. No la declares en `secureHeaders`.
- **Versión:** la app muestra su versión (el tag, o `local`) en el footer, en `<html data-app-version>`, en `<meta name="app-version">` y en la cabecera `X-App-Version`. Sale de `APP_VERSION` (Vite `define`, ver `vite.config.ts`); el workflow la fija con el tag.
- **Git:** ramas `im-fran/<tipo>/<descripcion-kebab>`; Conventional Commits en español. Antes de cada commit revisa el diff (sin secretos ni `.env`).
- **Accesibilidad AA:** foco visible, labels asociados, `aria-*` en steppers/radios/toggles, objetivos táctiles ≥ 44 px, `prefers-reduced-motion`.
- **Responsive:** mobile first; verifica a 375, 768 y 1280 px. Las tablas pasan a tarjetas en móvil.
- **Datos de ejemplo** (Panadería Los Aromos…) son ficticios: solo en seeds de dev y en `/componentes`, nunca en producción.

## 8. Trampas ya pagadas

Formato: **síntoma → causa → regla**. Añade una entrada por cada depuración que cueste más de una hora.

1. **Tests no arrancan: `SyntaxError: Unexpected identifier 'file'` al iniciar el worker del pool.** `pnpm add vitest` instala la 5.x y `@cloudflare/vitest-pool-workers@0.23` solo soporta `^4.1`. → Mantén `vitest@^4.1` hasta que el pool declare soporte para 5.
2. **El CLI de shadcn (`shadcn@4`, estilo `radix-nova`) reescribió `pages/tailwind.css` con colores neutros, instaló `@fontsource-variable/geist` y un paquete `cn` ajeno, y cambió `lib/utils.ts` a `export { cn } from "cn"`.** → No corras `shadcn init/add` en este repo. Los componentes de `components/ui/` se mantienen a mano; `lib/utils.ts` define `cn()` con `clsx` + `tailwind-merge`.
3. **`pnpm preview` deja el servidor anterior vivo y el nuevo no puede usar el puerto 3000: los assets con hash nuevo devuelven 500 y la página sale sin estilos.** → Mata el preview previo (`pkill -f vike; pkill -f workerd`) antes de lanzar otro.
4. **Desbordamiento horizontal en móvil con grids de tarjetas.** `grid` sin `grid-cols-1` deja el ancho mínimo del contenido y empuja la página. → En móvil usa `grid-cols-1` explícito y `min-w-0` en hijos flex.
5. **`wrangler.jsonc`: el deploy sale OK y el Worker falla en caliente** si un `env.*` no repite `vars`, `secrets` o bindings (no se heredan), si no existe el recurso, o si falta aplicar migraciones con `--remote` antes del deploy. → Ver regla 7 y `docs/PROJECT.md` (checklist de despliegue).
6. **`wrangler types` sin `secrets.required` deriva `Env` del `.dev.vars` local** y borra claves si está incompleto. → Declara siempre los secretos en `secrets.required`.
7. **Un Worker desplegado no puede abrir SMTP**: el correo va por Cloudflare Email Service (HTTP/binding).
8. **`throw render(404)` en un hook `+data.ts` responde 500 si no hay `pages/_error/+Page.tsx`** (Vike muestra "An error occurred"). → Mantén la página de error; un negocio ajeno y uno inexistente deben verse idénticos (404).
9. **`@cloudflare/vitest-pool-workers` fue renombrado a `@cloudflare/vitest-plugin`** (aviso al correr los tests); el pool viejo no recibe actualizaciones y es por eso que está atado a Vitest 4. → Migrar con `npx @cloudflare/codemods vitest:pool-workers-to-vitest-plugin` y revisar si permite Vitest 5 (pendiente, ver `docs/PROJECT.md`).
10. **Un `+data.ts` en una subcarpeta REEMPLAZA al del padre (no se combinan).** Si `pages/n/@negocio/<sección>/+data.ts` existiera, `pages/n/@negocio/+data.ts` (la autorización por negocio) dejaría de correr en esa ruta. → Las secciones del negocio no definen `+data.ts`: cargan sus datos por la API con TanStack Query (`lib/queries.tsx`), que pasa por `negocioHandler` en cada petición.
11. **React Aria valida con el navegador por defecto** (mensajes nativos en otro idioma, sobre los nuestros). → Los campos de `campos.tsx` usan `validationBehavior="aria"` y muestran solo el `error` que les pasas; `FieldError` no acepta `role`.
12. **Un `Select`/`ComboBox` de React Aria dentro de un modal de Radix no registra el clic en las opciones** (su popover va en un portal que Radix trata como exterior; el valor no se asigna). → Todo modal usa `components/ui/dialog.tsx` (React Aria `Modal`); no vuelvas a un `Dialog` de Radix mientras haya selectores dentro.
13. **`oxfmt` convierte `[\u0300-\u036f]` en caracteres combinantes literales ilegibles.** → Para quitar tildes usa `/\p{M}/gu`.
14. **`oxfmt` reformatea el JSX y los scripts que editan por texto exacto dejan de calzar** (falla en silencio con `str.replace`). → Tras formatear, parchea con expresiones regulares o lee el archivo antes de editarlo.
15. **Los worktrees viven dentro del repo** (`.claude/worktrees/`): están excluidos de Vite (`server.watch.ignored`) y de Vitest (`exclude`); mantenlo así.

## 9. Lo que este documento no cubre (decídelo antes de la fase que lo toca)

Observabilidad de errores (solo Workers Analytics Engine, sin Sentry), i18n (un idioma: es-CL), backups de D1 (Time Travel: verifica que puedes restaurar antes de tener datos reales), tests de accesibilidad automáticos (`axe` en el E2E, fase 7).
