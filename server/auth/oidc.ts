// Cliente OIDC mínimo (authorization code + PKCE, cliente público) contra el SSO de FranciscoSolis.
// Los endpoints se descubren desde `<issuer>/.well-known/openid-configuration` (PROMPT.md §4).

export type OidcConfig = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
};

export type PerfilSso = { sub: string; nombre: string; correo: string; avatarUrl: string | null };

// Caché por isolate: el descubrimiento casi nunca cambia y evita un viaje de red por login.
const cache = new Map<string, { config: OidcConfig; hasta: number }>();
const TTL_MS = 10 * 60 * 1000;

export async function descubrir(issuer: string): Promise<OidcConfig> {
  const hit = cache.get(issuer);
  if (hit && hit.hasta > Date.now()) return hit.config;
  const res = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error(`oidc_discovery_${res.status}`);
  const config = (await res.json()) as OidcConfig;
  // El issuer del documento debe calzar con el configurado: evita que un descubrimiento
  // redirigido o manipulado nos mande a otro proveedor.
  if (config.issuer !== issuer) throw new Error("oidc_issuer_distinto");
  cache.set(issuer, { config, hasta: Date.now() + TTL_MS });
  return config;
}

export function urlAutorizacion(
  config: OidcConfig,
  p: { clientId: string; redirectUri: string; state: string; nonce: string; codeChallenge: string },
): string {
  const url = new URL(config.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    scope: "openid profile email",
    state: p.state,
    nonce: p.nonce,
    code_challenge: p.codeChallenge,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

type TokenResponse = { access_token: string; id_token?: string };

export async function intercambiarCodigo(
  config: OidcConfig,
  p: { clientId: string; redirectUri: string; code: string; codeVerifier: string },
): Promise<TokenResponse> {
  const res = await fetch(config.token_endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: p.clientId,
      redirect_uri: p.redirectUri,
      code: p.code,
      code_verifier: p.codeVerifier,
    }),
  });
  if (!res.ok) throw new Error(`oidc_token_${res.status}`);
  return (await res.json()) as TokenResponse;
}

/** Claims de un JWT sin verificar la firma. Válido aquí porque el ID token llega directo del
 *  endpoint de tokens por TLS (OIDC Core §3.1.3.7); aun así se validan iss/aud/exp/nonce. */
export function claimsDeJwt(jwt: string): Record<string, unknown> {
  const parte = jwt.split(".")[1];
  if (!parte) throw new Error("oidc_id_token_malformado");
  const json = atob(
    parte
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parte.length / 4) * 4, "="),
  );
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0))));
}

export function validarIdToken(
  claims: Record<string, unknown>,
  esperado: { issuer: string; clientId: string; nonce: string },
  ahoraSeg = Math.floor(Date.now() / 1000),
): void {
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== esperado.issuer) throw new Error("oidc_iss_invalido");
  if (!aud.includes(esperado.clientId)) throw new Error("oidc_aud_invalido");
  if (typeof claims.exp !== "number" || claims.exp <= ahoraSeg)
    throw new Error("oidc_token_expirado");
  if (claims.nonce !== esperado.nonce) throw new Error("oidc_nonce_invalido");
}

export async function obtenerPerfil(config: OidcConfig, accessToken: string): Promise<PerfilSso> {
  const res = await fetch(config.userinfo_endpoint, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`oidc_userinfo_${res.status}`);
  const u = (await res.json()) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const sub = str(u.sub);
  const correo = str(u.email);
  if (!sub || !correo) throw new Error("oidc_perfil_incompleto");
  return {
    sub,
    correo,
    nombre: str(u.name) ?? str(u.preferred_username) ?? correo,
    avatarUrl: str(u.picture),
  };
}
