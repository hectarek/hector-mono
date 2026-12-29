import { origins } from "../origins";
import { type Grant, nowInSeconds, type World } from "../world";
import { randomText, sha256 } from "./crypto";
import { type Actor, type Claims, signToken } from "./jwt";
import { importSharedSecret } from "./keys";

// The three things Accounts hands out. An access token is for an API, an ID
// token is for the app, and a refresh token is for Accounts itself.

const accessTokenMinutes = 5;
const refreshTokenDays = 30;

type AccessTokenRequest = {
  subject: string;
  clientId: string;
  audience: string;
  scopes: string[];
  grantId: string | null;
  actor?: Actor;
  // An exchanged token shouldn't outlive the one it was made from.
  notAfter?: number;
};

export async function issueAccessToken(
  world: World,
  request: AccessTokenRequest,
): Promise<{ token: string; expiresIn: number }> {
  const issuedAt = nowInSeconds(world);
  const claims: Claims = {
    iss: origins.accounts,
    sub: request.subject,
    aud: request.audience,
    client_id: request.clientId,
    scope: request.scopes.join(" "),
    ...(request.actor && { act: request.actor }),
    iat: issuedAt,
    exp: Math.min(
      issuedAt + accessTokenMinutes * 60,
      request.notAfter ?? Number.POSITIVE_INFINITY,
    ),
    jti: randomText().slice(0, 12),
  };
  // Two kinds, and lesson 7 compares them. A JWT says everything itself. An
  // opaque token is a random name for a record that only Accounts can read.
  const token =
    world.settings.accessTokens === "opaque"
      ? randomText()
      : await signAccessToken(world, claims);
  world.accessTokens.set(await sha256(token), {
    claims,
    grantId: request.grantId,
    revoked: false,
  });
  return { token, expiresIn: claims.exp - issuedAt };
}

async function signAccessToken(world: World, claims: Claims): Promise<string> {
  // `typ` says this is an access token, so nothing else signed by Accounts can
  // be passed off as one (RFC 9068).
  if (world.sharedSecret) {
    return signToken(
      { alg: "HS256", typ: "at+jwt" },
      claims,
      await importSharedSecret(world.sharedSecret),
    );
  }
  const key = newestKey(world);
  return signToken(
    { alg: "RS256", typ: "at+jwt", kid: key.id },
    claims,
    key.privateKey,
  );
}

// An ID token is a letter to the app: "this person just signed in, and here is
// the nonce you sent". Its `aud` is the app, where an access token's is an API.
export function issueIdToken(
  world: World,
  grant: Grant,
  nonce: string | null,
): Promise<string> {
  const issuedAt = nowInSeconds(world);
  const key = newestKey(world);
  const user = world.accounts.find(({ id }) => id === grant.userId);
  return signToken(
    { alg: "RS256", typ: "JWT", kid: key.id },
    {
      iss: origins.accounts,
      // In production this is an ID that never changes and is never given to
      // someone else. An email address is neither (OpenID Connect §5.7).
      sub: grant.userId,
      aud: grant.clientId,
      iat: issuedAt,
      exp: issuedAt + accessTokenMinutes * 60,
      ...(nonce && { nonce }),
      ...(grant.scopes.includes("profile") && { name: user?.name }),
    },
    key.privateKey,
  );
}

// Always opaque. Only Accounts reads it, and Accounts has to look it up anyway
// to know whether it was used or revoked.
export async function issueRefreshToken(
  world: World,
  grantId: string,
  resource: string,
): Promise<string> {
  const token = randomText();
  world.refreshTokens.set(await sha256(token), {
    grantId,
    resource,
    expiresAt: nowInSeconds(world) + refreshTokenDays * 24 * 60 * 60,
    used: false,
  });
  return token;
}

function newestKey(world: World) {
  const [newest] = world.signingKeys;
  if (!newest) throw new Error("Accounts has no signing key");
  return newest;
}
