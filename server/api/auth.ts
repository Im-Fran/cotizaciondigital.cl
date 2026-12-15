import { enhance, type UniversalHandler } from "@universal-middleware/core";
import { dbD1 } from "../../database/drizzle/db";
import { getDbFromRuntime } from "../../database/d1/helpers";
import { rutaInternaSegura } from "../../shared/ruta-segura";
import { borrarCookie, cookie, leerCookies } from "../auth/cookies";
import { guardarLoginEstado, consumirLoginEstado } from "../auth/login-estado";
import {
  claimsDeJwt,
  descubrir,
  intercambiarCodigo,
  obtenerPerfil,
  urlAutorizacion,
  validarIdToken,
} from "../auth/oidc";
import { codeChallengeS256, tokenAleatorio } from "../auth/pkce";
import { COOKIE_SESION, DIAS_SESION, cerrarSesion, crearSesion } from "../auth/sesion";
import { upsertUsuario } from "../auth/usuario";
import { origenValido } from "../csrf";
import { env } from "../env";
import { redirect } from "./response";

const COOKIE_LOGIN = "cd_login";
const esSeguro = () => env.SITE_URL.startsWith("https://");
const redirectUri = () => `${env.SITE_URL}/auth/callback`;
const aIngresar = (error: string) => redirect(`/ingresar?error=${error}`);

/** GET /auth/login: arma state, nonce y PKCE, los guarda y manda al SSO. */
export const loginHandler: UniversalHandler = enhance(
  async (request, _ctx, runtime) => {
    const db = dbD1(await getDbFromRuntime(runtime));
    const volverA = rutaInternaSegura(new URL(request.url).searchParams.get("volver"));
    const state = tokenAleatorio();
    const codeVerifier = tokenAleatorio(48);
    const nonce = tokenAleatorio();
    try {
      const config = await descubrir(env.SSO_ISSUER);
      await guardarLoginEstado(db, { state, codeVerifier, nonce, volverA });
      const url = urlAutorizacion(config, {
        clientId: env.SSO_CLIENT_ID,
        redirectUri: redirectUri(),
        state,
        nonce,
        codeChallenge: await codeChallengeS256(codeVerifier),
      });
      const res = redirect(url);
      // El `state` también va en cookie: ata el callback al navegador que inició el flujo.
      res.headers.append(
        "set-cookie",
        cookie(COOKIE_LOGIN, state, { maxAgeSeg: 600, secure: esSeguro() }),
      );
      return res;
    } catch (error) {
      console.error("sso_login_error", { error: String(error) });
      return aIngresar("sso_no_disponible");
    }
  },
  { name: "cotizaciondigital:auth-login", path: "/auth/login", method: "GET", immutable: false },
);

/** GET /auth/callback: valida el retorno del SSO, crea el usuario y la sesión. */
export const callbackHandler: UniversalHandler = enhance(
  async (request, _ctx, runtime) => {
    const db = dbD1(await getDbFromRuntime(runtime));
    const params = new URL(request.url).searchParams;
    const state = params.get("state");
    const code = params.get("code");
    const cookies = leerCookies(request.headers.get("cookie"));

    const limpiar = (res: Response) => {
      res.headers.append("set-cookie", borrarCookie(COOKIE_LOGIN, esSeguro()));
      return res;
    };

    if (params.get("error"))
      return limpiar(
        aIngresar(params.get("error") === "access_denied" ? "acceso_denegado" : "sso_error"),
      );
    // El state de la URL debe ser el mismo que puso la cookie en ESTE navegador.
    if (!state || !code || cookies[COOKIE_LOGIN] !== state)
      return limpiar(aIngresar("estado_invalido"));

    const guardado = await consumirLoginEstado(db, state);
    if (!guardado) return limpiar(aIngresar("estado_invalido"));

    try {
      const config = await descubrir(env.SSO_ISSUER);
      const tokens = await intercambiarCodigo(config, {
        clientId: env.SSO_CLIENT_ID,
        redirectUri: redirectUri(),
        code,
        codeVerifier: guardado.codeVerifier,
      });
      if (!tokens.id_token) throw new Error("oidc_sin_id_token");
      const claims = claimsDeJwt(tokens.id_token);
      validarIdToken(claims, {
        issuer: env.SSO_ISSUER,
        clientId: env.SSO_CLIENT_ID,
        nonce: guardado.nonce,
      });
      const perfil = await obtenerPerfil(config, tokens.access_token);
      if (perfil.sub !== claims.sub) throw new Error("oidc_sub_distinto");

      const usuarioId = await upsertUsuario(db, perfil);
      const token = await crearSesion(db, usuarioId);
      const res = redirect(guardado.volverA ?? "/negocios");
      res.headers.append(
        "set-cookie",
        cookie(COOKIE_SESION, token, { maxAgeSeg: DIAS_SESION * 86_400, secure: esSeguro() }),
      );
      return limpiar(res);
    } catch (error) {
      // Nunca se registran tokens ni el código: solo la causa.
      console.error("sso_callback_error", { error: String(error) });
      return limpiar(aIngresar("intercambio_fallido"));
    }
  },
  {
    name: "cotizaciondigital:auth-callback",
    path: "/auth/callback",
    method: "GET",
    immutable: false,
  },
);

/** POST /auth/logout: borra la sesión del servidor y la cookie. Con CSRF: solo desde el propio sitio. */
export const logoutHandler: UniversalHandler = enhance(
  async (request, _ctx, runtime) => {
    if (!origenValido(request, env.SITE_URL))
      return new Response("Origen no permitido", { status: 403 });
    const db = dbD1(await getDbFromRuntime(runtime));
    await cerrarSesion(db, leerCookies(request.headers.get("cookie"))[COOKIE_SESION]);
    const res = redirect("/ingresar", 302);
    res.headers.append("set-cookie", borrarCookie(COOKIE_SESION, esSeguro()));
    return res;
  },
  { name: "cotizaciondigital:auth-logout", path: "/auth/logout", method: "POST", immutable: false },
);

export const authHandlers = [loginHandler, callbackHandler, logoutHandler];
