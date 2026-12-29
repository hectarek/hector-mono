import { findClient } from "../auth/clients";
import { randomText, sha256 } from "../auth/crypto";
import { browse, followRedirect } from "../browser";
import { origins } from "../origins";
import { type Browser, demoPasswords, type UserId, type World } from "../world";

// What a person does in lessons 4 to 11, one function for each click.

export const accessTokenName = "Access token";
export const refreshTokenName = "Refresh token";
export const idTokenName = "ID token";

export function startLogIn(world: World, browser: Browser) {
  return browse(world, browser, { url: `${origins.fieldnotes}/login` });
}

// The person types their password on the page the browser is showing, which is
// Accounts' own, and presses Allow.
export function approve(world: World, browser: Browser, userId: UserId) {
  return browse(world, browser, {
    url: `${origins.accounts}/authorize`,
    fromPage: origins.accounts,
    form: {
      ...Object.fromEntries(new URL(browser.address).searchParams),
      username: userId,
      password: demoPasswords[userId],
    },
  });
}

// Allow or Refuse, for someone who doesn't have to type a password: they're
// already signed in at Accounts, or they're saying no.
export function press(
  world: World,
  browser: Browser,
  decision: "allow" | "refuse",
) {
  return browse(world, browser, {
    url: `${origins.accounts}/authorize`,
    fromPage: origins.accounts,
    form: {
      ...Object.fromEntries(new URL(browser.address).searchParams),
      decision,
    },
  });
}

// All four requests, for the lessons that start after sign-in. Three, when
// Accounts knows the browser and answers without showing its page.
export async function logIn(
  world: World,
  browser: Browser,
  userId: UserId,
): Promise<void> {
  await startLogIn(world, browser);
  await followRedirect(world, browser);
  if (!browser.redirectedTo) await approve(world, browser, userId);
  await followRedirect(world, browser);
}

export function callFieldnotes(
  world: World,
  browser: Browser,
  path: string,
  method = "GET",
) {
  return browse(world, browser, {
    url: `${origins.fieldnotes}${path}`,
    method,
  });
}

type PublicSignIn = {
  clientId: "fieldnotes-app" | "tide-quiz";
  userId: UserId;
  scope: string;
  resource?: string;
  // Accounts has a session for this browser, so nobody types a password.
  signedInAlready?: boolean;
};

// The same trip, made by an app with no server of its own. It keeps the tokens
// where it runs, so they land in `keeper`: the person's own browser, or an
// attacker's app that the person really did sign in to.
export async function logInToApp(
  world: World,
  browser: Browser,
  keeper: Browser,
  { clientId, userId, scope, resource, signedInAlready }: PublicSignIn,
): Promise<void> {
  const redirectUri = findClient(clientId)?.redirectUris[0] ?? "";
  const verifier = randomText();
  const address = new URL(`${origins.accounts}/authorize`);
  address.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope,
    ...(resource && { resource }),
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
  }).toString();
  await browse(world, browser, { url: address.href });
  await (signedInAlready
    ? press(world, browser, "allow")
    : approve(world, browser, userId));
  const code = new URL(browser.redirectedTo ?? "").searchParams.get("code");
  await askForTokens(world, keeper, {
    grant_type: "authorization_code",
    client_id: clientId,
    code: code ?? "",
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });
}

// A public client's token request: it can only say its name. What comes back
// is kept under the usual names.
export async function askForTokens(
  world: World,
  keeper: Browser,
  form: Record<string, string>,
): Promise<void> {
  const response = await browse(world, keeper, {
    url: `${origins.accounts}/token`,
    form,
  });
  if (!response.ok) return;
  const answer: Record<string, string> = await response.json();
  for (const [field, name] of [
    ["access_token", accessTokenName],
    ["refresh_token", refreshTokenName],
    ["id_token", idTokenName],
  ] as const) {
    if (answer[field]) keeper.tokens[name] = answer[field];
  }
}

export function refreshApp(world: World, keeper: Browser): Promise<void> {
  return askForTokens(world, keeper, {
    grant_type: "refresh_token",
    client_id: "fieldnotes-app",
    refresh_token: keeper.tokens[refreshTokenName] ?? "",
  });
}

export function callApi(
  world: World,
  browser: Browser,
  token = browser.tokens[accessTokenName],
  { path = "", method = "GET" }: { path?: string; method?: string } = {},
) {
  return browse(world, browser, {
    url: `${origins.notesApi}/notebooks/tide-pools/notes${path}`,
    method,
    headers: { authorization: `Bearer ${token}` },
  });
}

// Someone gets as far as Accounts' answer, and the browser never follows it.
// The code in that answer is still unused.
export async function stopBeforeCallback(
  world: World,
  browser: Browser,
  userId: UserId,
): Promise<string> {
  await startLogIn(world, browser);
  await followRedirect(world, browser);
  await approve(world, browser, userId);
  return new URL(browser.redirectedTo ?? "").searchParams.get("code") ?? "";
}

// The attacker starts a sign-in of their own, then finishes it with a code that
// isn't theirs. Their own state goes along, so that check has nothing to catch.
export async function finishWithCode(
  world: World,
  browser: Browser,
  code: string,
): Promise<void> {
  await startLogIn(world, browser);
  const state = new URL(browser.redirectedTo ?? "").searchParams.get("state");
  await callFieldnotes(
    world,
    browser,
    `/callback?${new URLSearchParams({ code, state: state ?? "" })}`,
  );
}

// The app tells Accounts it's finished with a token (RFC 7009).
export function revokeToken(world: World, browser: Browser, token = "") {
  return browse(world, browser, {
    url: `${origins.accounts}/revoke`,
    form: { client_id: "fieldnotes-app", token },
  });
}

// The app forgets its tokens. Nobody else hears about it.
export function forgetTokens(browser: Browser): void {
  browser.tokens = {};
}
