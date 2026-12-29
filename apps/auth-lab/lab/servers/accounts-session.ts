import { clientOf } from "../auth/clients";
import { randomText, sha256 } from "../auth/crypto";
import { decodeToken, hasValidSignature } from "../auth/jwt";
import { findUserByPassword } from "../auth/passwords";
import { readCookie } from "../auth/sessions";
import { type Account, check, now, recordWork, type World } from "../world";
import { reply } from "./replies";

// Accounts' own session, apart from the one at each app. It's what single
// sign-on is made of: the second app sends you here, and Accounts already
// knows this browser.

const sessionHours = 8;
const cookieName = "accounts_session";
const clearedCookie = `${cookieName}=; Path=/; Max-Age=0`;

export async function signInWithPassword(
  world: World,
  username: string,
  password: string,
): Promise<Account | null> {
  const account = await findUserByPassword(world.accounts, username, password);
  const matches = check(
    world,
    "Accounts",
    account !== null,
    `Does this password match the hash stored for “${username}”?`,
  );
  if (!matches || !account) return null;
  return check(
    world,
    "Accounts",
    !account.disabled,
    `Is ${account.name}'s account still open?`,
  )
    ? account
    : null;
}

// Returns the cookie to set. A new random ID at every sign-in, as in lesson 2.
export async function startAccountsSession(
  world: World,
  account: Account,
): Promise<string> {
  const id = randomText();
  world.accountsSessions.set(await sha256(id), {
    accountId: account.id,
    expiresAt: now(world) + sessionHours * 60 * 60_000,
  });
  // Lax, because apps on other sites send people here with a plain redirect,
  // and the cookie has to come along. Strict would keep it at home.
  return `${cookieName}=${id}; Path=/; Max-Age=${sessionHours * 3600}; HttpOnly; SameSite=Lax`;
}

export async function findAccountsSession(
  world: World,
  request: Request,
): Promise<Account | null> {
  const id = readCookie(request, cookieName);
  const session = id ? world.accountsSessions.get(await sha256(id)) : undefined;
  if (!session || session.expiresAt <= now(world)) return null;
  return world.accounts.find((item) => item.id === session.accountId) ?? null;
}

// Where an app sends the browser to sign out of Accounts too (OpenID Connect
// RP-Initiated Logout). Any site can send a browser here, so the app brings the
// person's ID token along to show the request is real. The token may have
// expired: it isn't being used to sign in.
export async function logOut(
  world: World,
  request: Request,
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const token = decodeToken(params.get("id_token_hint") ?? "");
  const key = world.signingKeys.find(({ id }) => id === token?.header.kid);
  const isOurs =
    token !== null &&
    key !== undefined &&
    token.header.alg === "RS256" &&
    (await hasValidSignature(token, "RS256", key.publicKey));
  const client = isOurs ? clientOf(token.claims) : null;
  const returnTo = params.get("post_logout_redirect_uri") ?? "";
  if (
    !check(
      world,
      "Accounts",
      client !== null,
      "Does it bring an ID token that I signed?",
    ) ||
    !check(
      world,
      "Accounts",
      client?.postLogoutRedirectUris?.includes(returnTo) ?? false,
      `Did ${client?.name} register this address to come back to?`,
    )
  ) {
    // Without a good ID token, the spec has Accounts ask the person first.
    return reply(400, { error: "Accounts can't tell who asked for this" });
  }

  const account = await findAccountsSession(world, request);
  const id = readCookie(request, cookieName);
  const headers = new Headers({ location: returnTo });
  // Only if it's the same person: someone else may have signed in since.
  if (id && account?.id === token?.claims.sub) {
    world.accountsSessions.delete(await sha256(id));
    headers.set("set-cookie", clearedCookie);
  }
  return new Response(null, { status: 303, headers });
}

// What an administrator does when someone leaves. Revoking grants alone isn't
// enough: the person can sign in again and get new ones.
export function disableAccount(world: World, accountId: string): void {
  const account = world.accounts.find(({ id }) => id === accountId);
  if (!account) throw new Error(`No account ${accountId}`);
  account.disabled = true;
  for (const [key, session] of world.accountsSessions) {
    if (session.accountId === accountId) world.accountsSessions.delete(key);
  }
  for (const grant of world.grants.values()) {
    if (grant.userId === accountId) grant.revoked = true;
  }
  recordWork(
    world,
    "Accounts",
    `Closed ${account.name}'s account: no sign-in, no session, no grants`,
  );
}
