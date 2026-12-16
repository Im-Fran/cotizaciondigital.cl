# CotizacionDigital

## El producto
Web app gratuita (cotizaciondigital.cl) para que micro y pequeñas empresas chilenas armen cotizaciones con su marca, las envíen por correo y sigan cada una hasta que el cliente la acepte o rechace desde un enlace público. Sin planes ni cobros en v1. Dueño: FranciscoSolis E.I.R.L. El encargo completo y las decisiones de producto están en `docs/PROMPT.md`.

## Estado en una mirada
| Área | Estado | Nota |
| --- | --- | --- |
| Fase 1 · Base | ✅ | Vike + Hono en Workers, D1 + Drizzle, tokens/fuentes, layout/encabezado, componentes base |
| Fase 2 · Acceso y negocio | ✅ | SSO OIDC (PKCE directo), sesión en D1, ingreso, selección y creación de negocio con logo (generado o subido a R2). Falta probar el login real de punta a punta (ver gaps) |
| Fase 3 · Catálogo | ✅ | Contactos (alta/edición, búsqueda, detalle, archivar, importar CSV) y productos (alta/edición, categorías, desactivar, IVA en la vista), con React Aria y máscaras chilenas. Desplegado en dev |
| Fase 4 · Cotizaciones | ✅ | Folio atómico, editor con autoguardado y vista previa, listado con indicadores, filtros y búsqueda, versiones y anulación. Desplegado en dev. El envío es de la fase 5 |
| Fase 5 · Envío y cliente | ❌ | Token público, vista del cliente, PDF, correos, recordatorios |
| Fase 6 · Ajustes y equipo | ❌ | Cuatro secciones, firma, roles, UF/USD |
| Fase 7 · Verificación del negocio | ❌ | Documentos legales, revisión manual, disputa de RUT (`docs/PROMPT.md` §6.12) |
| Fase 8 · Pulido | ❌ | Responsive, a11y (incluye los hallazgos HIG), vencimiento automático, auditoría de seguridad |

## Stack y arquitectura
Ver `CLAUDE.md` §4. Un solo Worker sirve SSR, `/api` y (desde la fase 5) los trabajos programados. Decisiones propias del proyecto, aparte del stack:
- **Componentes UI a mano sobre Radix**, no con el CLI de shadcn (ver `CLAUDE.md` §8, trampa 2). Misma estructura (cva + Radix + `cn`).
- **`<select>` nativo** estilizado en vez del Select de Radix: accesible y con el selector del sistema en móvil.
- **Logo del negocio generado** con `shared/logo-semilla.ts` (incluye la corrección `>>>`; el test cubre 20.000 semillas).
- **Autenticación: PKCE directo, sin Better Auth** (decidido en la fase 2). Hay un solo proveedor OIDC y un solo flujo (authorization code + PKCE, cliente público, sin `client_secret`); Better Auth sumaría una dependencia grande y su propio esquema de usuarios/cuentas/sesiones para algo que son ~250 líneas (`server/auth/`). Los endpoints se descubren desde `/.well-known/openid-configuration`; se piden `openid profile email`. El ID token se valida (iss, aud, exp, nonce) sin verificar firma, porque llega directo del endpoint de tokens por TLS (OIDC Core §3.1.3.7), y el perfil sale del `userinfo`.
- **Sesión propia en D1:** la cookie `cd_sesion` (HttpOnly, SameSite=Lax, Secure en https, 30 días) lleva un token aleatorio de 256 bits y la tabla `sesion` guarda solo su hash SHA-256; se puede revocar y el logout la borra de verdad. El estado del login en curso (`state`, verifier, nonce) vive 10 minutos en `login_estado`, de un solo uso, y el `state` también va en la cookie `cd_login` para atar el callback al navegador. No hay secretos nuevos que administrar.
- **Autorización por negocio en `+data.ts`**, no en guards de cliente: `pages/n/@negocio/+data.ts` exige sesión y membresía activa (`obtenerMembresia`) y responde 404 igual para un negocio ajeno que para uno inexistente. Toda API bajo un negocio debe pasar por `obtenerMembresia`.
- **CSRF:** SameSite=Lax más comprobación de `Origin` (o `Sec-Fetch-Site`) en las mutaciones (`server/csrf.ts`).
- **Logos:** los subidos van a R2 (`LOGOS`, clave `logos/<negocioId>`), se validan por contenido (PNG, JPG, SVG; máx. 2 MB) y los SVG se rechazan si traen scripts, eventos, enlaces externos o entidades (`shared/svg.ts`). `GET /api/logo/:id` es público (lo mostrarán las cotizaciones) y sirve con CSP `sandbox` y `nosniff`.

