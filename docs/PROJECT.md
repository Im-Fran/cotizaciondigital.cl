# CotizacionDigital

## El producto
Web app gratuita (cotizaciondigital.cl) para que micro y pequeñas empresas chilenas armen cotizaciones con su marca, las envíen por correo y sigan cada una hasta que el cliente la acepte o rechace desde un enlace público. Sin planes ni cobros en v1. Dueño: FranciscoSolis E.I.R.L. El encargo completo y las decisiones de producto están en `docs/PROMPT.md`.

## Estado en una mirada
| Área | Estado | Nota |
| --- | --- | --- |
| Fase 1 · Base | ✅ | Vike + Hono en Workers, D1 + Drizzle, tokens/fuentes, layout/encabezado, componentes base |
| Fase 2 · Acceso y negocio | ✅ | SSO OIDC (PKCE directo), sesión en D1, ingreso, selección y creación de negocio con logo (generado o subido a R2). Falta probar el login real de punta a punta (ver gaps) |
| Fase 3 · Catálogo | ✅ | Contactos (alta/edición, búsqueda, detalle, archivar, importar CSV) y productos (alta/edición, categorías, desactivar, IVA en la vista), con React Aria y máscaras chilenas. Desplegado en dev |
| Fase 4 · Cotizaciones | ❌ | Folio, editor, listado, versiones |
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

## Mapa del repositorio
Ver `CLAUDE.md` §3. Lo no evidente: `docs/` trae el paquete de diseño (capturas, especificaciones por pantalla en JSON, prototipo fuente, marca) y es la referencia visual; se excluye de tsconfig, vitest y oxfmt. `public/brand/` y `public/fonts/` son copias de `docs/marca/`.

## Modelo de dominio
Propuesta completa en `docs/PROMPT.md` §5. **Implementado hoy:** `contacto` y `producto` (migración `0002`; RUT único por contacto dentro de un negocio y SKU único por negocio, ambos opcionales), `usuario` (con `ultimo_negocio_id`), `negocio` (con `formato_folio`, `siguiente_folio`, `recordatorios_dias`), `miembro`, `sesion` y `login_estado` (`database/drizzle/schema/`, migraciones `0000` a `0002`). Faltan `contacto`, `producto`, `cotizacion` (con `version`, `codigo`, `reemplazada_por_id`), `cotizacion_linea` y `evento_cotizacion`. Invariantes: aislamiento por negocio; folio correlativo y nunca reutilizado; `(negocio_id, folio, version)` único; `codigo` único por negocio; siempre al menos un administrador.

## Entornos y despliegue
| Entorno | URL | Recursos | Cómo se despliega |
| --- | --- | --- | --- |
| Local | `localhost:3000` | D1 emulada en `.wrangler/state` | `pnpm dev` |
| Desarrollo | `dev.cotizaciondigital.cl` ✅ | Worker `cotizaciondigital-dev`, D1 `cotizaciondigital-dev` (migraciones 0000–0002), R2 `cotizaciondigital-logos-dev` | PR a rama `dev` → `pnpm run deploy:dev` |
| Producción | `cotizaciondigital.cl` | Worker `cotizaciondigital`, D1 `cotizaciondigital` | PR `dev` → `prod` → `pnpm run deploy:prod` |

Cuenta de Cloudflare: **Fran Account** (`account_id` en `wrangler.jsonc`; el login de wrangler también ve la cuenta de UTEM, así que sin `account_id` falla en modo no interactivo). Los Custom Domains los crea el propio deploy con `routes` (`custom_domain: true`) en cada `env.*`, sin pasos en el dashboard. Orden de un despliegue: `pnpm drizzle:migrate:<env>` (usa `--remote`, **antes** del deploy) → `pnpm run deploy:<env>` → `curl <dominio>/api/health`. Dev está desplegado con la fase 2; prod falta (su D1 y su bucket `cotizaciondigital-logos` ya existen, sin migrar).

