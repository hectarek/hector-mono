import { randomText } from "../auth/crypto";
import { type Claims, signToken } from "../auth/jwt";
import { importSharedSecret, toPublicJwk } from "../auth/keys";
import { findUserByPassword } from "../auth/passwords";
import { origins } from "../origins";
import { check, now, type World } from "../world";
import { readForm, reply } from "./replies";

const tokenMinutes = 5;

// Accounts, the server that knows people's passwords and signs tokens that
// other servers trust.
export async function accounts(
  world: World,
  request: Request,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/.well-known/jwks.json") {
    // Public on purpose. These keys check signatures and can't make them. An
    // old key stays listed until the last token it signed has expired.
    return reply(200, {
      keys: await Promise.all(world.signingKeys.map(toPublicJwk)),
    });
  }
  if (pathname === "/token-for-password" && request.method === "POST") {
    return tokenForPassword(world, request);
  }
  return reply(404, { error: "Not found" });
}

// A shortcut for lesson 3, which is about the token and not how you get one.
// Real apps must not do this: the app would see the person's password. OAuth
// had a grant like it, and RFC 9700 now forbids it. Lesson 4 replaces it.
async function tokenForPassword(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const username = form.get("username") ?? "";
  const user = await findUserByPassword(
    world.users,
    username,
    form.get("password") ?? "",
  );
  check(
    world,
    "Accounts",
    user !== null,
    `Does this password match the hash stored for “${username}”?`,
  );
  if (!user) return reply(401, { error: "Wrong username or password" });

  return reply(200, {
    access_token: await issueAccessToken(
      world,
      user.id,
      form.get("audience") ?? origins.notesApi,
    ),
    token_type: "Bearer",
    expires_in: tokenMinutes * 60,
  });
}

async function issueAccessToken(
  world: World,
  userId: string,
  audience: string,
): Promise<string> {
  const issuedAt = Math.floor(now(world) / 1000);
  const claims: Claims = {
    iss: origins.accounts,
    sub: userId,
    aud: audience,
    client_id: "fieldnotes-web",
    iat: issuedAt,
    exp: issuedAt + tokenMinutes * 60,
    jti: randomText().slice(0, 12),
  };
  // `typ` says this is an access token, so nothing else signed by Accounts can
  // be passed off as one (RFC 9068).
  if (world.sharedSecret) {
    return signToken(
      { alg: "HS256", typ: "at+jwt" },
      claims,
      await importSharedSecret(world.sharedSecret),
    );
  }
  const [newest] = world.signingKeys;
  if (!newest) throw new Error("Accounts has no signing key");
  return signToken(
    { alg: "RS256", typ: "at+jwt", kid: newest.id },
    claims,
    newest.privateKey,
  );
}
