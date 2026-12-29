import { origins } from "../origins";
import { check, nowInSeconds, type World } from "../world";
import { isSignedByAccounts } from "./check-access-token";
import { type Claims, decodeToken } from "./jwt";

// What an app checks before treating an ID token as a sign-in (OpenID Connect
// §3.1.3.7). It looks like the API's list, and two answers differ: the token
// has to be addressed to this app, and has to answer this sign-in.
export async function checkIdToken(
  world: World,
  clientId: string,
  // The nonce this browser's sign-in was started with.
  expectedNonce: string | null,
  text: string,
): Promise<Claims | null> {
  const verify = (passed: boolean, question: string) =>
    check(world, "Fieldnotes", passed, question);

  const token = decodeToken(text);
  if (!token) return null;
  const { claims } = token;

  // The spec lets an app skip this when the token came straight from Accounts
  // over HTTPS, as it does here. Checking anyway costs little, and protects
  // you on the day the token arrives some other way.
  const signed = await isSignedByAccounts(world, "Fieldnotes", token);
  if (!verify(signed, "Did Accounts sign this ID token?")) return null;
  if (
    !verify(
      claims.iss === origins.accounts,
      `Is Accounts the issuer? iss is ${claims.iss}`,
    )
  ) {
    return null;
  }
  // Someone else's app gets real ID tokens about Maya too. This is what makes
  // them worthless here.
  if (
    !verify(
      claims.aud === clientId,
      `Was it issued to this app? aud is ${claims.aud}`,
    )
  ) {
    return null;
  }
  if (!verify(claims.exp > nowInSeconds(world), "Is it still valid?")) {
    return null;
  }
  if (
    expectedNonce !== null &&
    !world.mistakes.has("skip-nonce-check") &&
    !verify(
      claims.nonce === expectedNonce,
      "Does it carry the nonce this browser's sign-in started with?",
    )
  ) {
    return null;
  }
  return claims;
}
