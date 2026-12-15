// Utilidades de PKCE (RFC 7636) y tokens aleatorios con WebCrypto, sin dependencias.

function base64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Token aleatorio criptográficamente seguro, en base64url. 32 bytes = 256 bits. */
export function tokenAleatorio(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** SHA-256 en hexadecimal: así se guardan los tokens de sesión (nunca el valor de la cookie). */
export async function sha256Hex(texto: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** `code_challenge` S256 = base64url(SHA-256(code_verifier)). */
export async function codeChallengeS256(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(hash));
}
