import { sha256 } from "../auth/crypto";
import { issueAccessToken } from "../auth/issue-tokens";
import { toPublicJwk } from "../auth/keys";
import { origins } from "../origins";
import { check, type World } from "../world";
import { authorize } from "./accounts-authorize";
import { logOut, signInWithPassword } from "./accounts-session";
import {
  answerTokenRequest,
  introspect,
  isStillGood,
  revoke,
} from "./accounts-tokens";
import { readForm, reply } from "./replies";

// Accounts, the server that knows people's passwords and signs tokens that
// other servers trust. OAuth calls it the authorization server, and OpenID
// Connect calls it the provider.
export async function accounts(
  world: World,
  request: Request,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  const isPost = request.method === "POST";
  if (pathname === "/.well-known/jwks.json") return publicKeys(world);
  if (pathname === "/.well-known/openid-configuration") return discovery();
  if (pathname === "/authorize") return authorize(world, request);
  if (pathname === "/token" && isPost)
    return answerTokenRequest(world, request);
  if (pathname === "/logout") return logOut(world, request);
  if (pathname === "/userinfo") return userInfo(world, request);
  if (pathname === "/introspect" && isPost) return introspect(world, request);
  if (pathname === "/revoke" && isPost) return revoke(world, request);
  if (pathname === "/token-for-password" && isPost) {
    return tokenForPassword(world, request);
  }
  return reply(404, { error: "Not found" });
}

// Public on purpose. These keys check signatures and can't make them. An old
// key stays listed until the last token it signed has expired.
async function publicKeys(world: World): Promise<Response> {
  return reply(200, {
    keys: await Promise.all(world.signingKeys.map(toPublicJwk)),
  });
}

// Everything an app needs to know about Accounts, at an address it can work out
// from the issuer alone. A library reads this instead of asking you to copy
// five addresses into its settings.
function discovery(): Response {
  const at = (path: string) => `${origins.accounts}${path}`;
  return reply(200, {
    issuer: origins.accounts,
    authorization_endpoint: at("/authorize"),
    token_endpoint: at("/token"),
    userinfo_endpoint: at("/userinfo"),
    jwks_uri: at("/.well-known/jwks.json"),
    introspection_endpoint: at("/introspect"),
    revocation_endpoint: at("/revoke"),
    end_session_endpoint: at("/logout"),
    response_types_supported: ["code"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["client_secret_basic", "none"],
    scopes_supported: [
      "openid",
      "profile",
      "offline_access",
      "notes:read",
      "notes:write",
    ],
  });
}

// Facts about the person, for an app that was allowed to have them. It answers
// "who is this token about", and not "who is sending it": lesson 5 shows what
// happens to an app that mixes those up.
async function userInfo(world: World, request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const record = world.accessTokens.get(await sha256(token ?? ""));
  const grant = world.grants.get(record?.grantId ?? "");
  // The token's `aud` names another server, and that's fine here: Accounts is
  // the issuer, not one more API. It looks the token up in its own table and
  // asks for the openid scope. Many providers list UserInfo in `aud` as well.
  const allowed = check(
    world,
    "Accounts",
    Boolean(
      record && isStillGood(world, record) && grant?.scopes.includes("openid"),
    ),
    "Is this one of my live tokens, with the openid scope?",
  );
  if (!allowed || !grant) return reply(401, { error: "invalid_token" });
  const user = world.accounts.find(({ id }) => id === grant.userId);
  return reply(200, {
    sub: grant.userId,
    ...(grant.scopes.includes("profile") && { name: user?.name }),
  });
}

// A shortcut for lesson 3, which is about the token and not how you get one.
// Real apps must not do this: the app would see the person's password. OAuth
// had a grant like it, and RFC 9700 now forbids it. Lesson 4 replaces it.
async function tokenForPassword(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const user = await signInWithPassword(
    world,
    form.get("username") ?? "",
    form.get("password") ?? "",
  );
  if (!user) return reply(401, { error: "Wrong username or password" });

  const { token, expiresIn } = await issueAccessToken(world, {
    subject: user.id,
    clientId: "fieldnotes-web",
    audience: form.get("audience") ?? origins.notesApi,
    scopes: ["notes:read", "notes:write"],
    grantId: null,
  });
  return reply(200, {
    access_token: token,
    token_type: "Bearer",
    expires_in: expiresIn,
  });
}