- **Inputs con React Aria** (`components/ui/campos.tsx`): campo de texto, RUT, teléfono, monto, SKU, selector, sugerido (combobox con valor libre), interruptor y grupo de opciones. El modal (`dialog.tsx`) también es de React Aria; Radix queda solo para el menú de usuario. Los inputs de crear negocio ya usan estos componentes.
- **Datos chilenos en `shared/mascaras.ts`**: RUT (`76.123.456-0`, cuerpo de 7–8 dígitos), teléfono (`+56 9 1234 5678`, se guarda E.164; móvil 9, Santiago 2 y códigos de área regionales), monto CLP (`$1.250.000`), correo, lista de correos en copia (máx. 5) y SKU. Misma validación en cliente y servidor (Zod en `shared/schemas/catalogo.ts`).
- **Catálogo por API, no por `+data.ts`**: las secciones del negocio cargan con TanStack Query contra `/api/n/:negocio/…`; todo endpoint pasa por `negocioHandler` (sesión + origen + membresía + rol). Un `+data.ts` hijo reemplazaría la autorización del padre (ver `CLAUDE.md` §8). Roles: administrador y emisor escriben; solo lectura ve.
- **Contactos se archivan, no se borran** (no hay `DELETE` todavía); un contacto sin cotizaciones se podrá eliminar cuando existan las cotizaciones (fase 4). Los productos se desactivan.

- **Folio sin Durable Object:** el número sale de `UPDATE negocio SET siguiente_folio = siguiente_folio + 1 … RETURNING`, una sola sentencia atómica de SQLite: 12 borradores pedidos a la vez reciben 12 folios distintos (test de concurrencia). Un folio consumido por un intento fallido queda sin usar; nunca se reutiliza. El `codigo` visible (`N° 0001-15122026-ZG5N`) se genera con `shared/folio.ts` y cada versión tiene el suyo.
- **Vencida y desactualizada se derivan, no se guardan:** `vencida` = `enviada` con `valida_hasta` pasada (`shared/estados.ts`); "desactualizada" = `reemplazada_por_id` no nulo. Las acciones permitidas salen de las funciones puras de `shared/estados.ts` y el servidor las exige: no se edita, versiona ni responde lo que no corresponde.
- **El servidor recalcula siempre los totales** con el modo de impuesto de la propia cotización (`shared/totales.ts`: IVA sobre neto, IVA incluido y exento; descuento libre 0–100 %); el cliente solo calcula la vista previa y ambos coinciden al peso (verificado en el navegador).
- **`HojaCotizacion`** (`components/cotizaciones/`) es la hoja que ve el cliente; la usan la vista previa del editor y, en la fase 5, la vista pública y el PDF.
- **Los borradores se crean al presionar "Nueva cotización" / "Cotizarle" / "Cotizar"**, no al abrir una página, para que un refresco o un doble render no consuman folios. El editor ignora las líneas libres aún sin nombre al autoguardar (no bloquean el resto).
- **Solo CLP por ahora:** las cotizaciones en UF y USD llegan con la fase 6.

## Mapa del repositorio
Ver `CLAUDE.md` §3. Lo no evidente: `docs/` trae el paquete de diseño (capturas, especificaciones por pantalla en JSON, prototipo fuente, marca) y es la referencia visual; se excluye de tsconfig, vitest y oxfmt. `public/brand/` y `public/fonts/` son copias de `docs/marca/`.

## Modelo de dominio
Propuesta completa en `docs/PROMPT.md` §5. **Implementado hoy:** `cotizacion` (con `folio`, `version`, `codigo`, `reemplazada_por_id`, totales), `cotizacion_linea` y `evento_cotizacion` (migración `0003`), `contacto` y `producto` (migración `0002`; RUT único por contacto dentro de un negocio y SKU único por negocio, ambos opcionales), `usuario` (con `ultimo_negocio_id`), `negocio` (con `formato_folio`, `siguiente_folio`, `recordatorios_dias`), `miembro`, `sesion` y `login_estado` (`database/drizzle/schema/`, migraciones `0000` a `0003`). Invariantes: aislamiento por negocio; folio correlativo y nunca reutilizado; `(negocio_id, folio, version)` único; `codigo` único por negocio; siempre al menos un administrador.

