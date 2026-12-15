import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { dbD1 } from "../database/drizzle/db";
import { usuario } from "../database/drizzle/schema/usuarios";
import { consumirLoginEstado, guardarLoginEstado } from "../server/auth/login-estado";
import { validarIdToken } from "../server/auth/oidc";
import { codeChallengeS256, tokenAleatorio } from "../server/auth/pkce";
import { cerrarSesion, crearSesion, usuarioDeSesion } from "../server/auth/sesion";
import { upsertUsuario } from "../server/auth/usuario";
import { origenValido } from "../server/csrf";
import { rutaInternaSegura } from "../shared/ruta-segura";

const db = dbD1(env.DB);

describe("PKCE", () => {
  it("calcula el code_challenge S256 del vector de la RFC 7636", async () => {
    expect(await codeChallengeS256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });
  it("genera tokens distintos y en base64url", () => {
    const a = tokenAleatorio();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenAleatorio()).not.toBe(a);
  });
});

describe("ruta de retorno", () => {
  it("acepta rutas internas y rechaza redirects abiertos", () => {
    expect(rutaInternaSegura("/n/panaderia/cotizaciones?estado=enviada")).toBe(
      "/n/panaderia/cotizaciones?estado=enviada",
    );
    for (const mala of [
      "https://malo.cl",
      "//malo.cl",
      "/\\malo.cl",
      "javascript:alert(1)",
      "/auth/login",
      "/ingresar",
      "/a\nb",
      "",
      null,
      undefined,
    ]) {
      expect(rutaInternaSegura(mala)).toBeNull();
    }
  });
});

describe("validación del ID token", () => {
  const esperado = { issuer: "https://sso.test/auth", clientId: "cotizaciondigital", nonce: "n1" };
  const ok = { iss: esperado.issuer, aud: "cotizaciondigital", exp: 2000, nonce: "n1" };
  it("acepta un token correcto", () =>
    expect(() => validarIdToken(ok, esperado, 1000)).not.toThrow());
  it("rechaza issuer, audiencia, expiración y nonce incorrectos", () => {
    expect(() => validarIdToken({ ...ok, iss: "otro" }, esperado, 1000)).toThrow(
      "oidc_iss_invalido",
    );
    expect(() => validarIdToken({ ...ok, aud: ["x"] }, esperado, 1000)).toThrow(
      "oidc_aud_invalido",
    );
    expect(() => validarIdToken(ok, esperado, 3000)).toThrow("oidc_token_expirado");
    expect(() => validarIdToken({ ...ok, nonce: "otro" }, esperado, 1000)).toThrow(
      "oidc_nonce_invalido",
    );
  });
});

describe("usuario y sesión", () => {
  const perfil = { sub: "sub-1", nombre: "Ana Pérez", correo: "ana@example.cl", avatarUrl: null };

  it("crea el usuario al primer ingreso y lo refresca después, sin duplicar", async () => {
    const id1 = await upsertUsuario(db, perfil);
    const id2 = await upsertUsuario(db, { ...perfil, nombre: "Ana P." });
    expect(id2).toBe(id1);
    const [fila] = await db.select().from(usuario);
    expect(fila?.nombre).toBe("Ana P.");
  });

  it("la sesión se guarda hasheada, se lee, vence y se cierra", async () => {
    const id = await upsertUsuario(db, perfil);
    const token = await crearSesion(db, id);
    const fila = await env.DB.prepare("SELECT id_hash FROM sesion").first<{ id_hash: string }>();
    expect(fila?.id_hash).not.toBe(token);
    expect((await usuarioDeSesion(db, token))?.id).toBe(id);
    expect(await usuarioDeSesion(db, token, new Date(Date.now() + 31 * 86_400_000))).toBeNull();
    expect(await usuarioDeSesion(db, "token-inventado")).toBeNull();
    await cerrarSesion(db, token);
    expect(await usuarioDeSesion(db, token)).toBeNull();
  });
});

describe("estado de login", () => {
  it("se consume una sola vez y vence", async () => {
    await guardarLoginEstado(db, {
      state: "s1",
      codeVerifier: "v",
      nonce: "n",
      volverA: "/negocios",
    });
    expect((await consumirLoginEstado(db, "s1"))?.volverA).toBe("/negocios");
    expect(await consumirLoginEstado(db, "s1")).toBeNull();
    await guardarLoginEstado(db, { state: "s2", codeVerifier: "v", nonce: "n", volverA: null });
    expect(await consumirLoginEstado(db, "s2", new Date(Date.now() + 11 * 60_000))).toBeNull();
  });
});

describe("CSRF por origen", () => {
  const sitio = "https://dev.cotizaciondigital.cl";
  const req = (metodo: string, headers: Record<string, string> = {}) =>
    new Request(`${sitio}/x`, { method: metodo, headers });
  it("deja pasar lecturas y mutaciones del mismo origen", () => {
    expect(origenValido(req("GET"), sitio)).toBe(true);
    expect(origenValido(req("POST", { origin: sitio }), sitio)).toBe(true);
    expect(origenValido(req("POST", { "sec-fetch-site": "same-origin" }), sitio)).toBe(true);
  });
  it("rechaza mutaciones de otro origen o sin origen", () => {
    expect(origenValido(req("POST", { origin: "https://malo.cl" }), sitio)).toBe(false);
    expect(origenValido(req("POST", { "sec-fetch-site": "cross-site" }), sitio)).toBe(false);
    expect(origenValido(req("DELETE"), sitio)).toBe(false);
  });
});
