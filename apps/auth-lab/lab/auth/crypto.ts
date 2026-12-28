// Small wrappers around Web Crypto, which does all the cryptography here.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Base64url is an encoding: a way to write bytes with characters that are safe
// in a URL. It hides nothing, and anyone can turn it back.
export function toBase64Url(data: string | ArrayBuffer | Uint8Array): string {
  const bytes =
    typeof data === "string" ? encoder.encode(data) : new Uint8Array(data);
  return bytes.toBase64({ alphabet: "base64url", omitPadding: true });
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.fromBase64(text, { alphabet: "base64url" });
}

export function decodeText(text: string): string {
  return decoder.decode(fromBase64Url(text));
}

export function randomText(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

// A plain hash: no key and no secret. It proves two inputs are the same, and
// nothing about who made them.
export async function sha256(text: string): Promise<string> {
  return toBase64Url(
    await crypto.subtle.digest("SHA-256", encoder.encode(text)),
  );
}
