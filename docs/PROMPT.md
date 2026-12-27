# CotizacionDigital: prompt de implementación para Claude Code

> **Cómo usar este archivo:** este es el encargo completo. Léelo entero antes de escribir código. Junto a él vienen las capturas, las especificaciones de diseño, los assets de marca y código de referencia (ver §2). Si algo de este documento contradice las capturas, **mandan las capturas y sus especificaciones** (`design/especificaciones/*.json`). Si algo no está definido, pregunta antes de inventar.

---

## 1. Qué vamos a construir

**CotizacionDigital** (`cotizaciondigital.cl`) es una web app gratuita para que micro y pequeñas empresas chilenas (MiPymes) armen cotizaciones con su marca, se las envíen a sus contactos por correo y sigan cada una hasta que el cliente la acepte o la rechace desde un enlace.

- **Dueño del producto:** FranciscoSolis E.I.R.L. (Fran).
- **Entornos:** dos ambientes, con ramas y despliegues separados:

  | Ambiente   | Rama   | Dominio                    | SSO (issuer)                             |
  | ---------- | ------ | -------------------------- | ---------------------------------------- |
  | Producción | `prod` | `cotizaciondigital.cl`     | `https://api.franciscosolis.cl/auth`     |
  | Desarrollo | `dev`  | `dev.cotizaciondigital.cl` | `https://api-dev.franciscosolis.cl/auth` |
  - Todo cambio llega por PR a `dev`, se prueba en `dev.cotizaciondigital.cl` y recién después se promueve (PR `dev` → `prod`) a producción. Nunca se hace commit directo a `dev` ni a `prod`.
  - Cada ambiente tiene **sus propios recursos** de Cloudflare (D1, R2, KV, Email, secretos) mediante environments de Wrangler; no se comparten datos entre ambos. Los seeds con datos ficticios (§9) solo corren en `dev`/local.
  - El correo de dev sale desde el dominio `mail-dev.cotizaciondigital.cl` (ver §3), lleva el prefijo `[DEV]` en el asunto y no debe enviar a contactos reales fuera de una lista de destinos permitidos.
  - El CI despliega `dev` automáticamente al fusionar a esa rama; producción se despliega al fusionar a `prod`.

- **Público:** dueños de negocios pequeños, poco técnicos, que hoy cotizan en Word o Excel. Todo en español de Chile, trato de **tú**, verbos concretos (“Crear negocio”, “Enviar cotización”), sin jerga técnica.
- **Modelo:** gratis, sin planes ni límites de cotizaciones. No hay cobros en v1.
- **Fuera de alcance en v1:** facturación electrónica o emisión de DTE ante el SII, cobros y pagos en línea, app móvil nativa, firma electrónica avanzada.

### Flujo principal

1. La persona entra con el **SSO de FranciscoSolis** (único método de acceso).
2. Llega a **Selección de negocio**. Si no tiene negocios, ve el estado vacío y crea el primero.
3. **Crear negocio:** nombre, RUT y logo. Si no sube logo, se genera uno abstracto usando el RUT como semilla, con los colores de CotizacionDigital.
4. Dentro de un negocio hay cuatro pestañas: **Cotizaciones** (el centro de la app), **Contactos**, **Productos** y **Ajustes**.
5. Arma una cotización, la envía y el contacto recibe un correo con un enlace.
6. El contacto abre la **Vista del cliente** (sin cuenta) y **acepta** o **rechaza**. El negocio ve el cambio de estado.

---

## 2. Contenido de este paquete

```
cotizaciondigital-handoff/
├── PROMPT.md                         ← este documento
├── LEEME.md                          ← índice corto del paquete
├── design/
│   ├── pantallas/                    ← capturas limpias @2x (2560 px = 1280 px CSS)
│   ├── especificaciones/             ← mismas capturas con medidas, colores y tipografía anotadas
│   │   ├── *--specs.png              ← overlay numerado + panel de especificaciones
│   │   └── *--specs.json             ← los mismos datos en JSON (tamaño, x/y, padding, radio, colores, fuente)
│   └── prototipo-fuente/*.dc.html    ← fuente del prototipo (HTML + lógica de ejemplo). Úsalo para leer textos exactos,
│                                       datos de ejemplo y comportamiento. NO es código para copiar: es otro runtime.
├── marca/
│   ├── MANUAL-DE-MARCA.md            ← reglas de logo, color, tipografía, escritura e iconografía
│   ├── logo/svg + logo/png           ← isotipo, logo horizontal (normal y blanco), wordmark, ícono de app
│   ├── favicon/                      ← favicon.svg, favicon.ico, icono-16/32/192/512.png, apple-touch-icon.png
│   ├── fuentes/                      ← Manrope 400–800 woff2 (latin) + manrope.css + licencia OFL
│   ├── tokens/tokens.json            ← fuente de verdad de los tokens
│   ├── tokens/tokens.css             ← los mismos tokens como variables CSS + clases de texto .t-*
│   └── referencia/componentes-base.css ← clases cd-* del kit (botón, insignia, campo, tarjeta)
└── codigo-referencia/
    ├── logo-semilla.ts               ← algoritmo del logo generado (probado; incluye una corrección, ver §8.3)
    └── formato.ts                    ← formato CLP, cálculo de totales con IVA, validar y formatear RUT
```

### Índice de capturas

| Archivo                             | Pantalla                                                                                  | Ruta sugerida                                                     |
| ----------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `01-ingreso`                        | Ingreso con SSO                                                                           | `/ingresar`                                                       |
| `02-negocios`, `02b-negocios-vacio` | Selección de negocio (con y sin negocios)                                                 | `/negocios`                                                       |
| `03-crear-negocio`                  | Crear negocio                                                                             | `/negocios/nuevo`                                                 |
| `04-cotizaciones`                   | Listado de cotizaciones                                                                   | `/n/:negocio/cotizaciones`                                        |
| `05-nueva-cotizacion`               | Editor de cotización con vista previa                                                     | `/n/:negocio/cotizaciones/nueva` y `/n/:negocio/cotizaciones/:id` |
| `06-contactos`                      | Contactos con panel de detalle                                                            | `/n/:negocio/contactos`                                           |
| `07-productos`                      | Catálogo de productos                                                                     | `/n/:negocio/productos`                                           |
| `08a…08d-ajustes-*`                 | Ajustes: Negocio, Cotizaciones, Firma, Equipo                                             | `/n/:negocio/ajustes/:seccion`                                    |
| `09a…09f-cliente-*`                 | Vista pública del cliente: pendiente, aceptando, rechazando, aceptada, rechazada, vencida | `/c/:token`                                                       |
| `10-componente-encabezado`          | Encabezado compartido con pestañas                                                        | —                                                                 |