## Entornos y despliegue
| Entorno | URL | Recursos | Cómo se despliega |
| --- | --- | --- | --- |
| Local | `localhost:3000` | D1 emulada en `.wrangler/state` | `pnpm dev` |
| Desarrollo | `dev.cotizaciondigital.cl` ✅ | Worker `cotizaciondigital-dev`, D1 `cotizaciondigital-dev` (migraciones 0000–0003), R2 `cotizaciondigital-logos-dev` | PR a rama `dev` → `pnpm run deploy:dev` |
| Producción | `cotizaciondigital.cl` | Worker `cotizaciondigital`, D1 `cotizaciondigital` | PR `dev` → `prod` → `pnpm run deploy:prod` |

Cuenta de Cloudflare: **Fran Account** (`account_id` en `wrangler.jsonc`; el login de wrangler también ve la cuenta de UTEM, así que sin `account_id` falla en modo no interactivo). Los Custom Domains los crea el propio deploy con `routes` (`custom_domain: true`) en cada `env.*`, sin pasos en el dashboard. Orden de un despliegue: `pnpm drizzle:migrate:<env>` (usa `--remote`, **antes** del deploy) → `pnpm run deploy:<env>` → `curl <dominio>/api/health`. Dev está desplegado con la fase 4; prod falta (su D1 y su bucket `cotizaciondigital-logos` ya existen, sin migrar).

