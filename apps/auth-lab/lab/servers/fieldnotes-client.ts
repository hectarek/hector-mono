import { checkIdToken } from "../auth/check-id-token";
import { clientHeader } from "../auth/clients";
import { randomText, sha256 } from "../auth/crypto";
import type { Claims } from "../auth/jwt";
import {
  endSession,
  findSession,
  readSessionCookie,
  sessionCookie,
  startSession,
} from "../auth/sessions";
import type { Party } from "../events";
import { origins } from "../origins";
import {
  type ClientTokens,
  check,
  type Member,
  now,
  type PendingSignIn,
  recordWork,
  type Session,
  send,
  type World,
} from "../world";
import { readForm, reply } from "./replies";

// Fieldnotes as an OAuth client, from lesson 4 on. It keeps no passwords. It
// sends people to Accounts, gets tokens back, and keeps them on its own side:
// the browser holds a session cookie and nothing else.

const clientId = "fieldnotes-web";
const redirectUri = `${origins.fieldnotes}/callback`;

// Sends the browser to Accounts. Three random values go into the session first,
// each to be recognized later: state when the browser comes back, the verifier
// when the code is redeemed, and the nonce inside the ID token.
export async function beginLogIn(world: World): Promise<Response> {
  const pending: PendingSignIn = {
    state: randomText(),
    nonce: randomText(),
    verifier: randomText(),
  };
  const { id, session } = await startSession(world, null);
  session.pending = pending;

  const { scope, resource } = world.settings;
  const address = new URL(
    world.provider?.authorization_endpoint ?? `${origins.accounts}/authorize`,
  );
  address.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope,
    resource,
    state: pending.state,
    // Only the hash of the verifier travels through the browser. Whoever reads
    // this address learns nothing that helps them redeem the code.
    ...(!world.mistakes.has("skip-pkce") && {
      code_challenge: await sha256(pending.verifier),
      code_challenge_method: "S256",
    }),
    ...(scope.includes("openid") && { nonce: pending.nonce }),
  }).toString();
  return new Response(null, {
    status: 303,
    headers: { location: address.href, "set-cookie": sessionCookie(world, id) },
  });
}

// Where Accounts sends the browser back to, with a code in the address.
export async function finishLogIn(
  world: World,
  request: Request,
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const cookie = readSessionCookie(request);
  const session = cookie ? await findSession(world, cookie) : null;
  const pending = session?.pending;

  // Anyone can send a browser to this address with a code of their choosing.
  // The state proves that this browser asked for this answer.
  if (
    !world.mistakes.has("skip-state-check") &&
    !check(
      world,
      "Fieldnotes",
      pending !== undefined && params.get("state") === pending.state,
      "Does the state match the one this browser's session started with?",
    )
  ) {
    return reply(403, { error: "This sign-in didn't start here" });
  }

  // Not everyone says yes. Accounts then sends an error where the code would be.
  const error = params.get("error");
  if (error) {
    if (session) session.pending = undefined;
    return reply(403, { error: `Accounts answered ${error}` });
  }

  const response = await askForTokens(world, {
    grant_type: "authorization_code",
    code: params.get("code") ?? "",
    redirect_uri: redirectUri,
    ...(pending &&
      !world.mistakes.has("skip-pkce") && { code_verifier: pending.verifier }),
  });
  if (!response.ok) return reply(400, { error: "Accounts refused the code" });
  const answer: TokenAnswer = await response.json();

  // With OAuth alone, Fieldnotes now has access and no idea who gave it. The ID
  // token is what turns this into a sign-in (lesson 5).
  let member: Member | null = null;
  if (answer.id_token) {
    const claims = await checkIdToken(
      world,
      clientId,
      pending?.nonce ?? null,
      answer.id_token,
    );
    if (!claims) return reply(403, { error: "That ID token isn't for us" });
    member = findOrMakeMember(world, claims);
  }

  // A new session ID, as at every sign-in (lesson 2).
  if (cookie) await endSession(world, cookie);
  const { id, session: signedIn } = await startSession(
    world,
    member?.id ?? null,
  );
  signedIn.tokens = toClientTokens(world, answer, null);
  return reply(
    200,
    member
      ? { signedInAs: member.name, userId: member.id }
      : { connected: true, signedInAs: null },
    { "Set-Cookie": sessionCookie(world, id) },
  );
}

// The browser asks Fieldnotes, and Fieldnotes asks the API with the token it
// keeps. This arrangement is called a backend for frontend.
export async function callWithSession(
  world: World,
  request: Request,
  to: Party,
  url: string,
): Promise<Response> {
  const cookie = readSessionCookie(request);
  const session = cookie ? await findSession(world, cookie) : null;
  if (
    !check(
      world,
      "Fieldnotes",
      session?.tokens !== undefined,
      "Is there a live session with tokens for this cookie?",
    ) ||
    !session
  ) {
    return reply(401, { error: "Not signed in" });
  }
  const accessToken = await freshAccessToken(world, session);
  if (!accessToken) return reply(401, { error: "Sign in again" });
  const response = await send(
    world,
    "Fieldnotes",
    to,
    new Request(url, {
      method: request.method,
      headers: { authorization: `Bearer ${accessToken}` },
    }),
  );
  return reply(response.status, await response.json());
}

