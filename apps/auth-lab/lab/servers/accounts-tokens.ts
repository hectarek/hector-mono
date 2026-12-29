import { authenticateClient, type Client } from "../auth/clients";
import { sha256 } from "../auth/crypto";
import {
  issueAccessToken,
  issueIdToken,
  issueRefreshToken,
} from "../auth/issue-tokens";
import {
  type AccessTokenRecord,
  check,
  type Grant,
  nowInSeconds,
  type World,
} from "../world";
import { readForm, reply } from "./replies";

// The addresses that apps and servers call directly, with no browser between.

const accessTokenType = "urn:ietf:params:oauth:token-type:access_token";

// One address, several kinds of request. `grant_type` says what the client is
// offering in return for a token: a code, a refresh token, someone's token, or
// only its own name.
export async function answerTokenRequest(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const client = await authenticateClient(world, request, form);
  check(
    world,
    "Accounts",
    client !== null,
    client?.confidential === false
      ? `Is “${client.id}” a known public client? (It has no secret to prove it)`
      : "Do this client's ID and secret match?",
  );
  if (!client) return refuse("invalid_client", 401);

  const grantType = form.get("grant_type") ?? "";
  if (
    !check(
      world,
      "Accounts",
      client.grantTypes.includes(grantType),
      `May ${client.name} use ${grantType}?`,
    )
  ) {
    return refuse("unauthorized_client");
  }
  switch (grantType) {
    case "authorization_code":
      return redeemCode(world, client, form);
    case "refresh_token":
      return refresh(world, client, form);
    case "client_credentials":
      return tokenForTheClientItself(world, client);
    default:
      return exchangeToken(world, client, form);
  }
}

async function redeemCode(
  world: World,
  client: Client,
  form: URLSearchParams,
): Promise<Response> {
  const verify = (passed: boolean, question: string) =>
    check(world, "Accounts", passed, question);

  const code = world.codes.get(await sha256(form.get("code") ?? ""));
  // Worked out before the checks, so that nothing waits between "is it unused?"
  // and marking it used. With a gap there, two requests at the same moment both
  // pass. In a database, one UPDATE … WHERE used = false does the same job.
  const verifierHash = await sha256(form.get("code_verifier") ?? "");
  const grant = world.grants.get(code?.grantId ?? "");
  if (!verify(code !== undefined, "Is this a code I gave out?")) {
    return refuse("invalid_grant");
  }
  if (!code || !grant) return refuse("invalid_grant");

  if (!verify(!code.used, "Is this the first time it's used?")) {
    // Two parties have the code, and there's no telling which one is honest.
    // So everything that came from it ends (RFC 6749 §4.1.2).
    grant.revoked = true;
    return refuse("invalid_grant");
  }
  if (
    !verify(
      code.expiresAt > nowInSeconds(world),
      "Is it under a minute old?",
    ) ||
    !verify(grant.clientId === client.id, `Was it given to ${client.name}?`) ||
    !verify(
      code.redirectUri === form.get("redirect_uri"),
      "Is this the redirect address it was sent to?",
    )
  ) {
    return refuse("invalid_grant");
  }
  if (
    !world.mistakes.has("skip-pkce") &&
    !verify(
      code.challenge === verifierHash,
      "Does the verifier hash to the challenge this sign-in began with?",
    )
  ) {
    return refuse("invalid_grant");
  }

  code.used = true;
  return tokensFor(world, grant, code.resource, {
    refreshToken: grant.scopes.includes("offline_access"),
    idToken: grant.scopes.includes("openid"),
    nonce: code.nonce,
  });
}

// A new access token without the person. Each refresh token works once, and
// using it hands out the next one: that's rotation.
async function refresh(
  world: World,
  client: Client,
  form: URLSearchParams,
): Promise<Response> {
  const verify = (passed: boolean, question: string) =>
    check(world, "Accounts", passed, question);

  const token = world.refreshTokens.get(
    await sha256(form.get("refresh_token") ?? ""),
  );
  const grant = world.grants.get(token?.grantId ?? "");
  if (
    !verify(
      token !== undefined && grant?.clientId === client.id,
      `Is this a refresh token I gave ${client.name}?`,
    ) ||
    !token ||
    !grant
  ) {
    return refuse("invalid_grant");
  }
  if (!verify(!grant.revoked, "Does the grant behind it still stand?")) {
    return refuse("invalid_grant");
  }
  if (!verify(!token.used, "Is this the first time it's used?")) {
    // An honest app always has the newest one. An old one coming back means
    // there are two copies, so the whole family ends and the person signs in
    // again (RFC 9700 §4.14.2).
    grant.revoked = true;
    return refuse("invalid_grant");
  }
  if (!verify(token.expiresAt > nowInSeconds(world), "Is it still valid?")) {
    return refuse("invalid_grant");
  }

  const rotate = !world.mistakes.has("never-rotate-refresh-tokens");
  if (rotate) token.used = true;
  return tokensFor(world, grant, token.resource, {
    refreshToken: rotate,
    idToken: false,
    nonce: null,
  });
}

// No person anywhere: the service asks for a token about itself.
async function tokenForTheClientItself(
  world: World,
  client: Client,
): Promise<Response> {
  const { token, expiresIn } = await issueAccessToken(world, {
    // `sub` is the service. A user who managed to register the name
    // "summary-service" would look just like it, so production keeps the two
    // kinds of ID apart (RFC 9700 §4.15).
    subject: client.id,
    clientId: client.id,
    audience: client.mayExchange?.audience ?? "",
    scopes: client.scopes,
    grantId: null,
  });
  return replyWithTokens({ access_token: token, expires_in: expiresIn });
}

