import { trustsTheHeader } from "../auth/careless-check";
import { type DecodedToken, decodeToken, hasValidSignature } from "../auth/jwt";
import {
  importPublicJwk,
  importSharedSecret,
  type PublicJwk,
} from "../auth/keys";
import { origins } from "../origins";
import { check, now, send, type World } from "../world";
import { answerNotebookRequest } from "./notebooks";
import { reply } from "./replies";

// The Notes API holds no passwords and no sessions. It trusts a token because
// of who signed it, and never asks Accounts about the person.
export async function notesApi(
  world: World,
  request: Request,
): Promise<Response> {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return reply(
      401,
      { error: "No token" },
      { "WWW-Authenticate": 'Bearer realm="Notes API"' },
    );
  }
  const userId = await whoIsThisTokenAbout(world, token);
  if (!userId) {
    // The caller learns that the token is bad, not which check it failed.
    // (The lesson page shows you the checks.)
    return reply(
      401,
      { error: "Invalid token" },
      { "WWW-Authenticate": 'Bearer error="invalid_token"' },
    );
  }
  return answerNotebookRequest(world, "Notes API", request, userId);
}

// Every check matters, and each stops a different attack. Skip one and lesson
// 3's breaks show what gets in.
async function whoIsThisTokenAbout(
  world: World,
  text: string,
): Promise<string | null> {
  const verify = (passed: boolean, question: string) =>
    check(world, "Notes API", passed, question);

  const token = decodeToken(text);
  if (!verify(token !== null, "Is it shaped like a JWT?") || !token) {
    return null;
  }
  const { header, claims } = token;

  // Nothing in the token can be believed until this passes.
  if (
    !verify(
      await isSignedByAccounts(world, token),
      "Did Accounts sign exactly this text?",
    )
  ) {
    return null;
  }
  if (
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
      claims.aud === origins.notesApi,
      `Is it meant for this API? aud is ${claims.aud}`,
    )
  ) {
    return null;
  }
  // Real servers often allow a minute or so here, since clocks drift apart.
  const secondsLeft = claims.exp - Math.floor(now(world) / 1000);
  const age =
    secondsLeft > 0
      ? `${secondsLeft} seconds left`
      : `expired ${-secondsLeft} seconds ago`;
  if (!verify(secondsLeft > 0, `Is it still valid? ${age}`)) return null;

  return claims.sub;
}

async function isSignedByAccounts(
  world: World,
  token: DecodedToken,
): Promise<boolean> {
  if (world.sharedSecret) {
    const secret = await importSharedSecret(world.sharedSecret);
    return hasValidSignature(token, "HS256", secret);
  }
  const jwk = await findAccountsKey(world, token.header.kid ?? "");
  if (!jwk) return false;
  const key = await importPublicJwk(jwk);

  if (world.mistakes.has("trust-token-header")) {
    return trustsTheHeader(token, key);
  }
  // Correct: this API decided on RS256 in advance. Whatever `alg` the token's
  // header asks for changes nothing.
  return token.header.alg === "RS256" && hasValidSignature(token, "RS256", key);
}

// Fetch the keys once and keep them. An unknown key ID usually means Accounts
// has a new key, so look again, once. A real server also limits how often,
// or anyone could make it hammer Accounts with made-up key IDs.
async function findAccountsKey(
  world: World,
  keyId: string,
): Promise<PublicJwk | undefined> {
  const cached = world.cachedKeys.find(({ kid }) => kid === keyId);
  if (cached) return cached;
  const response = await send(
    world,
    "Notes API",
    "Accounts",
    new Request(`${origins.accounts}/.well-known/jwks.json`),
  );
  const { keys }: { keys: PublicJwk[] } = await response.json();
  world.cachedKeys = keys;
  return keys.find(({ kid }) => kid === keyId);
}