## Gaps abiertos
- [ ] Recursos de **producción** sin desplegar: la D1 `cotizaciondigital` existe y está en `wrangler.jsonc`, pero falta `pnpm drizzle:migrate:prod` y `pnpm run deploy:prod` (crea el Custom Domain `cotizaciondigital.cl`) — verificación: `curl https://cotizaciondigital.cl/api/health` devuelve `environment: "prod"`.
- [ ] Comprobar que el CI **falla** de verdad: el job `check` ya pasó en verde en el PR #1; falta romper un test a propósito en una rama de prueba y ver el job en rojo.
- [ ] Proteger `dev` y `prod` en GitHub (PR obligatorio, job `check` requerido). Ambas ya existen en el remoto (sembradas en el commit `c18b4ac`) y `dev` es la rama por defecto.
- [ ] Deploy automático por rama (CI/CD) — falta un token de Cloudflare como secreto del repo.
- [ ] **Login real contra el SSO:** Fran informó que probó dev y "todo funciona"; el agente nunca pudo iniciar sesión por él. Falta repetirlo en producción tras desplegarla. Si falla, el log trae `sso_callback_error` con la causa.
- [ ] Registrar `http://localhost:3000/auth/callback` (y `/ingresar` como post-logout) en el cliente **dev** del SSO: hoy responde "redirect_uri is not registered for this client", así que el login local no funciona (las pantallas sí, con una sesión de prueba).
- [ ] **Hallazgos de la revisión HIG de la fase 2 (se corrigen en la fase 8)** (sin altos; revisión estática, sin render): (medio) la pestaña activa solo se distingue por color, falta una señal no cromática (barra superior de 2–3 px o ícono más grueso) en `Header.tsx`; (medio) el foco del menú de usuario es casi invisible por `outline-none` + `bg-naranjo-50` en `MenuUsuario.tsx`; (medio) la escala tipográfica está en px y no respeta el tamaño de fuente del usuario: pasar a rem y `min-h-11` en controles; (medio) en móvil el botón de ingreso puede quedar bajo el pliegue en `/ingresar`: compactar el panel de marca; (bajo) enfocar el primer campo con error y vincular el error del logo con `aria-describedby`; (bajo) `mt-auto … mt-6` duplicado en la tarjeta de `/negocios`, el pie no se ancla al fondo; (bajo) `/ingresar` tiene el h1 fuera de `<main>`; (bajo) el menú de usuario no muestra el nombre bajo 1280 px — verificación: nueva pasada `/hig-review` sin medios y revisión visual a 375, 768 y 1280 px.
- [ ] **Hallazgos de la revisión HIG de la fase 3 (se corrigen en la fase 8)**: (medio) el borde de campos y la pista del interruptor apagado (`borde-campo` `#a8988c`) tienen 2,8:1, bajo el 3:1 de controles: oscurecer a ≈ `#8c7b6f` en `docs/marca/tokens/tokens.json` y `pages/tailwind.css`; (medio) `OpcionTarjeta` se distingue solo por color: agregar un indicador (check o radio dibujado) y subir el borde no seleccionado; (medio) `opacity-70` en la tarjeta de producto desactivado baja el contraste de "Desactivado" y "Editar" bajo 4,5:1; (medio) bajo `lg` el detalle del contacto queda bajo toda la lista: mostrarlo en un modal o hacer scroll y foco al elegir; (medio) la vista previa del CSV oculta la columna "Estado" a 375 px y `Table` promete pasar a tarjetas con `data-label` sin implementarlo; (bajo) `Button size="sm"` mide 40 px (usar 44 px), la X del modal compite con el título en pantallas angostas, indicar "(obligatorio)" u "(opcional)" en las etiquetas y conservar la ayuda junto al error, `aria-label` sobre un `div` sin rol en el detalle del contacto, regiones vivas (`role="status"`) para "Cargando…" y el recuento de búsqueda, `aria-pressed` → `aria-current` en la lista de contactos y mejor indicador de selección, el botón "Cotizarle" deshabilitado con solo `title` (ocultarlo hasta la fase 4), plural "Usado en 1 cotizaciones", en `dialog.tsx` (modal de React Aria): vincular la descripción con `aria-describedby`, centrar con `my-auto` en vez de `items-center` para que un contenido más alto que la pantalla no pierda el título (hoy los formularios ya limitan el alto con `max-h-[90dvh] overflow-y-auto`), permitir `dismissable={false}` en formularios con cambios sin guardar y encadenar el `onClick` de `DialogTrigger`, enlace "Saltar al contenido" en el encabezado y conservar el cursor al editar en medio de una máscara — verificación: nueva pasada `/hig-review` sin medios y revisión a 375, 768 y 1280 px.
- [ ] **Hallazgos de la revisión HIG de la fase 4 (se corrigen en la fase 8)**: (medio) `text-aviso` sobre `aviso-suave` da ≈4,49:1, bajo 4,5:1: oscurecer `--aviso` (≈ `#8a5200`) o usar tinta en el cuerpo del banner; (medio) foco al agregar y quitar líneas del editor (enfocar la línea nueva o la siguiente y ofrecer "Deshacer"); (medio) nombres accesibles repetidos en cada línea ("Precio", "Nombre", "Unidad" y los botones "Menos"/"Más": usar "Precio de {línea}", "Disminuir/Aumentar cantidad"); (medio) la fila de una línea se aprieta a 375 px (subtotal y quitar a otra fila); (medio) el error de "Anular" solo sale por toast dentro del modal: mostrarlo con `role="alert"` en el diálogo; (medio) "Completa las líneas para guardar" no indica cuál línea (marcar el campo y descartar líneas vacías a la vista); (bajo) región con scroll horizontal de la hoja sin foco de teclado (`tabIndex`, `role="region"`), tabla del listado sin `caption`, combobox de contacto sin "Sin resultados" ni botón de limpiar y con `menuTrigger="focus"` en móvil, botón "Enviar cotización" deshabilitado con `aria-describedby` (usar `aria-disabled` u ocultarlo hasta la fase 5), banner "Desactualizada" como `<output>` sin icono, tarjeta "Vence esta semana" en alerta con valor 0 y chips de estado de 3 filas en móvil — verificación: nueva pasada `/hig-review` sin medios y revisión a 375, 768 y 1280 px.
- [ ] Eliminar contactos que no tienen cotizaciones (hoy solo se archivan). Los contadores y "Cotizar"/"Cotizarle" ya funcionan con datos reales (fase 4).
- [ ] **Envío de la cotización (fase 5):** el botón "Enviar cotización" del editor está deshabilitado. Falta fijar `valida_hasta`, generar el token público, el PDF y el correo, y congelar los montos. Los estados `enviada`/`aceptada`/`rechazada` solo se probaron forzándolos por SQL.
- [ ] Formato del identificador editable (Ajustes, fase 6): hoy cada negocio usa el formato por defecto `N° ####-{Dia}{Mes}{Año}-????`; la validación y la generación ya existen en `shared/folio.ts`.
- [ ] Borradores vacíos: "Nueva cotización" crea el borrador al presionar y un borrador sin tocar queda en el listado (se puede anular); evaluar una limpieza o un "descartar" si se acumulan.
- [ ] La búsqueda de cotizaciones por cliente usa `LIKE` de SQLite, que no ignora tildes ("penalolen" no encuentra "Peñalolén"), a diferencia de la búsqueda de contactos; normalizar en servidor si molesta.
- [ ] Test E2E (Playwright) del flujo contacto → producto → cotización; hoy el editor se probó a mano en el navegador y con 92 tests de servicio y lógica.
- [ ] Test E2E (Playwright) del catálogo (crear contacto, importar CSV, crear producto) y paginación/búsqueda en servidor si un negocio pasa de ~2.000 contactos (hoy el tope de lista es 2.000).
- [ ] Máscara con el cursor al editar en medio de un RUT o teléfono: la máscara reescribe el valor y el cursor salta al final; solo molesta al corregir un dígito del medio.
- [ ] Test E2E (Playwright) del flujo crear negocio → entrar; hoy está cubierto con tests de servicio y pruebas manuales.
- [ ] Rate limit en `/auth/login` y `/api/negocios` (hoy solo hay sesión + comprobación de origen).
- [ ] Enviar un correo de prueba desde `cotizaciones@mail-dev.cotizaciondigital.cl` (dominios ya configurados en Email Service; falta el binding `send_email` y el primer envío, fase 5).
- [ ] Páginas pendientes de implementar según las capturas: `01`–`09` (ver `docs/PROMPT.md` §2). La ruta `/componentes` es un catálogo interno de la fase 1; decidir en la fase 7 si se retira de producción.