// Lesson 6: access tokens last minutes and sessions last longer, so Fieldnotes
// renews the token when it runs out. The person notices nothing.
async function freshAccessToken(
  world: World,
  session: Session,
): Promise<string | null> {
  const { tokens } = session;
  if (!tokens) return null;
  if (
    check(
      world,
      "Fieldnotes",
      tokens.accessTokenExpiresAt > now(world),
      "Is the access token I have still valid?",
    )
  ) {
    return tokens.accessToken;
  }
  if (!tokens.refreshToken) return null;
  const response = await askForTokens(world, {
    grant_type: "refresh_token",
    refresh_token: tokens.refreshToken,
  });
  if (!response.ok) {
    // The grant is gone, so what's left here is useless.
    session.tokens = undefined;
    return null;
  }
  // Keep the new refresh token. Losing it signs the person out, and sending
  // the old one again looks like theft. Two requests refreshing at the same
  // moment do exactly that, so production lets only one of them refresh.
  session.tokens = toClientTokens(world, await response.json(), tokens);
  return session.tokens.accessToken;
}

type TokenAnswer = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
};

function toClientTokens(
  world: World,
  answer: TokenAnswer,
  // What the session held before. A refresh may not repeat all of it.
  old: ClientTokens | null,
): ClientTokens {
  return {
    accessToken: answer.access_token,
    accessTokenExpiresAt: now(world) + answer.expires_in * 1000,
    refreshToken: answer.refresh_token ?? old?.refreshToken ?? null,
    idToken: answer.id_token ?? old?.idToken ?? null,
  };
}

// Server to server, with Fieldnotes' own secret. None of this passes through
// the browser.
function askForTokens(
  world: World,
  form: Record<string, string>,
): Promise<Response> {
  return send(
    world,
    "Fieldnotes",
    "Accounts",
    new Request(world.provider?.token_endpoint ?? `${origins.accounts}/token`, {
      method: "POST",
      headers: clientHeader(world, clientId),
      body: new URLSearchParams(form),
    }),
  );
}

// Signing out ends the session here and the grant at Accounts. Skip the second
// half and a copied refresh token goes on working (lesson 7).
export async function giveUpTokens(
  world: World,
  session: Session,
): Promise<void> {
  if (!session.tokens?.refreshToken) return;
  await send(
    world,
    "Fieldnotes",
    "Accounts",
    new Request(`${origins.accounts}/revoke`, {
      method: "POST",
      headers: clientHeader(world, clientId),
      body: new URLSearchParams({ token: session.tokens.refreshToken }),
    }),
  );
}

// Lesson 5: the phone app has done its own trip to Accounts, and sends the
// result to its own server to start a session. That server didn't start the
// trip, so it has no nonce to compare, and a copied ID token works here until
// it expires. Production has the app ask its server for a nonce first.
export async function signInWithToken(
  world: World,
  request: Request,
): Promise<Response> {
  const form = await readForm(request);
  const accessToken = form.get("access_token");
  if (accessToken && world.mistakes.has("believe-any-access-token")) {
    // The mistake: "UserInfo says this token is about Maya, so this is Maya".
    // It is about Maya. Nothing here says who sent it, or which app Maya gave
    // it to.
    const response = await send(
      world,
      "Fieldnotes",
      "Accounts",
      new Request(`${origins.accounts}/userinfo`, {
        headers: { authorization: `Bearer ${accessToken}` },
      }),
    );
    if (!response.ok) return reply(401, { error: "Not signed in" });
    const { sub }: { sub: string } = await response.json();
    return startSignedInSession(world, {
      iss: origins.accounts,
      sub,
    });
  }
  // Correct: only an ID token addressed to our own app counts as a sign-in.
  const idToken = form.get("id_token");
  if (
    !check(
      world,
      "Fieldnotes",
      idToken !== null,
      "Did it send an ID token? (An access token isn't proof of a sign-in)",
    )
  ) {
    return reply(401, { error: "Not signed in" });
  }
  const claims = await checkIdToken(
    world,
    "fieldnotes-app",
    null,
    idToken ?? "",
  );
  return claims
    ? startSignedInSession(world, claims)
    : reply(401, { error: "Not signed in" });
}

async function startSignedInSession(
  world: World,
  claims: Subject,
): Promise<Response> {
  const member = findOrMakeMember(world, claims);
  const { id } = await startSession(world, member.id);
  return reply(
    200,
    { signedInAs: member.name, userId: member.id },
    { "Set-Cookie": sessionCookie(world, id) },
  );
}

type Subject = Pick<Claims, "iss" | "sub" | "name">;

// Fieldnotes' own user, found by issuer and subject together. Two providers may
// both have a "maya", and an email address can move to someone else. The first
// sign-in is also the sign-up.
function findOrMakeMember(world: World, { iss, sub, name }: Subject): Member {
  const known = world.members.find(
    (member) => member.issuer === iss && member.sub === sub,
  );
  if (known) return known;
  const id = `user-${world.members.length + 1}`;
  const member = { id, issuer: iss, sub, name: name ?? sub };
  world.members.push(member);
  recordWork(
    world,
    "Fieldnotes",
    `First sign-in: made a user of its own, ${id}, for “${sub}” at Accounts`,
  );
  return member;
}

// Where to send the browser to end its session at Accounts as well.
export function signOutAddress(world: World, idToken: string): string {
  const address = new URL(
    world.provider?.end_session_endpoint ?? `${origins.accounts}/logout`,
  );
  address.search = new URLSearchParams({
    id_token_hint: idToken,
    post_logout_redirect_uri: `${origins.fieldnotes}/signed-out`,
  }).toString();
  return address.href;
}

// Reads Accounts' addresses from one document, once.
export async function discoverAccounts(world: World): Promise<void> {
  const response = await send(
    world,
    "Fieldnotes",
    "Accounts",
    new Request(`${origins.accounts}/.well-known/openid-configuration`),
  );
  world.provider = await response.json();
  // The document has to name the issuer you asked for. Otherwise someone could
  // hand you their own token address under Accounts' name.
  check(
    world,
    "Fieldnotes",
    world.provider?.issuer === origins.accounts,
    "Does the document name the issuer I asked for?",
  );
  recordWork(world, "Fieldnotes", "Kept Accounts' addresses");
}
