import { type Client, findClient } from "../auth/clients";
import { randomText, sha256 } from "../auth/crypto";
import { findUserByPassword } from "../auth/passwords";
import { origins } from "../origins";
import { check, nowInSeconds, type World } from "../world";
import { consentPage } from "./pages";
import { readForm, reply } from "./replies";

const codeSeconds = 60;

// The page an app sends people to. GET shows who is asking for what, and POST
// is the person signing in and pressing Allow. The password goes from the
// person to Accounts, and the app never sees it.
//
// Production splits this in two. Accounts would keep its own session, so that
// someone already signed in only presses Allow or skips the page: that is what
// single sign-on is. It would also protect this form against CSRF and framing.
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

  if (request.method !== "POST") {
    return request.headers.get("accept")?.includes("text/html")
      ? consentPage(client, scopes, params)
      : reply(200, {
          page: "Sign in, and allow or refuse",
          app: client.name,
          asksFor: scopes,
        });
  }
  return approve(world, client, scopes, params);
}

async function approve(
  world: World,
  client: Client,
  scopes: string[],
  params: URLSearchParams,
): Promise<Response> {
  const username = params.get("username") ?? "";
  const user = await findUserByPassword(
    world.users,
    username,
    params.get("password") ?? "",
  );
  check(
    world,
    "Accounts",
    user !== null,
    `Does this password match the hash stored for “${username}”?`,
  );
  if (!user) return reply(401, { error: "Wrong username or password" });

  const grantId = randomText().slice(0, 8);
  world.grants.set(grantId, {
    id: grantId,
    userId: user.id,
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
    redirectUri: params.get("redirect_uri") ?? "",
    resource: resourceFor(scopes, params),
    challenge: params.get("code_challenge"),
    nonce: params.get("nonce"),
    expiresAt: nowInSeconds(world) + codeSeconds,
    used: false,
  });
  return redirectBack(params.get("redirect_uri") ?? "", params, { code });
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

// Which server the token should work at (RFC 8707). A token for signing in and
// nothing else is for Accounts itself, at its UserInfo address.
function resourceFor(scopes: string[], params: URLSearchParams): string {
  return scopes.some((scope) => scope.startsWith("notes:"))
    ? (params.get("resource") ?? origins.notesApi)
    : origins.accounts;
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
