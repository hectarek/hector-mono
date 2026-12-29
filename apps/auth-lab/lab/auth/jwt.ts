import { decodeText, fromBase64Url, toBase64Url } from "./crypto";

// A JWT is three base64url pieces joined by dots: header.claims.signature.
// Signing and checking one is short enough to read. In real code use a library
// such as jose; the tests check that jose agrees with this file.

type Algorithm = "HS256" | "RS256";

type TokenHeader = { alg: string; typ?: string; kid?: string };

export type Claims = {
  iss: string; // who issued it
  sub: string; // who it's about
  aud: string; // who it's for. The spec allows a list; this lab names one
  exp: number; // when it stops working, in seconds since 1970
  iat: number; // when it was issued
  jti?: string; // this token's own ID
  client_id?: string; // the app it was issued to
  scope?: string; // what that app may do with it, separated by spaces
  act?: Actor; // who is using it on the subject's behalf (lesson 8)
  nonce?: string; // ID tokens: the sign-in it answers (lesson 5)
  name?: string; // ID tokens: something to show on the screen
};

// The latest actor, with whoever acted before it nested inside.
export type Actor = { sub: string; act?: Actor };

export type DecodedToken = {
  header: TokenHeader;
  claims: Claims;
  // The exact text that was signed, and the signature over it.
  signedText: string;
  signature: string;
};

const webCryptoName = { HS256: "HMAC", RS256: "RSASSA-PKCS1-v1_5" } as const;
const encoder = new TextEncoder();

export async function signToken(
  header: TokenHeader & { alg: Algorithm },
  claims: Claims,
  key: CryptoKey,
): Promise<string> {
  const signedText = joinParts(header, claims);
  const signature = await crypto.subtle.sign(
    webCryptoName[header.alg],
    key,
    encoder.encode(signedText),
  );
  return `${signedText}.${toBase64Url(signature)}`;
}

export function joinParts(header: TokenHeader, claims: Claims): string {
  return `${toBase64Url(JSON.stringify(header))}.${toBase64Url(JSON.stringify(claims))}`;
}

// Reading a token takes no key, and proves nothing. Everything this returns is
// a claim by whoever sent it, until the signature has been checked.
export function decodeToken(token: string): DecodedToken | null {
  const [header, claims, signature, ...rest] = token.split(".");
  if (!header || !claims || signature === undefined || rest.length > 0) {
    return null;
  }
  try {
    fromBase64Url(signature); // throws if it isn't base64url
    return {
      header: JSON.parse(decodeText(header)),
      claims: JSON.parse(decodeText(claims)),
      signedText: `${header}.${claims}`,
      signature,
    };
  } catch {
    return null;
  }
}

// `alg` comes from the caller and never from the token. The two best-known JWT
// attacks both work by letting the token choose how it gets checked.
export function hasValidSignature(
  token: DecodedToken,
  alg: Algorithm,
  key: CryptoKey,
): Promise<boolean> {
  return crypto.subtle.verify(
    webCryptoName[alg],
    key,
    fromBase64Url(token.signature),
    encoder.encode(token.signedText),
  );
}