## Gaps abiertos
- [ ] Recursos de **producción** sin desplegar: la D1 `cotizaciondigital` existe y está en `wrangler.jsonc`, pero falta `pnpm drizzle:migrate:prod` y `pnpm run deploy:prod` (crea el Custom Domain `cotizaciondigital.cl`) — verificación: `curl https://cotizaciondigital.cl/api/health` devuelve `environment: "prod"`.
- [ ] Comprobar que el CI **falla** de verdad: el job `check` ya pasó en verde en el PR #1; falta romper un test a propósito en una rama de prueba y ver el job en rojo.
- [ ] Proteger `dev` y `prod` en GitHub (PR obligatorio, job `check` requerido). Ambas ya existen en el remoto (sembradas en el commit `c18b4ac`) y `dev` es la rama por defecto.
- [ ] Deploy automático por rama (CI/CD) — falta un token de Cloudflare como secreto del repo.
- [ ] **Login real de punta a punta en dev** (lo prueba Fran en `https://dev.cotizaciondigital.cl/ingresar`): el flujo llega hasta el SSO y este acepta el `redirect_uri` de dev, pero el callback (intercambio de código, ID token, `userinfo`) no se ha ejecutado contra el SSO real. Si falla, el log trae `sso_callback_error` con la causa. En producción, lo mismo tras desplegar.
- [ ] Registrar `http://localhost:3000/auth/callback` (y `/ingresar` como post-logout) en el cliente **dev** del SSO: hoy responde "redirect_uri is not registered for this client", así que el login local no funciona (las pantallas sí, con una sesión de prueba).
- [ ] **Hallazgos de la revisión HIG de la fase 2 (se corrigen en la fase 8)** (sin altos; revisión estática, sin render): (medio) la pestaña activa solo se distingue por color, falta una señal no cromática (barra superior de 2–3 px o ícono más grueso) en `Header.tsx`; (medio) el foco del menú de usuario es casi invisible por `outline-none` + `bg-naranjo-50` en `MenuUsuario.tsx`; (medio) la escala tipográfica está en px y no respeta el tamaño de fuente del usuario: pasar a rem y `min-h-11` en controles; (medio) en móvil el botón de ingreso puede quedar bajo el pliegue en `/ingresar`: compactar el panel de marca; (bajo) enfocar el primer campo con error y vincular el error del logo con `aria-describedby`; (bajo) `mt-auto … mt-6` duplicado en la tarjeta de `/negocios`, el pie no se ancla al fondo; (bajo) `/ingresar` tiene el h1 fuera de `<main>`; (bajo) el menú de usuario no muestra el nombre bajo 1280 px — verificación: nueva pasada `/hig-review` sin medios y revisión visual a 375, 768 y 1280 px.
- [ ] **Hallazgos de la revisión HIG de la fase 3 (se corrigen en la fase 8)**: (medio) el borde de campos y la pista del interruptor apagado (`borde-campo` `#a8988c`) tienen 2,8:1, bajo el 3:1 de controles: oscurecer a ≈ `#8c7b6f` en `docs/marca/tokens/tokens.json` y `pages/tailwind.css`; (medio) `OpcionTarjeta` se distingue solo por color: agregar un indicador (check o radio dibujado) y subir el borde no seleccionado; (medio) `opacity-70` en la tarjeta de producto desactivado baja el contraste de "Desactivado" y "Editar" bajo 4,5:1; (medio) bajo `lg` el detalle del contacto queda bajo toda la lista: mostrarlo en un modal o hacer scroll y foco al elegir; (medio) la vista previa del CSV oculta la columna "Estado" a 375 px y `Table` promete pasar a tarjetas con `data-label` sin implementarlo; (bajo) `Button size="sm"` mide 40 px (usar 44 px), la X del modal compite con el título en pantallas angostas, indicar "(obligatorio)" u "(opcional)" en las etiquetas y conservar la ayuda junto al error, `aria-label` sobre un `div` sin rol en el detalle del contacto, regiones vivas (`role="status"`) para "Cargando…" y el recuento de búsqueda, `aria-pressed` → `aria-current` en la lista de contactos y mejor indicador de selección, el botón "Cotizarle" deshabilitado con solo `title` (ocultarlo hasta la fase 4), plural "Usado en 1 cotizaciones", en `dialog.tsx` (modal de React Aria): vincular la descripción con `aria-describedby`, centrar con `my-auto` en vez de `items-center` para que un contenido más alto que la pantalla no pierda el título (hoy los formularios ya limitan el alto con `max-h-[90dvh] overflow-y-auto`), permitir `dismissable={false}` en formularios con cambios sin guardar y encadenar el `onClick` de `DialogTrigger`, enlace "Saltar al contenido" en el encabezado y conservar el cursor al editar en medio de una máscara — verificación: nueva pasada `/hig-review` sin medios y revisión a 375, 768 y 1280 px.
- [ ] **Fase 4 completa lo que hoy es provisional en el catálogo**: "Cotizarle" y "Cotizar" están deshabilitados; "Usado en N cotizaciones" y "Cotizado / Aceptadas" del contacto muestran 0 (`usos: 0` fijo en `server/catalogo/productos.ts`); eliminar contactos sin cotizaciones — verificación: los números salen de `cotizacion` y `cotizacion_linea`, y un contacto con cotizaciones enviadas no se puede eliminar.
- [ ] Test E2E (Playwright) del catálogo (crear contacto, importar CSV, crear producto) y paginación/búsqueda en servidor si un negocio pasa de ~2.000 contactos (hoy el tope de lista es 2.000).
- [ ] Máscara con el cursor al editar en medio de un RUT o teléfono: la máscara reescribe el valor y el cursor salta al final; solo molesta al corregir un dígito del medio.
- [ ] Test E2E (Playwright) del flujo crear negocio → entrar; hoy está cubierto con tests de servicio y pruebas manuales.
- [ ] Rate limit en `/auth/login` y `/api/negocios` (hoy solo hay sesión + comprobación de origen).
- [ ] Enviar un correo de prueba desde `cotizaciones@mail-dev.cotizaciondigital.cl` (dominios ya configurados en Email Service; falta el binding `send_email` y el primer envío, fase 5).
- [ ] Test de aislamiento entre negocios y de concurrencia de folio (fases 2 y 4).
- [ ] Páginas pendientes de implementar según las capturas: `01`–`09` (ver `docs/PROMPT.md` §2). La ruta `/componentes` es un catálogo interno de la fase 1; decidir en la fase 7 si se retira de producción.