// Token exchange (RFC 8693). A service trades the token it was called with for
// one it can use on the next server, still about the same person. The spec
// defines the request and leaves the policy to you: every rule below is this
// server's choice, and a careless one could hand out more than came in.
async function exchangeToken(
  world: World,
  client: Client,
  form: URLSearchParams,
): Promise<Response> {
  const verify = (passed: boolean, question: string) =>
    check(world, "Accounts", passed, question);

  const subject = world.accessTokens.get(
    await sha256(form.get("subject_token") ?? ""),
  );
  if (
    !verify(
      subject !== undefined && isStillGood(world, subject),
      "Is the token it brings one of mine, and still good?",
    ) ||
    !subject
  ) {
    return refuse("invalid_request");
  }
  // Without this, a service could trade any token it got hold of, including one
  // meant for somebody else.
  if (
    !verify(
      subject.claims.aud === client.address,
      `Was that token meant for ${client.name}? aud is ${subject.claims.aud}`,
    )
  ) {
    return refuse("invalid_request");
  }
  const audience = form.get("resource") ?? "";
  if (
    !verify(
      client.mayExchange?.audience === audience,
      `May ${client.name} get tokens for ${audience}?`,
    )
  ) {
    return refuse("invalid_target");
  }
  // The new token may do no more than the person allowed, and no more than
  // this service is trusted with.
  const allowed = subject.claims.scope?.split(" ") ?? [];
  const asked = form.get("scope")?.split(" ") ?? [];
  if (
    !verify(
      asked.every(
        (scope) =>
          allowed.includes(scope) && client.mayExchange?.scopes.includes(scope),
      ),
      `Did the person and the policy both allow “${asked.join(" ")}”?`,
    )
  ) {
    return refuse("invalid_scope");
  }

  const { token, expiresIn } = await issueAccessToken(world, {
    subject: subject.claims.sub,
    clientId: client.id,
    audience,
    scopes: asked,
    grantId: subject.grantId,
    // Delegation: `act` says who is really calling. Leave it out and you have
    // impersonation, where the service can't be told from the person. An actor
    // already in the token moves inside, so the chain stays readable.
    ...(world.settings.exchangeNamesTheActor && {
      actor: {
        sub: client.id,
        ...(subject.claims.act && { act: subject.claims.act }),
      },
    }),
    notAfter: subject.claims.exp,
  });
  return replyWithTokens({
    access_token: token,
    issued_token_type: accessTokenType,
    expires_in: expiresIn,
    scope: asked.join(" "),
  });
}

// "Is this token still good, and what does it say?" (RFC 7662). For servers
// that can't read the token, or want today's answer and not the one from when
// it was signed.
export async function introspect(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const client = await authenticateClient(world, request, form);
  // Open to anyone, this would tell a thief which stolen tokens still work.
  if (
    !check(
      world,
      "Accounts",
      client?.mayIntrospect === true,
      "Is this a server that may ask about tokens?",
    )
  ) {
    return refuse("invalid_client", 401);
  }
  const record = world.accessTokens.get(await sha256(form.get("token") ?? ""));
  // One bare answer for unknown, expired and revoked alike.
  return record && isStillGood(world, record)
    ? reply(200, { active: true, ...record.claims })
    : reply(200, { active: false });
}

// "I'm done with this token" (RFC 7009).
export async function revoke(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const client = await authenticateClient(world, request, form);
  if (!client) return refuse("invalid_client", 401);

  const hash = await sha256(form.get("token") ?? "");
  const refreshToken = world.refreshTokens.get(hash);
  const accessToken = world.accessTokens.get(hash);
  const grant = world.grants.get(
    refreshToken?.grantId ?? accessToken?.grantId ?? "",
  );
  if (grant?.clientId === client.id) {
    // Revoking a refresh token ends the whole grant. Revoking an access token
    // ends only that one.
    if (refreshToken) grant.revoked = true;
    if (accessToken) accessToken.revoked = true;
  }
  // 200 even for a token nobody knows: either way it doesn't work now, and
  // that's all the caller wanted.
  return new Response(null, { status: 200 });
}

// Everything Accounts knows about a token today. A server that only checks the
// signature knows the last part, the expiry, and nothing else on this list.
export function isStillGood(world: World, record: AccessTokenRecord): boolean {
  const grant = world.grants.get(record.grantId ?? "");
  return (
    !record.revoked &&
    grant?.revoked !== true &&
    record.claims.exp > nowInSeconds(world)
  );
}

async function tokensFor(
  world: World,
  grant: Grant,
  resource: string,
  include: { refreshToken: boolean; idToken: boolean; nonce: string | null },
): Promise<Response> {
  const { token, expiresIn } = await issueAccessToken(world, {
    subject: grant.userId,
    clientId: grant.clientId,
    audience: resource,
    // Only the scopes that mean something to the server the token is for
    // (RFC 9068 §2.2.3). `openid` means something to Accounts.
    scopes: grant.scopes.filter((scope) => scope.startsWith("notes:")),
    grantId: grant.id,
  });
  return replyWithTokens({
    access_token: token,
    expires_in: expiresIn,
    scope: grant.scopes.join(" "),
    ...(include.refreshToken && {
      refresh_token: await issueRefreshToken(world, grant.id, resource),
    }),
    ...(include.idToken && {
      id_token: await issueIdToken(world, grant, include.nonce),
    }),
  });
}

function replyWithTokens(tokens: Record<string, unknown>): Response {
  return reply(
    200,
    { ...tokens, token_type: "Bearer" },
    { "Cache-Control": "no-store" },
  );
}

function refuse(error: string, status = 400): Response {
  return reply(status, { error });
}
