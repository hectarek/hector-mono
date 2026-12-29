// The two kinds of key a token can be signed with.

const encoder = new TextEncoder();
const rs256 = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const hs256 = { name: "HMAC", hash: "SHA-256" };

// A public key as JSON, the way it's published (RFC 7517).
export type PublicJwk = {
  kid: string;
  kty: string;
  n: string;
  e: string;
  use: "sig";
  alg: "RS256";
};

export type SigningKey = {
  // The key's name, sent in each token's header so a verifier can pick it.
  id: string;
  privateKey: CryptoKey;
  publicKey: CryptoKey;
};

// Asymmetric (RS256): the private key signs and the public key only checks.
// Publishing the public key gives nobody the power to sign.
export async function createSigningKey(id: string): Promise<SigningKey> {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(
    {
      ...rs256,
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
    },
    // `extractable` covers the private key only; a public key always is. False
    // means even this server's own code can't read the private key out.
    false,
    ["sign", "verify"],
  );
  return { id, privateKey, publicKey };
}

export async function toPublicJwk(key: SigningKey): Promise<PublicJwk> {
  const { n = "", e = "" } = await crypto.subtle.exportKey(
    "jwk",
    key.publicKey,
  );
  return { kid: key.id, kty: "RSA", n, e, use: "sig", alg: "RS256" };
}

export function importPublicJwk(jwk: PublicJwk): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", jwk, rs256, true, ["verify"]);
}

// Symmetric (HS256): one secret both signs and checks. Whoever can check a
// token can also make one.
export function importSharedSecret(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), hs256, false, [
    "sign",
    "verify",
  ]);
}

// The public key as text, the form an attacker would copy it in.
export async function toPem(publicKey: CryptoKey): Promise<string> {
  const der = await crypto.subtle.exportKey("spki", publicKey);
  const lines = new Uint8Array(der).toBase64().match(/.{1,64}/g) ?? [];
  return [
    "-----BEGIN PUBLIC KEY-----",
    ...lines,
    "-----END PUBLIC KEY-----",
  ].join("\n");
}