## Qué está completo
Fase 1 (verificado 2026-11-29): `pnpm typecheck`, `pnpm lint`, `pnpm format:check` y `pnpm test` (5 tests: CLP, RUT con K, totales con descuento/IVA, logo determinista y 20.000 semillas) en verde; `pnpm build` ok; `/api/health` responde con cabeceras de seguridad; en el build de producción la página hidrata con la CSP con nonce (toast y modal funcionan, sin errores de consola); a 375 px no hay desborde horizontal y la barra inferior reemplaza a las pestañas.

## Trampas conocidas
Las del stack están en `CLAUDE.md` §8. Propias del proyecto: el ejemplo de RUT `76.123.456-7` del prompt **no tiene dígito verificador válido** (el válido sería `76.123.456-0`); úsalo solo como ejemplo de formato, y en los tests usa RUT válidos.

## Cómo se mantiene esta documentación
`PROJECT.md` describe el estado actual (se edita al cambiar de estado, sin historia); `PROGRESS.md` es la bitácora (una entrada por sesión con cambios, la exige el hook de `.claude/hooks/`); `CLAUDE.md` cambia rara vez.

## Siguientes pasos
1. Probar el login real en dev y registrar el redirect URI local.
2. Mergear los PR de las fases 1 y 2 a `dev` y proteger las ramas.
3. Fase 3: contactos y productos.
4. Desplegar producción (D1, R2 y migraciones ya creados).

## Comandos
| Qué | Comando |
| --- | --- |
| Servidor local | `pnpm dev` |
| Calidad | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` |
| Generar migración | `pnpm drizzle:generate` y luego `pnpm drizzle:migrate` |
| Build/Preview | `pnpm build` · `pnpm preview` |