`:negocio` es el slug del negocio (minúsculas, números y guiones; único). `:token` es un token opaco, no adivinable (ver §7).

---

## 3. Stack y convenciones

Usa el mismo stack que el otro SaaS de Fran (YoAgendo) para que ambos se mantengan igual:

- **Frontend:** [Vike](https://vike.dev) con SSR sobre Vite (Rolldown) + **React** + TypeScript estricto.
- **Estilos:** Tailwind CSS v4 con los tokens de `marca/tokens/tokens.css` mapeados al tema (`@theme`). Componentes base con **shadcn/ui**, re-estilizados con los tokens (radios, colores, Manrope). Animaciones puntuales con GSAP solo si aportan; por defecto, transiciones CSS de 150 ms.
- **Inputs con React Aria:** todos los controles de formulario (campo de texto, número, select, combobox, switch, radios, checkbox) usan **React Aria Components** (`react-aria-components`) estilizados con los tokens: da accesibilidad, teclado y lectores de pantalla resueltos. El modal también es de React Aria (con un modal de Radix, los menús de `Select` y `ComboBox` no registran el clic); Radix queda solo para el menú desplegable de usuario hasta que se migre. Los campos con formato chileno (RUT, teléfono, monto, SKU) son wrappers sobre el mismo campo, con las máscaras de §8.5.
- **Datos en el cliente:** TanStack Query para el dashboard.
- **Backend:** Cloudflare Workers + **Hono** (API bajo `/api`) + **D1** con **Drizzle ORM** y migraciones versionadas. **R2** para logos, firmas y PDFs. **KV** para sesiones o caché si hace falta.
- **Correo:** Cloudflare Email Service. Dominio de envío por ambiente: producción `mail.cotizaciondigital.cl` y desarrollo `mail-dev.cotizaciondigital.cl` (decidido). Remitentes por área con el formato `<area>@<dominio de envío>`, p. ej. `cotizaciones@mail.cotizaciondigital.cl` en prod y `cotizaciones@mail-dev.cotizaciondigital.cl` en dev; el dominio sale de la configuración del ambiente. Áreas iniciales: `cotizaciones@` (cotización al cliente, recordatorios) y `notificaciones@` (avisos al negocio, invitaciones al equipo). El área es un parámetro del servicio de correo, no un valor fijo en las plantillas.
- **PDF:** recomendación: generar el PDF con **Cloudflare Browser Rendering** a partir de la misma vista del documento y guardarlo en R2. Propón la alternativa si ves una mejor, pero el PDF debe verse igual que la hoja de la vista del cliente.
- **Calidad:** oxlint + oxfmt. Observabilidad solo con Workers Analytics Engine (sin Sentry).
- **Estructura del repo (sin monorepo):** `pages/` (Vike), `server/` (Hono, Drizzle, servicios), `shared/` (tipos, validaciones con Zod, formato, logo semilla), `public/` (favicon, fuentes).
- **Fuentes:** self-hosted desde `marca/fuentes/` (no Google Fonts en producción). El prototipo usa Google Fonts solo por comodidad.
- **Dependencias:** usa siempre la última versión estable de cada paquete al momento de instalar y revisa la documentación actual de Vike, Hono y Drizzle sobre Workers; no te fíes de APIs que recuerdes.

> Si tienes la skill `nuevo-proyecto`, úsala al arrancar el repo para dejar `CLAUDE.md`, `docs/PROJECT.md` y `docs/PROGRESS.md` con estas decisiones.

---

## 4. Autenticación (SSO de FranciscoSolis)

- Proveedor **OIDC con PKCE** propio de Fran:
  - Issuer producción: `https://api.franciscosolis.cl/auth`
  - Issuer desarrollo: `https://api-dev.franciscosolis.cl/auth`
- Descubre los endpoints con `/.well-known/openid-configuration` del issuer. El `client_id` es **`cotizaciondigital`** en ambos ambientes (cambia el issuer, no el id). Es un cliente público con PKCE, así que no hay `client_secret`. Redirect URIs a registrar en el SSO de Fran:

  | Ambiente                          | Redirect URI (callback)                          | Post-logout redirect URI                    |
  | --------------------------------- | ------------------------------------------------ | ------------------------------------------- |
  | Producción                        | `https://cotizaciondigital.cl/auth/callback`     | `https://cotizaciondigital.cl/ingresar`     |
  | Desarrollo                        | `https://dev.cotizaciondigital.cl/auth/callback` | `https://dev.cotizaciondigital.cl/ingresar` |
  | Local (solo contra el issuer dev) | `http://localhost:3000/auth/callback`            | `http://localhost:3000/ingresar`            |

  El puerto local debe coincidir con el que use Vike en `npm run dev`; si cambia, hay que registrar el nuevo.

- La cuenta y la foto de perfil vienen del SSO. Al primer ingreso se crea el `usuario` local (sub del IdP, nombre, correo, avatar).
- Sesión en cookie `HttpOnly`, `Secure`, `SameSite=Lax`. Puedes usar Better Auth con su plugin genérico de OAuth/OIDC (como en YoAgendo) o implementar PKCE directo; elige lo más simple y justifícalo en `docs/PROJECT.md`.
- Pantalla de ingreso (`01-ingreso`): un solo botón “Continuar con FranciscoSolis”. El mismo botón sirve para crear la cuenta.
- Cerrar sesión desde el avatar del encabezado.

---

## 5. Modelo de datos (propuesta, ajústala si ves algo mejor)

Todos los montos en **pesos enteros (CLP)**. Las cotizaciones en UF o USD guardan además la moneda y el valor de conversión usado ese día. Fechas en UTC; se muestran en `America/Santiago`.

- **usuario**: id, sub_sso (único), nombre, correo, avatar_url, creado_en.
- **negocio**: id, slug (único), nombre, rut (único, normalizado sin puntos), razon_social, giro, direccion, telefono, correo_respuesta, logo_tipo (`generado` | `propio`), logo_variante (int), logo_r2_key, siguiente_folio (int), formato_folio (texto; por defecto `N° ####-{Dia}{Mes}{Año}-????`, ver §5.1), validez_dias_def (7/15/30), moneda_def (CLP/UF/USD), impuesto_modo (`iva_sobre_neto` | `iva_incluido` | `exento`), condiciones_def (texto), recordatorios_dias (lista de enteros, subconjunto de 7/5/3/1; vacía = apagado; por defecto `[7,5,3,1]`), firma_r2_key, firma_nombre, firma_cargo, creado_en.
- **miembro**: negocio_id, usuario_id, roles (conjunto de `administrador`, `emisor`, `solo_lectura`), estado (`activo` | `invitado`), invitado_correo.
- **contacto**: id, negocio_id, nombre (empresa o persona), rut (opcional), nombre_atencion, correo, telefono, direccion, correos_copia (lista), notas, creado_en.
- **producto**: id, negocio_id, sku (código opcional, ej. `PAN-001`, único por negocio), nombre, unidad (texto libre: “Por unidad”, “Hogaza 800 g”…), categoria, precio_neto, activo.
- **cotizacion**: id, negocio_id, folio (int, **correlativo por negocio, nunca se reutiliza**), version (int, desde 1; único `(negocio_id, folio, version)`), codigo (texto, el identificador visible generado con `formato_folio`; único por negocio; se guarda tal cual, no se recalcula), reemplazada_por_id (nullable, apunta a la versión nueva), contacto_id, estado, emitida_en, valida_hasta, moneda, valor_conversion, descuento_pct, impuesto_modo, neto, descuento, iva, total (snapshot al enviar), condiciones, notas, token_publico, enviada_en, respondida_en, respuesta_nombre, respuesta_oc, rechazo_motivo, rechazo_comentario, creada_por.
- **cotizacion_linea**: id, cotizacion_id, producto_id (nullable), nombre, unidad, cantidad, precio_neto, orden. **Copia** nombre y precio del producto: si el producto cambia después, la cotización enviada no cambia.
- **evento_cotizacion**: id, cotizacion_id, tipo (`creada`, `enviada`, `abierta`, `aceptada`, `rechazada`, `vencida`, `anulada`, `reenviada`, `recordatorio`), datos (JSON), en.

### 5.1 Identificador visible de la cotización (`codigo`) y folio

- El **folio** es el número correlativo por negocio y se mantiene entre versiones. El **`codigo`** es el identificador que ve el cliente y se genera a partir de `negocio.formato_folio`; cada versión tiene su propio `codigo` (cambia la fecha y los caracteres aleatorios, no el folio).
- **Formato editable** (Ajustes → Cotizaciones). Por defecto: `N° ####-{Dia}{Mes}{Año}-????`, p. ej. `N° 0048-29112026-K7QD`. Elementos:
  - `#`: dígitos del folio. Cada `#` es una posición con relleno de ceros (`####` → `0048`); si el folio no cabe, se escribe completo. Todos los `#` seguidos forman un solo número.
  - `?`: un carácter aleatorio por cada `?` (mayúsculas y dígitos, sin caracteres ambiguos como `0/O` y `1/I`).
  - Variables de fecha y hora en `{...}`: `{Dia}` (2 dígitos), `{Mes}` (2), `{Año}` (4), `{Hora}` (00–23), `{Minuto}` (2), `{Segundo}` (2). Se calculan en `America/Santiago` al momento de crear la versión.
  - Cualquier otro texto es literal (`N°`, guiones, un prefijo propio).
- Validaciones: debe tener al menos un `#`; solo se aceptan variables de la lista; largo máximo razonable (40 caracteres) y sin caracteres que rompan URLs, correos o nombre del PDF. Cambiar el formato solo afecta cotizaciones nuevas.
- El `codigo` debe ser único por negocio; si por azar ya existe (poco probable con `?`), se regenera.
- **Dónde se usa:** encabezado y hoja del cliente, asunto del correo, nombre del PDF, listado y búsqueda. Las rutas internas usan el `id` o el `codigo`, nunca el folio solo (que se repite entre versiones).
- **Siguiente folio** (Ajustes) es el valor desde el que incrementa `#`; solo puede subir.
- **Supuestos que tomé (confírmalos):** `{Dia}`, `{Mes}`, `{Hora}`, `{Minuto}` y `{Segundo}` con 2 dígitos y `{Año}` con 4; el aleatorio usa letras mayúsculas y dígitos; la fecha es la de creación de cada versión, no la de envío.

### Estados de una cotización

`borrador` → `enviada` → `aceptada` | `rechazada` | `vencida`; además `anulada` (la anula el negocio).

- Solo un **borrador** se edita libremente.
- **Editar una cotización ya enviada (decidido):** se crea una **nueva cotización** (copia como borrador, con el mismo `folio` y `version` + 1, y un `codigo` nuevo; ver §5.1) y la anterior queda con `reemplazada_por_id` apuntando a la nueva. La anterior pasa a mostrarse como **desactualizada** (es una marca derivada de `reemplazada_por_id`, no un estado más; conserva su estado original, p. ej. `enviada`):
  - su vista del cliente muestra un aviso “Desactualizada” con un enlace a la versión nueva;
  - el servidor **rechaza** aceptar, rechazar, cambiar la respuesta y reenviar sobre una versión desactualizada (no solo se ocultan los botones);
  - en el listado se muestra la versión vigente; las anteriores se ven en el detalle del folio.
  - Cuando se envía la versión nueva, el contacto recibe un correo nuevo (evento `reenviada`, `recordatorio`).
  - Una cotización `aceptada` **no se edita**, pero sí se puede **anular**.
- `vencida` se calcula cuando `valida_hasta` pasa sin respuesta (cron trigger diario o cálculo al leer).
- El número de folio (`#`) se asigna al crear el borrador, con una transacción o un Durable Object por negocio para que dos personas no tomen el mismo número.

---

## 6. Pantallas: comportamiento detallado

Las capturas definen el aspecto; aquí va lo que hace cada pantalla. Los textos exactos están en `design/prototipo-fuente/`.

### 6.1 Ingreso (`01-ingreso`)

- Dos columnas: panel naranja (`naranjo-500`) con el logo blanco, el titular “Cotiza en minutos. Cierra con una firma.”, una bajada y una tarjeta de ejemplo de cotización aceptada. A la derecha, superficie `#fffaf6` con “Ingresa a tu cuenta”, el CTA, un separador “¿Primera vez?”, tres beneficios con check y el pie.
- En móvil el panel naranja se reduce a una franja superior con el logo y el titular; la tarjeta de ejemplo se oculta.

### 6.2 Encabezado compartido (`10-componente-encabezado`)

- Alto mínimo 72 px, fondo blanco, borde inferior `borde`. Contiene: logo (lleva a Cotizaciones), selector de negocio (logo semilla 28 px + nombre + chevron; lleva a `/negocios`), pestañas en píldora (activa: fondo `naranjo-50`, texto `naranjo-800`) y, a la derecha, el nombre del usuario y su avatar (iniciales sobre `tinta` si no hay foto) con menú (Mi cuenta en franciscosolis.cl, Cerrar sesión).
- En móvil las pestañas pasan a una barra inferior fija con íconos y etiqueta.

### 6.3 Selección de negocio (`02-negocios`, `02b-negocios-vacio`)

- Saludo con el nombre del usuario. Tarjetas por negocio (logo, nombre, RUT, “Entrar →”) y una tarjeta punteada “Crear otro negocio”.
- Estado vacío: ilustración simple, “Aún no tienes negocios” y el botón “Crear mi negocio”.
- Si el usuario tiene un solo negocio, igual se muestra esta pantalla al ingresar (decisión del prototipo); recuerda el último negocio usado para preseleccionarlo.

### 6.4 Crear negocio (`03-crear-negocio`)

- Campos: **Nombre del negocio** (obligatorio) y **RUT** (obligatorio, con dígito verificador válido, se formatea al salir del campo: `76.123.456-7`). Usa `codigo-referencia/formato.ts`.
- **Logo:** dos opciones en tarjetas seleccionables: “Generar uno” (por defecto) y “Subir el mío” (PNG, SVG o JPG, máx. 2 MB, ideal cuadrado; con zona de arrastre). Sanitiza los SVG subidos antes de guardarlos.
- Vista previa en vivo a la derecha: “Así se verá en tus cotizaciones”, con logo, nombre y RUT, más el botón “Generar otra variante”.
- El logo generado usa `logo-semilla.ts`; guarda `logo_variante` y genera el SVG al vuelo o lo cachea en R2.
- RUT duplicado: error en el campo “Ya existe un negocio con este RUT. Pídele a su administrador que te invite.”
- Al crear: el usuario queda como `administrador` + `emisor`, y se redirige a Cotizaciones del negocio.

### 6.5 Cotizaciones (`04-cotizaciones`)

- Título y bajada, botón primario “Nueva cotización”.
- Cuatro indicadores: **Esperando respuesta** (cantidad y monto), **Aceptado este mes** (monto y cantidad), **Tasa de aceptación** (% en los últimos 90 días: aceptadas / (aceptadas + rechazadas + vencidas)) y **Vence esta semana** (cantidad y la más próxima).
- Filtros en píldora por estado (Todas, Borrador, Enviada, Aceptada, Rechazada, Vencida, Anulada; el prototipo no tenía Rechazada porque la vista del cliente se agregó después) + búsqueda por cliente o folio. Ambos se reflejan en la URL (`?estado=&q=`).
- Tabla: folio, cliente, emitida, válida hasta, total (alineado a la derecha, `tabular-nums`), estado (insignia) y acción “Abrir”. Paginación de 25. Estado vacío con texto de ayuda.
- Insignias de estado: usa las clases `cd-insignia--*` de `componentes-base.css` (borrador, enviada, aceptada, vencida, anulada) y agrega una para `rechazada` con `peligro`/`peligro-suave`.

### 6.6 Editor de cotización (`05-nueva-cotizacion`)

- Cabecera: “← Cotizaciones”, “Cotización N° 0048” + insignia de estado, botones “Guardar borrador” (secundario) y “Enviar cotización” (primario).
- **Cliente y condiciones:** selector de contacto (con búsqueda y opción “+ Nuevo contacto” en un modal), validez (7/15/30 días, por defecto la del negocio), descuento (opciones 0/5/10/15 % **y** una opción “Otro %” con valor libre, entre 0 y 100, validado también en el servidor).
- **Productos y servicios:** tabla con nombre y unidad, cantidad con stepper − / + (mínimo 1, también editable a mano), precio neto, subtotal y quitar. Debajo, “Agregar del catálogo” con chips de productos que no están en la tabla, y la opción de agregar una línea libre que no está en el catálogo.
- **Notas para el cliente:** textarea, con las condiciones por defecto del negocio precargadas.
- **Vista previa** a la derecha (en móvil, en una pestaña “Vista previa”): la hoja de la cotización tal como la verá el cliente, actualizada en vivo.
- **Cálculo** (en `shared/`, usado igual en cliente y servidor): neto = Σ precio × cantidad; descuento sobre el neto; IVA 19 % sobre (neto − descuento); total = base + IVA. Ver `formato.ts`. Con `iva_incluido` o `exento` se adapta; el servidor recalcula siempre y no confía en los totales del cliente.
- Autoguardado del borrador (debounce de 1 s) con indicador “Guardado”.
- **Enviar:** valida (contacto con correo, al menos una línea), congela los montos, genera `token_publico`, el PDF y envía el correo (§7). Muestra confirmación con “Copiar enlace” para mandarlo también por WhatsApp.

### 6.7 Contactos (`06-contactos`)

- Lista con búsqueda (nombre, RUT, correo). Al seleccionar uno se abre el panel de detalle: RUT, contacto (persona de atención), correo, teléfono, dirección, correos con copia, y estadísticas (cotizado total y cuántas aceptadas). Botones “Cotizarle” (abre el editor con ese contacto) y “Editar”.
- “Agregar contacto” en modal o panel. “Importar CSV” con mapeo de columnas y vista previa antes de importar.
- No permitir borrar un contacto con cotizaciones enviadas; ofrecer archivarlo.

### 6.8 Productos (`07-productos`)

- Filtros por categoría (las categorías salen de los productos del negocio; “Todos” por defecto), interruptor “Mostrar precios con IVA” (solo cambia la visualización) y tarjetas con código (SKU), nombre, unidad, precio, “Usado en N cotizaciones” y “Cotizar”.
- “Agregar producto”: código opcional, nombre, unidad, categoría (con autocompletado de las existentes), precio neto. Editar y desactivar (no borrar si está en cotizaciones).

### 6.9 Ajustes (`08a`–`08d`)

Navegación lateral con cuatro secciones; barra inferior fija con “Descartar” y “Guardar cambios”, visible solo si hay cambios.

- **Negocio:** logo (generado con “Otra variante”, o “Subir logo”), nombre, RUT, razón social, giro, dirección, teléfono, correo de respuesta (el reply-to de los correos).
- **Cotizaciones:** siguiente folio (solo puede subir, nunca bajar), formato del identificador (§5.1, con vista previa en vivo del resultado), validez por defecto, moneda (CLP / UF / USD; UF y USD se convierten con el valor del día desde `https://api.franciscosolis.cl/landing/indicators`; el contrato está en `https://api.franciscosolis.cl/landing/openapi.json`, léelo antes de implementar y cachea la respuesta en KV por día), impuesto (IVA 19 % sobre el neto / precios con IVA incluido / exento de IVA), condiciones por defecto y recordatorios automáticos al cliente (casillas 7, 5, 3 y 1 día antes de que venza; todas marcadas por defecto).
- **Firma:** firma dibujada en un canvas (“Dibujar de nuevo”) o imagen subida, más nombre y cargo bajo la firma. Se guarda como SVG o PNG en R2 y va al pie de cada cotización sobre la barra naranja.
- **Equipo:** lista de miembros con roles (pueden ser varios: Administrador, Emisor, Solo lectura), “Invitar persona” por correo. La invitación se acepta entrando con el SSO con ese correo.
  - **Administrador:** todo, incluidos Ajustes y Equipo.
  - **Emisor:** crea, edita y envía cotizaciones; gestiona contactos y productos.
  - **Solo lectura:** ve todo, no modifica.
  - Siempre debe quedar al menos un administrador.

### 6.10 Vista del cliente (`09a`–`09f`), pública

- URL `/c/:token`, sin login ni encabezado de la app. Arriba, el logo y el nombre del negocio con “Te envió una cotización” y “Descargar PDF”.
- **Aviso de estado:**
  - pendiente: naranjo-50, “válida hasta … Te quedan N días para responder”;
  - aceptada: éxito;
  - rechazada: peligro;
  - vencida: aviso.
- **Documento:** datos del emisor (razón social, RUT, giro, dirección, teléfono, correo), folio y fecha, bloque “Para / Válida hasta / Moneda”, tabla de líneas, neto, IVA, total, condiciones y firma.
- **Panel lateral:** total a pagar (IVA incluido) y acciones:
  - **Aceptar cotización:** formulario con “Tu nombre” (precargado con el nombre de atención del contacto), “Orden de compra (opcional)” y el check “Acepto el detalle, el total y las condiciones de esta cotización”. El botón “Confirmar y aceptar” se habilita solo con el check marcado y un nombre. Al aceptar, el documento muestra una segunda firma verde con el nombre y la fecha, y aparece “¿Qué sigue?”.
  - **Rechazar:** motivo en radios (“El precio es muy alto”, “No calza con mis plazos”, “Elegimos otra opción”, “Otro motivo”) y un comentario opcional. Después del rechazo se puede “Cambiar mi respuesta” mientras siga vigente.
  - **Tengo una pregunta:** `mailto:` al correo de respuesta del negocio con el folio en el asunto.
  - **Vencida:** sin acciones; solo “Pedir una cotización nueva” (`mailto:`).
  - **Desactualizada** (existe una versión más nueva): aviso de advertencia con botón “Ver la versión vigente” hacia `/c/:token` de la nueva; sin acciones de aceptar, rechazar ni cambiar respuesta.
- Tarjeta “¿Dudas?” con nombre, correo y teléfono del emisor. Pie: “Enviada con [logo CotizacionDigital]” y el pie de marca (§9).
- Registra el evento `abierta` (la primera vez y luego con límite) y guarda IP y user-agent en la respuesta como respaldo. **No** es firma electrónica: es un registro de aceptación.
- Al aceptar o rechazar, notifica al negocio por correo (al creador y al correo de respuesta) y actualiza el estado.

### 6.11 API de indicadores (UF y dólar)

Contrato revisado en `https://api.franciscosolis.cl/landing/openapi.json` (OpenAPI 3.1, “Landing API”, API interna de franciscosolis.cl, sin autenticación declarada). Base: `https://api.franciscosolis.cl/landing`. Se llama **solo desde el Worker**, nunca desde el navegador. Toda respuesta correcta viene en el sobre `{ "code": 200, "data": ... }`.

- **`GET /indicators`**: último valor vigente hoy de cada indicador del Banco Central de Chile. `data` trae tres objetos, `dollar`, `uf` y `utm`, cada uno con `key` (`dollar` | `uf` | `utm`), `name`, `series`, `frequency` (`daily` | `monthly`), `unit` (siempre `"CLP"`), `date` (YYYY-MM-DD) y `value` (número). Es el que usamos para cotizar en UF o USD.
- **`GET /indicators/{indicator}?from=YYYY-MM-DD&to=YYYY-MM-DD`**: observaciones de un indicador (`dollar`, `uf` o `utm`), de la más antigua a la más nueva. `to` es hoy (hora de Santiago) por defecto y `from` es 30 días antes en series diarias o un año antes en mensuales. Los días sin valor publicado (p. ej. fines de semana en el dólar) no aparecen. `data` trae `key`, `name`, `series`, `frequency`, `unit`, `from`, `to` y `observations: [{ date, value }]`.
- **Errores:** `400` rango de fechas inválido o demasiado largo (más de 366 días en diarias, 3660 en mensuales); `404` indicador inexistente; `502` falló la API del Banco Central o no hay datos recientes.
- **Uso en CotizacionDigital:**
  - Las cotizaciones en UF o USD guardan `moneda` y `valor_conversion` con el `value` de `/indicators` (`uf` o `dollar`) y la `date` de ese valor (puede ser anterior a hoy, p. ej. el dólar en fin de semana). El valor queda **congelado al enviar**: reabrir o reenviar no lo recalcula, solo una versión nueva toma el valor del día.
  - Cachea en KV la respuesta de `/indicators` por día (clave por fecha de Santiago) para no llamar la API en cada edición. Si responde `502`, usa el último valor cacheado y muestra la fecha del valor usado; si no hay ninguno, bloquea el envío en UF/USD con un mensaje claro y deja enviar en CLP.
  - Valida con Zod la forma de la respuesta antes de usarla. Las rutas `/indicators/{indicator}` quedan disponibles para consultar el valor de una fecha pasada si se necesita.
  - El valor del dólar y la UF se muestran como pesos (CLP) por unidad, según `unit`.

### 6.12 Verificación del negocio con documentos legales (propuesta, fase 7)

**Para qué:** hoy cualquier persona puede registrar un RUT que no es suyo y, como el RUT es único, bloquear al dueño real (squatting; lo marcó la revisión de seguridad de la fase 2). La verificación prueba que quien administra el negocio puede representarlo.

- **Estados del negocio:** `sin_verificar` (por defecto; se puede usar la app con normalidad), `en_revision`, `verificado`, `rechazado` (con motivo y posibilidad de reenviar). Un negocio solo pasa a `verificado` por revisión; nunca de forma automática.
- **Documentos aceptados** (el administrador sube los de su caso; PDF, JPG o PNG, máx. 5 MB cada uno):
  - Siempre: **cédula de identidad** del administrador (ambas caras).
  - Persona jurídica (SpA, Ltda., E.I.R.L., S.A.): **certificado de vigencia** o **escritura de constitución** (Registro de Empresas y Sociedades) que acredite al representante legal.
  - Todos: **certificado de inicio de actividades** o **carpeta tributaria electrónica** del SII (confirma RUT, razón social y giro).
  - Si quien sube no es el representante: **poder simple o mandato** firmado.
- **Almacenamiento:** bucket R2 **privado y distinto** al de logos, sin URL pública; solo se leen por un endpoint autenticado para quien revisa. Se guarda nombre, tipo, tamaño y SHA-256 de cada archivo. Se validan por contenido (magic bytes), igual que los logos.
- **Revisión:** manual, por FranciscoSolis E.I.R.L., en un panel interno (`/admin`, rol de plataforma), con aviso por correo al resultado (aprobado o rechazado con el motivo). No se confía en OCR ni en datos que el propio usuario tipee: la razón social y el giro se toman del documento al aprobar.
- **Efectos visibles:** el negocio verificado muestra "✓ Negocio verificado" en la hoja de la cotización y en el correo al cliente; el no verificado no muestra la insignia. Verificarse **no** bloquea cotizar ni enviar (el producto es gratis y sin fricción).
- **Disputa de RUT:** el error "Ya existe un negocio con este RUT" suma un camino "Es mi negocio, quiero reclamarlo": se suben los mismos documentos y, si el negocio existente no está verificado y el reclamante sí lo acredita, se transfiere la administración (con aviso al creador original). Un negocio `verificado` nunca se transfiere sin proceso manual.
- **Datos personales:** la cédula es dato personal sensible. Acceso restringido y registrado (quién abrió qué y cuándo), borrado del documento al resolver la revisión (se conserva solo el resultado, el revisor y los hashes) y política de privacidad visible al subirlo. **Revisar con asesoría legal** el tratamiento bajo la Ley 19.628 y la Ley 21.719 antes de salir a producción.
- **Modelo:** `negocio.verificacion_estado`, `negocio.verificado_en`; tabla `verificacion` (id, negocio_id, estado, enviada_en, revisada_en, revisor_id, motivo_rechazo) y `documento_verificacion` (id, verificacion_id, tipo, r2_key, nombre, bytes, sha256, borrado_en); evento de auditoría de acceso a documentos.
- **Pendiente de definir con Fran:** quién revisa y en qué plazo; si la verificación será obligatoria para enviar a partir de cierto volumen; si se ofrece validación automática contra el SII; cuánto tiempo se retienen los documentos.

### 6.13 Historial de una cotización (bitácora, pendiente)

Quien crea cotizaciones ve, en el detalle de un folio, **todo lo que le pasó a esa cotización** en una sola línea de tiempo, sin importar cuántas versiones tenga. Pedido por Fran.

- **Versiones:** se puede abrir cada versión anterior (solo lectura, con su `codigo` y PDF) y ver **qué cambió** respecto de la anterior: líneas agregadas, quitadas o modificadas (nombre, cantidad, precio), descuento, validez, contacto, condiciones y total.
- **Acciones:** creada, versión nueva, enviada o reenviada, vista por el cliente (`abierta`), PDF descargado, aceptada, rechazada (con motivo y comentario), cambio de respuesta, recordatorio enviado, correo enviado o fallido, vencida y anulada. Cada una con fecha y hora (America/Santiago) y quién la hizo (miembro del negocio, cliente o sistema).
- **Fuente:** `evento_cotizacion` de todas las filas del mismo `(negocio_id, folio)`. Hoy faltan el autor en los eventos del negocio y los eventos de correo y de descarga de PDF; lo anterior a agregarlos no se puede reconstruir.
- **Acceso:** solo miembros del negocio (incluido Solo lectura). El cliente no ve la bitácora; no se muestran IP, user-agent ni tokens.
- `abierta` es aproximada: se registra como mucho una vez por hora y un antivirus de correo puede abrir el enlace.

---

## 7. Correos

Plantillas HTML simples, con estilos en línea, que se vean bien en Gmail, Outlook y el celular. En el pie llevan “Enviada con CotizacionDigital”.

1. **Cotización al cliente:**
   - Remitente: “{Negocio} vía CotizacionDigital”. Reply-to: el correo de respuesta del negocio. Copia a `correos_copia`.
   - Asunto: “{Negocio} te envió la cotización {codigo}”.
   - Cuerpo: un resumen (logo, total, válida hasta, número de líneas) y el botón “Ver cotización” que lleva a `/c/:token`. El **PDF va adjunto** (decidido), además del botón. Vigila el tamaño del correo (logo y firma optimizados) y reutiliza el PDF guardado en R2.
2. **Aviso al negocio cuando aceptan o rechazan:** incluye el nombre de quien respondió, la OC o el motivo y el enlace a la cotización. Remitente `notificaciones@`.
3. **Recordatorios automáticos al cliente (entran en v1):** se envían **7, 5, 3 y 1 día antes de la fecha en que vence** (`valida_hasta`) mientras la cotización siga `enviada` y sin respuesta; nunca para desactualizadas, aceptadas, rechazadas, vencidas ni anuladas. Cada negocio puede apagar cualquiera de los cuatro avisos en Ajustes → Cotizaciones. Un recordatorio cuya fecha ya pasó al momento de enviar (p. ej. validez de 7 días enviada hoy → el aviso de 7 días se omite) no se envía, y nunca se manda el mismo aviso dos veces. Lo dispara un cron trigger diario, usa el remitente `cotizaciones@`, adjunta el PDF solo si es liviano (o solo el enlace) y registra un evento `recordatorio` con el aviso enviado. Supuesto: interpreté “7, 5, 3 y 1 días” como días **restantes para el vencimiento**, no días desde el envío.
4. **Invitación al equipo.** Remitente `notificaciones@`.

El token público es aleatorio, de al menos 128 bits, codificado en base64url y único. Se puede revocar al anular la cotización.

---

## 8. Sistema de diseño

### 8.1 Fuente de verdad

- `marca/tokens/tokens.json` → genera o mapea `tokens.css` al tema de Tailwind. No uses colores, radios ni sombras fuera de los tokens.
- Mira las capturas anotadas para cada medida. Donde el prototipo y `componentes-base.css` no coinciden (por ejemplo, los botones del prototipo miden **44–48 px** de alto y la clase `cd-btn` mide 40 px), **gana el prototipo**: actualiza el componente.

### 8.2 Reglas que no se rompen

- **Dos naranjos:**
  - `naranjo-500 #ff6a13` es identidad (logo, bloques, barra de firma). **Nunca lleva texto blanco pequeño** (contraste 2,9:1); sí lleva tinta.
  - `naranjo-700 #c2410c` es el color de **acción**: botón primario con texto blanco (5,2:1), links y foco. Su hover es `naranjo-800`.
- Fondo de la app `superficie #fffaf6`; tarjetas blancas con borde `borde #ead9cb` y radio 16. Los campos llevan borde `borde-campo #a8988c` (contraste suficiente para un control) y radio 10. El foco va en borde `naranjo-700` + anillo de 3 px `naranjo-100`.
- **Tipografía Manrope** en todo: display 48/52 · 800, título-1 30/36 · 700, título-2 22/28 · 700, subtítulo 17/24 · 600, cuerpo 15/22 · 400, pequeño 13/18, etiqueta 12/16 · 600 en mayúsculas con 0,04 em.
- **Montos:** `$1.250.000` (punto de miles, sin decimales en CLP), siempre con `font-variant-numeric: tabular-nums` y alineados a la derecha en tablas.
- **Fechas:** “29 nov 2026” en tablas y “29 de noviembre de 2026” en textos.
- Íconos de trazo tipo Lucide, 18–20 px, trazo 2 (`lucide-react`).
- **Accesibilidad AA:** contraste, foco visible, labels asociados, `aria-*` en steppers, radios y toggles, objetivos táctiles de 44 px o más, y respeto de `prefers-reduced-motion`.
- **Responsive:** el diseño es de escritorio a 1280 px; construye mobile first y verifica a 375, 768 y 1280 px. Las tablas pasan a tarjetas en móvil.

### 8.3 Logo generado

- Usa `codigo-referencia/logo-semilla.ts` tal cual: semilla = RUT (o nombre si no hay RUT) + `#` + variante, cinco paletas de marca, y bloque, círculo e inicial en cuadrantes distintos.
- **Corrección importante:** el prototipo usaba `>>` y con algunos RUT daba radios `undefined`. La versión del paquete usa `>>>` y está probada con 20.000 semillas sin fallas. Pon un test que lo cubra.

### 8.4 Logos de CotizacionDigital

- Logo oficial **B (plumín)**: una firma manuscrita, un plumín de pluma fuente y la barra naranja como línea de firma.
- Usa `logo-horizontal.svg` sobre fondos claros, `logo-horizontal-blanco.svg` sobre `naranjo-500` o `tinta`, e `icono-app.svg` para el favicon y la PWA.
- Lee `marca/MANUAL-DE-MARCA.md` para el área de respeto y los usos no permitidos.

---

### 8.5 Datos chilenos: máscaras y validaciones

Una sola implementación pura en `shared/` (máscara al escribir, normalización para guardar y validación), usada igual en cliente y servidor. El servidor siempre valida; la máscara es comodidad.

| Dato | Máscara al escribir | Se guarda como | Validación |
|---|---|---|---|
| **RUT** | `76.123.456-0` en vivo (hasta 8 dígitos + dígito verificador, acepta `K`) | `76123456-0` | Módulo 11; cuerpo de 7 u 8 dígitos |
| **Teléfono** | `+56 9 1234 5678` (móvil), `+56 2 2345 6789` (fijo RM), `+56 32 234 5678` (fijo regional); acepta que se escriba con o sin `+56` | E.164: `+56912345678` | 9 dígitos nacionales; empieza con 9 (móvil), 2 (Región Metropolitana) o un código de área regional válido |
| **Monto CLP** | `$1.250.000` | entero `1250000` | Entero ≥ 0, tope razonable (≤ 999.999.999) |
| **Correo** | minúsculas, sin espacios | `ana@ejemplo.cl` | Formato de correo; en listas de copias, separadas por coma, espacio o punto y coma (máx. 5) |
| **SKU / código** | mayúsculas, solo `A-Z 0-9 - _`, máx. 20 | igual | Único por negocio |
| **Porcentaje** | `15 %` | entero 0–100 | Entero entre 0 y 100 |
| **Folio** | según el formato del negocio (§5.1) | `codigo` | Ver §5.1 |

Los mensajes de error van en español de Chile y dicen cómo arreglarlo ("Revisa el dígito verificador del RUT", "El teléfono móvil tiene 9 dígitos y empieza con 9"). Región y comuna quedan para una fase posterior (hoy la dirección es texto libre).

## 9. Contenido fijo y pie

- Pie en todas las páginas públicas (ingreso y vista del cliente): “Hecho con ☕ por FranciscoSolis E.I.R.L.”, con el enlace a `https://fsolism.cl`.
- Los datos de ejemplo del prototipo (Panadería Los Aromos, Constructora Peñalolén, etc.) son **ficticios**. Úsalos solo en seeds de desarrollo y nunca en producción.

---

## 10. Seguridad y privacidad

- Aislamiento por negocio en **todas** las consultas: cada endpoint verifica la membresía y el rol del usuario en ese negocio, y ningún ID se acepta sin ese chequeo.
- Valida con Zod en el servidor todos los inputs. Limita tamaño y tipo de subidas (logo 2 MB, firma 1 MB) y sanitiza los SVG.
- Rate limit en `/c/:token` (aceptar y rechazar) y en el envío de correos.
- CSRF en las mutaciones con cookie de sesión. Headers de seguridad (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`).
- La vista pública lleva `noindex`. El token no aparece en logs ni en analytics.
- Al terminar, corre la skill `auditoria-seguridad` si la tienes.

---

## 11. Plan de entrega sugerido

Trabaja por fases. Al cerrar cada una: tests en verde, deploy a `dev.cotizaciondigital.cl` y actualización de `docs/PROGRESS.md`.

1. **Base:** repo, Vike + Hono en Workers, D1 + Drizzle, tokens y fuentes, layout y encabezado, componentes base (botón, campo, select, insignia, tarjeta, tabla, modal, toast).
2. **Acceso y negocio:** SSO OIDC, sesión, selección de negocio, crear negocio con logo semilla y subida a R2.
3. **Catálogo:** contactos (CRUD, búsqueda, importar CSV) y productos (CRUD, categorías, IVA en la vista).
4. **Cotizaciones:** folio correlativo, editor con autoguardado y vista previa, listado con indicadores, filtros y búsqueda.
5. **Envío y cliente:** token público, vista del cliente, aceptar y rechazar, PDF, correos y eventos.
6. **Ajustes y equipo:** las cuatro secciones, firma, roles e invitaciones, monedas UF y USD.
7. **Verificación del negocio:** documentos legales, revisión manual y disputa de RUT (§6.12).
8. **Pulido:** responsive completo, accesibilidad (incluye los hallazgos HIG de la fase 2 anotados en `docs/PROJECT.md`: señal no cromática en la pestaña activa, foco del menú de usuario, tipografía en `rem`, botón de ingreso sobre el pliegue en móvil, foco al primer error y landmarks de `/ingresar`), estados vacíos y de error, vencimiento automático, auditoría de seguridad.

### Tests mínimos

- Unitarios:
  - formato CLP;
  - totales con descuento, IVA sobre neto, IVA incluido y exento;
  - RUT (válidos, inválidos y con K);
  - logo semilla (determinismo y cuadrantes distintos);
  - transiciones de estado.
- Integración:
  - aislamiento entre negocios;
  - folio sin duplicados con concurrencia;
  - aceptar y rechazar por token, y que no se pueda aceptar una vencida o anulada.
- E2E (Playwright): el flujo completo de crear negocio → producto → contacto → cotización → enviar → aceptar como cliente.

---

## 12. Decisiones tomadas y pendientes

**Decididas por Fran:**

1. `client_id` = `cotizaciondigital` en dev y prod; redirect URIs en §4.
2. Correo: `<area>@mail.cotizaciondigital.cl` en prod y `<area>@mail-dev.cotizaciondigital.cl` en dev (`cotizaciones`, `notificaciones`, …).
3. UF y dólar: `https://api.franciscosolis.cl/landing/indicators` (uso documentado en §6.11).
4. Editar una enviada crea una nueva cotización; la anterior queda “desactualizada” y sin acciones (§5, §6.10).
5. El PDF va adjunto en el correo.
6. Descuento: 0/5/10/15 % y opción libre.
7. Recordatorios automáticos en v1, a los 7, 5, 3 y 1 días (§7).
8. Dos ambientes: `dev` → `dev.cotizaciondigital.cl` y `prod` → `cotizaciondigital.cl` (§1).
9. Folio compartido entre versiones, con `codigo` propio por versión y formato editable (§5.1); una cotización aceptada no se edita pero se puede anular.

**Decididas después:** inputs con React Aria y máscaras chilenas (§3, §8.5); verificación con documentos legales como fase 7 (§6.12); los hallazgos HIG se corrigen en la fase 8.

**Pendientes de confirmar (supuestos que tomé):**

- Puerto local `3000` para el redirect URI de desarrollo.
- Detalles del formato del identificador (dígitos de las variables, alfabeto del carácter aleatorio, fecha de creación vs. de envío) en §5.1.
- Que los recordatorios cuenten los días **antes del vencimiento** (§7).
- Verificación (§6.12): quién revisa, plazos, si será obligatoria, validación automática contra el SII y retención de documentos.
- Que la API de indicadores se pueda llamar desde el Worker sin autenticación ni límites especiales (§6.11).
