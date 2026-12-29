import type { Party } from "../events";
import { origins } from "../origins";
import { check, nowInSeconds, send, type World } from "../world";
import { trustsTheHeader } from "./careless-check";
import {
  type Claims,
  type DecodedToken,
  decodeToken,
  hasValidSignature,
} from "./jwt";
import { importPublicJwk, importSharedSecret, type PublicJwk } from "./keys";

// What a server does with a JWT access token before believing a word of it.
// Every check matters, and each stops a different attack. Skip one and lesson
// 3's breaks show what gets in.
export async function checkAccessToken(
  world: World,
  by: Party,
  audience: string,
  text: string,
): Promise<Claims | null> {
  const verify = (passed: boolean, question: string) =>
    check(world, by, passed, question);

  const token = decodeToken(text);
  if (!verify(token !== null, "Is it shaped like a JWT?") || !token) {
    return null;
  }
  const { header, claims } = token;

  // Nothing in the token can be believed until this passes.
  if (
    !verify(
      await isSignedByAccounts(world, by, token),
      "Did Accounts sign exactly this text?",
    )
  ) {
    return null;
  }
  if (
    !world.mistakes.has("skip-type-check") &&
    !verify(
      header.typ === "at+jwt",
      `Is it an access token? typ is ${header.typ}`,
    )
  ) {
    return null;
  }
  if (
    !verify(
      claims.iss === origins.accounts,
      `Is Accounts the issuer? iss is ${claims.iss}`,
    )
  ) {
    return null;
  }
  if (
    !world.mistakes.has("skip-audience-check") &&
    !verify(
      claims.aud === audience,
      `Is it meant for this ${by === "Notes API" ? "API" : "service"}? aud is ${claims.aud}`,
    )
  ) {
    return null;
  }
  // Real servers often allow a minute or so here, since clocks drift apart.
  const secondsLeft = claims.exp - nowInSeconds(world);
  const age =
    secondsLeft > 0
      ? `${secondsLeft} seconds left`
      : `expired ${-secondsLeft} seconds ago`;
  if (!verify(secondsLeft > 0, `Is it still valid? ${age}`)) return null;

  return claims;
}

export async function isSignedByAccounts(
  world: World,
  by: Party,
  token: DecodedToken,
): Promise<boolean> {
  if (world.sharedSecret) {
    const secret = await importSharedSecret(world.sharedSecret);
    return hasValidSignature(token, "HS256", secret);
  }
  const jwk = await findAccountsKey(world, by, token.header.kid ?? "");
  if (!jwk) return false;
  const key = await importPublicJwk(jwk);

  if (world.mistakes.has("trust-token-header")) {
    return trustsTheHeader(token, key);
  }
  // Correct: this server decided on RS256 in advance. Whatever `alg` the
  // token's header asks for changes nothing.
  return token.header.alg === "RS256" && hasValidSignature(token, "RS256", key);
}

// Fetch the keys once and keep them. An unknown key ID usually means Accounts
// has a new key, so look again, once. A real server also limits how often,
// or anyone could make it hammer Accounts with made-up key IDs.
async function findAccountsKey(
  world: World,
  by: Party,
  keyId: string,
): Promise<PublicJwk | undefined> {
  const cached = world.cachedKeys[by]?.find(({ kid }) => kid === keyId);
  if (cached) return cached;
  const response = await send(
    world,
    by,
    "Accounts",
    new Request(`${origins.accounts}/.well-known/jwks.json`),
  );
  const { keys }: { keys: PublicJwk[] } = await response.json();
  world.cachedKeys[by] = keys;
  return keys.find(({ kid }) => kid === keyId);
}
