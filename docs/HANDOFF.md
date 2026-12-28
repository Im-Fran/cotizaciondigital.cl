# Traspaso de sesión — CotizacionDigital

> Para el agente que retome el proyecto. Escrito el 2026-12-28. Lee este archivo, luego `CLAUDE.md` (cómo se trabaja), `docs/PROJECT.md` (estado y gaps) y `docs/PROMPT.md` (el encargo). `docs/PROGRESS.md` es la bitácora. Si algo contradice el código o la rama `dev`, manda el repo.

## Dónde estamos

- Fases 1 a 4 completas. La **fase 5** (envío, vista del cliente, aceptar/rechazar, PDF, correos, recordatorios) está desplegada en dev; Fran informó el 2026-12-28 que todo funciona con `0.0.2.dev`.
- **Producción sin desplegar** y sin workflow.
- Deploy a dev: `pnpm tag` → tag `X.Y.Z.dev` → `.github/workflows/deploy-dev.yml`, con los secretos en el environment `dev` de GitHub.

## Qué sigue, en orden

1. **Cerrar la fase 5:**
   - Reenviar el correo de una cotización ya enviada, con límite de reenvíos (preguntar a Fran el límite), y rate limit de envíos por negocio.
   - E2E de Playwright del flujo completo (crear negocio → producto → contacto → cotización → enviar → aceptar como cliente).
   - `/hig-review` de la vista del cliente, el formulario de respuesta y el diálogo de envío.
2. **Bitácora por cotización** (`docs/PROMPT.md` §6.13): versiones anteriores, cambios entre ellas y todas las acciones. Faltan el autor en los eventos del negocio y los eventos de correo y descarga de PDF.
3. **Fase 6** (ajustes, firma, equipo e invitaciones, UF/USD, formato del identificador).
4. Producción, cuando Fran lo decida.

## Cosas que no se ven en el código

- El SSO no funciona en local (`http://localhost:3000/auth/callback` no está registrado). Para probar, inserta una sesión a mano en la D1 local (la cookie `cd_sesion` lleva el token; la base guarda su SHA-256; dura lo que diga `expira_en`).
- En local no hay Browser Rendering: el PDF responde 503 y el correo sale sin adjunto. Para revisar la hoja, imprime `/c/:token/pdf` con el Chromium de Playwright.
- El repo es **público**: ninguna dirección ni secreto en archivos versionados.
- Desde las sesiones en la nube no hay acceso a secretos ni environments de GitHub, ni a los logs de Cloudflare.
- Los PR los fusiona Fran. Los commits de `dev` van firmados.
