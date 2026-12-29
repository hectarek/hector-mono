import { type Client, findClient, isRegisteredServer } from "../auth/clients";
import { randomText, sha256 } from "../auth/crypto";
import { origins } from "../origins";
import { type Account, check, nowInSeconds, type World } from "../world";
import {
  findAccountsSession,
  signInWithPassword,
  startAccountsSession,
} from "./accounts-session";
import { consentPage } from "./pages";
import { readForm, reply } from "./replies";

const codeSeconds = 60;

// The page an app sends people to. GET shows who is asking for what, and POST
// is the person pressing Allow or Refuse, with their password if Accounts
// doesn't know this browser yet. The app never sees that password.
//
// Production usually has a page for each question, and forbids other sites to
// show this one in a frame, where they could trick someone into pressing Allow.
export async function authorize(
  world: World,
  request: Request,
): Promise<Response> {
  const params =
    request.method === "POST"
      ? await readForm(request)
      : new URL(request.url).searchParams;

  // First, is it safe to send anyone to this address? Until that's settled the
  // answer has to be a plain error page. Redirecting with an error would send
  // the person wherever the attacker wrote (RFC 6749 §4.1.2.1).
  const client = findClient(params.get("client_id"));
  const redirectUri = params.get("redirect_uri") ?? "";
  if (
    !check(
      world,
      "Accounts",
      client !== null && isRegisteredRedirect(world, client, redirectUri),
      `Did ${client?.name ?? "this app"} register this redirect address? ${redirectUri}`,
    ) ||
    !client
  ) {
    return reply(400, { error: "Unknown app or redirect address" });
  }

  const scopes = params.get("scope")?.split(" ") ?? [];
  if (
    !check(
      world,
      "Accounts",
      scopes.every((scope) => client.scopes.includes(scope)),
      `May ${client.name} ask for “${scopes.join(" ")}”?`,
    )
  ) {
    return redirectBack(redirectUri, params, { error: "invalid_scope" });
  }
  // Which server the token should work at (RFC 8707). A token for signing in
  // and nothing else is for Accounts itself, at its UserInfo address.
  const wantsNotes = scopes.some((scope) => scope.startsWith("notes:"));
  const resource = wantsNotes
    ? (params.get("resource") ?? origins.notesApi)
    : origins.accounts;
  if (
    wantsNotes &&
    !check(
      world,
      "Accounts",
      isRegisteredServer(resource),
      `Do I make tokens for this server? ${resource}`,
    )
  ) {
    return redirectBack(redirectUri, params, { error: "invalid_target" });
  }
  const challenge = params.get("code_challenge");
  if (
    !world.mistakes.has("skip-pkce") &&
    !check(
      world,
      "Accounts",
      challenge !== null && params.get("code_challenge_method") === "S256",
      "Did the app send a PKCE challenge?",
    )
  ) {
    return redirectBack(redirectUri, params, { error: "invalid_request" });
  }

  const asked: Asked = { client, scopes, resource, params };
  const signedIn = world.settings.singleSignOn
    ? await findAccountsSession(world, request)
    : null;

  if (request.method !== "POST") {
    if (signedIn && maySkipThePage(world, signedIn, asked)) {
      return sendCode(world, signedIn, asked);
    }
    return request.headers.get("accept")?.includes("text/html")
      ? consentPage(client, scopes, params, signedIn?.name ?? null)
      : reply(200, {
          page: signedIn
            ? `Hello ${signedIn.name}. Allow or refuse`
            : "Sign in, and allow or refuse",
          app: client.name,
          asksFor: scopes,
        });
  }

  // With a session, pressing Allow takes nothing but a cookie, and the browser
  // sends that by itself. So this form needs lesson 2's check as well.
  const origin = request.headers.get("origin");
  if (
    !check(
      world,
      "Accounts",
      origin === origins.accounts,
      `Did my own page send this? Origin is ${origin ?? "missing"}`,
    )
  ) {
    return reply(403, { error: "This request came from another site" });
  }
  if (params.get("decision") === "refuse") {
    return redirectBack(redirectUri, params, { error: "access_denied" });
  }
  return approve(world, signedIn, asked);
}

type Asked = {
  client: Client;
  scopes: string[];
  resource: string;
  params: URLSearchParams;
};

const consentKey = (account: Account, client: Client) =>
  `${account.id} ${client.id}`;

// Someone who is signed in and allowed this before has nothing left to answer.
// Only for a client with a secret: anyone can use a public client's name, so
// the person should see the page each time (RFC 6749 §10.2).
function maySkipThePage(
  world: World,
  account: Account,
  { client, scopes }: Asked,
): boolean {
  const allowed = world.consents.get(consentKey(account, client)) ?? [];
  return check(
    world,
    "Accounts",
    client.confidential && scopes.every((scope) => allowed.includes(scope)),
    `${account.name} is signed in here. May I skip the page for ${client.name}?`,
  );
}

async function approve(
  world: World,
  signedIn: Account | null,
  asked: Asked,
): Promise<Response> {
  const { client, scopes, params } = asked;
  const account =
    signedIn ??
    (await signInWithPassword(
      world,
      params.get("username") ?? "",
      params.get("password") ?? "",
    ));
  if (!account) return reply(401, { error: "Wrong username or password" });

  world.consents.set(consentKey(account, client), scopes);
  const response = await sendCode(world, account, asked);
  if (world.settings.singleSignOn && !signedIn) {
    response.headers.append(
      "set-cookie",
      await startAccountsSession(world, account),
    );
  }
  return response;
}

async function sendCode(
  world: World,
  account: Account,
  { client, scopes, resource, params }: Asked,
): Promise<Response> {
  const redirectUri = params.get("redirect_uri") ?? "";
  const grantId = randomText().slice(0, 8);
  world.grants.set(grantId, {
    id: grantId,
    userId: account.id,
    clientId: client.id,
    scopes,
    revoked: false,
  });

  // The code travels through the browser, where it can leak from the address
  // bar, the history or a log. So it's worth little: one use, one minute, and
  // tied to everything that was true when it was made.
  const code = randomText();
  world.codes.set(await sha256(code), {
    grantId,
    redirectUri,
    resource,
    challenge: params.get("code_challenge"),
    nonce: params.get("nonce"),
    expiresAt: nowInSeconds(world) + codeSeconds,
    used: false,
  });
  return redirectBack(redirectUri, params, { code });
}

function isRegisteredRedirect(
  world: World,
  client: Client,
  redirectUri: string,
): boolean {
  if (world.mistakes.has("match-redirect-by-prefix")) {
    // The mistake: "anything on their site is fine". It compares text, and an
    // address isn't text. In http://localhost:4101@evil.example/ the site is
    // evil.example, and everything before the @ is a username.
    return client.redirectUris.some((registered) =>
      redirectUri.startsWith(new URL(registered).origin),
    );
  }
  // Correct: the same string, character for character (RFC 9700 §2.1).
  return client.redirectUris.includes(redirectUri);
}

function redirectBack(
  redirectUri: string,
  params: URLSearchParams,
  answer: Record<string, string>,
): Response {
  const target = new URL(redirectUri);
  for (const [name, value] of Object.entries(answer)) {
    target.searchParams.set(name, value);
  }
  // The app's own value, handed back untouched.
  const state = params.get("state");
  if (state) target.searchParams.set("state", state);
  // 303 means "now GET this". With a 307 the browser would send the form again,
  // password included, to the app (RFC 9700 §4.12).
  return new Response(null, {
    status: 303,
    headers: { location: target.href },
  });
}