## Qué está completo
- **Fase 1** (2026-11-29): `typecheck`, `lint`, `format:check` y tests en verde; `build` ok; `/api/health` con cabeceras de seguridad; hidratación con CSP con nonce; sin desborde a 375 px.
- **Fase 2** (2026-12-14): login/callback/logout por PKCE, sesión en D1, ingreso, selección y creación de negocio con logo; probado con tests, `curl`, navegador y en dev (el SSO acepta el `redirect_uri` de dev).
- **Fase 3** (2026-12-14): contactos y productos con React Aria y máscaras chilenas; aislamiento, roles y duplicados cubiertos con tests y `curl`; probado en el navegador (máscaras, alta, importación CSV).
- **Fase 4** (2026-12-15): 92 tests (folio con 12 peticiones simultáneas, versiones, filtros, indicadores, estadísticas); editor probado con clics reales (autoguardado persistente, totales de la vista previa idénticos a los del servidor), versiones y aviso "Desactualizada"; desplegado en dev con la migración 0003.
- Los 4 PR (#1 a #4) están fusionados en `dev`. Traspaso completo en `docs/HANDOFF.md`.

## Trampas conocidas
Las del stack están en `CLAUDE.md` §8. Propias del proyecto: el ejemplo de RUT `76.123.456-7` del prompt **no tiene dígito verificador válido** (el válido sería `76.123.456-0`); úsalo solo como ejemplo de formato, y en los tests usa RUT válidos.

## Cómo se mantiene esta documentación
`PROJECT.md` describe el estado actual (se edita al cambiar de estado, sin historia); `PROGRESS.md` es la bitácora (una entrada por sesión con cambios, la exige el hook de `.claude/hooks/`); `CLAUDE.md` cambia rara vez. `docs/HANDOFF.md` es el traspaso entre agentes (se reescribe al cerrar una etapa).

## Siguientes pasos
1. **Fase 5:** enviar la cotización (token público, congelar montos), vista pública `/c/:token`, aceptar y rechazar, correo con PDF adjunto, recordatorios y cron (plan detallado en `docs/HANDOFF.md` §6).
2. Registrar `http://localhost:3000/auth/callback` en el SSO de dev y proteger `dev` y `prod` en GitHub.
3. Fase 6 (ajustes, firma, equipo, UF/USD, formato del identificador).
4. Desplegar producción cuando Fran lo decida.

## Comandos
| Qué | Comando |
| --- | --- |
| Servidor local | `pnpm dev` |
| Calidad | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` |
| Generar migración | `pnpm drizzle:generate` y luego `pnpm drizzle:migrate` |
| Build/Preview | `pnpm build` · `pnpm preview` |
