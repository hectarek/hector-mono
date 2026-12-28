import { type DecodedToken, hasValidSignature } from "./jwt";
import { importSharedSecret, toPem } from "./keys";

// WRONG ON PURPOSE. Lesson 3 turns this on to show two attacks that real
// libraries have fallen for (RFC 8725 §2.1).
//
// It looks reasonable: read `alg`, then check the signature that way. But the
// token's sender wrote `alg`, so the attacker picks how the token is checked.
export async function trustsTheHeader(
  token: DecodedToken,
  publicKey: CryptoKey,
): Promise<boolean> {
  switch (token.header.alg) {
    case "none":
      // "This token is unsigned." So there's nothing to check, and it passes.
      return true;
    case "HS256": {
      // The one key it knows is Accounts' public key, so it uses that as the
      // shared secret. The key is public: the attacker signed with it too.
      const secret = await importSharedSecret(await toPem(publicKey));
      return hasValidSignature(token, "HS256", secret);
    }
    default:
      return hasValidSignature(token, "RS256", publicKey);
  }
}
