# CotizacionDigital

## El producto
Web app gratuita (cotizaciondigital.cl) para que micro y pequeñas empresas chilenas armen cotizaciones con su marca, las envíen por correo y sigan cada una hasta que el cliente la acepte o rechace desde un enlace público. Sin planes ni cobros en v1. Dueño: FranciscoSolis E.I.R.L. El encargo completo y las decisiones de producto están en `docs/PROMPT.md`.

## Estado en una mirada
| Área | Estado | Nota |
| --- | --- | --- |
| Fase 1 · Base | ✅ | Vike + Hono en Workers, D1 + Drizzle, tokens/fuentes, layout/encabezado, componentes base |
| Fase 2 · Acceso y negocio | ❌ | SSO OIDC, sesión, selección/creación de negocio |
| Fase 3 · Catálogo | ❌ | Contactos y productos |
| Fase 4 · Cotizaciones | ❌ | Folio, editor, listado, versiones |
| Fase 5 · Envío y cliente | ❌ | Token público, vista del cliente, PDF, correos, recordatorios |
| Fase 6 · Ajustes y equipo | ❌ | Cuatro secciones, firma, roles, UF/USD |
| Fase 7 · Pulido | ❌ | Responsive, a11y, vencimiento automático, auditoría de seguridad |

## Stack y arquitectura
Ver `CLAUDE.md` §4. Un solo Worker sirve SSR, `/api` y (desde la fase 5) los trabajos programados. Decisiones propias del proyecto, aparte del stack:
- **Componentes UI a mano sobre Radix**, no con el CLI de shadcn (ver `CLAUDE.md` §8, trampa 2). Misma estructura (cva + Radix + `cn`).
- **`<select>` nativo** estilizado en vez del Select de Radix: accesible y con el selector del sistema en móvil.
- **Logo del negocio generado** con `shared/logo-semilla.ts` (incluye la corrección `>>>`; el test cubre 20.000 semillas).
- **Autenticación (fase 2):** pendiente decidir entre Better Auth (plugin OIDC genérico) y PKCE directo; se justifica aquí al decidir.

## Mapa del repositorio
Ver `CLAUDE.md` §3. Lo no evidente: `docs/` trae el paquete de diseño (capturas, especificaciones por pantalla en JSON, prototipo fuente, marca) y es la referencia visual; se excluye de tsconfig, vitest y oxfmt. `public/brand/` y `public/fonts/` son copias de `docs/marca/`.

## Modelo de dominio
Propuesta completa en `docs/PROMPT.md` §5. **Implementado hoy:** `usuario`, `negocio` (con `formato_folio`, `siguiente_folio`, `recordatorios_dias`) y `miembro` (`database/drizzle/schema/`, migración `0000`). Faltan `contacto`, `producto`, `cotizacion` (con `version`, `codigo`, `reemplazada_por_id`), `cotizacion_linea` y `evento_cotizacion`. Invariantes: aislamiento por negocio; folio correlativo y nunca reutilizado; `(negocio_id, folio, version)` único; `codigo` único por negocio; siempre al menos un administrador.

## Entornos y despliegue
| Entorno | URL | Recursos | Cómo se despliega |
| --- | --- | --- | --- |
| Local | `localhost:3000` | D1 emulada en `.wrangler/state` | `pnpm dev` |
| Desarrollo | `dev.cotizaciondigital.cl` | Worker `cotizaciondigital-dev`, D1 `cotizaciondigital-dev` | PR a rama `dev` → `pnpm run deploy:dev` |
| Producción | `cotizaciondigital.cl` | Worker `cotizaciondigital`, D1 `cotizaciondigital` | PR `dev` → `prod` → `pnpm run deploy:prod` |

Checklist de primer despliegue (todo pendiente, requiere cuenta de Cloudflare): `wrangler d1 create cotizaciondigital-dev` y `cotizaciondigital` → pegar los `database_id` en `wrangler.jsonc` (hoy `TODO-…`) → `pnpm drizzle:migrate:dev` (usa `--remote`, **antes** del deploy) → `pnpm run deploy:dev` → agregar el Custom Domain en el dashboard (sin eso el dominio responde 404 aunque el deploy diga OK).

## Gaps abiertos
- [ ] Crear recursos de Cloudflare (D1 dev/prod) y registrar los `database_id` — verificación: `pnpm run deploy:dev` y `curl https://dev.cotizaciondigital.cl/api/health` devuelve `{"data":{"status":"ok","environment":"dev"}}`.
- [ ] Registrar en el SSO los redirect URIs de `docs/PROMPT.md` §4 (prod, dev y `localhost:3000`) — verificación: el flujo de la fase 2 completa el callback en cada ambiente.
- [ ] Onboardear `mail.cotizaciondigital.cl` y `mail-dev.cotizaciondigital.cl` en Cloudflare Email Service (SPF/DKIM) — verificación: un correo de prueba llega desde `cotizaciones@`.
- [ ] CI corrido de verdad en GitHub: no hay remoto todavía — verificación: el PR a `dev` muestra el job `check` en verde, y falla al romper un test a propósito.
- [ ] Deploy automático por rama (CI/CD) — falta token de Cloudflare como secreto del repo.
- [ ] Test de aislamiento entre negocios y de concurrencia de folio (fases 2 y 4).
- [ ] Páginas pendientes de implementar según las capturas: `01`–`09` (ver `docs/PROMPT.md` §2). La ruta `/componentes` es un catálogo interno de la fase 1; decidir en la fase 7 si se retira de producción.
- [ ] Confirmar el puerto local `3000` del redirect URI de desarrollo.

## Qué está completo
Fase 1 (verificado 2026-11-29): `pnpm typecheck`, `pnpm lint`, `pnpm format:check` y `pnpm test` (5 tests: CLP, RUT con K, totales con descuento/IVA, logo determinista y 20.000 semillas) en verde; `pnpm build` ok; `/api/health` responde con cabeceras de seguridad; en el build de producción la página hidrata con la CSP con nonce (toast y modal funcionan, sin errores de consola); a 375 px no hay desborde horizontal y la barra inferior reemplaza a las pestañas.

## Trampas conocidas
Las del stack están en `CLAUDE.md` §8. Propias del proyecto: el ejemplo de RUT `76.123.456-7` del prompt **no tiene dígito verificador válido** (el válido sería `76.123.456-0`); úsalo solo como ejemplo de formato, y en los tests usa RUT válidos.

## Cómo se mantiene esta documentación
`PROJECT.md` describe el estado actual (se edita al cambiar de estado, sin historia); `PROGRESS.md` es la bitácora (una entrada por sesión con cambios, la exige el hook de `.claude/hooks/`); `CLAUDE.md` cambia rara vez.

## Siguientes pasos
1. Fase 2: decidir auth (Better Auth OIDC vs PKCE directo) y construir ingreso, sesión, selección y creación de negocio.
2. Crear los recursos de Cloudflare y hacer el primer despliegue a `dev`.
3. Crear el remoto en GitHub y verificar el CI.
4. Registrar los redirect URIs en el SSO.

## Comandos
| Qué | Comando |
| --- | --- |
| Servidor local | `pnpm dev` |
| Calidad | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` |
| Generar migración | `pnpm drizzle:generate` y luego `pnpm drizzle:migrate` |
| Build/Preview | `pnpm build` · `pnpm preview` |
