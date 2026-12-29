import { sha256 } from "../auth/crypto";
import { findUserByPassword } from "../auth/passwords";
import {
  clearedSessionCookie,
  endSession,
  findSession,
  readSessionCookie,
  sessionCookie,
  startSession,
} from "../auth/sessions";
import { origins } from "../origins";
import { check, createNotebooks, type World } from "../world";
import {
  beginLogIn,
  callWithSession,
  finishLogIn,
  giveUpTokens,
  signInWithToken,
  signOutAddress,
} from "./fieldnotes-client";
import { answerNotebookRequest } from "./notebooks";
import { homePage, resultPage, wholeRequestPage } from "./pages";
import { readForm, reply } from "./replies";
import { setUpWholeRequest } from "./whole-request";

// Fieldnotes, the web app. In lessons 1 and 2 it's the only server, and keeps
// its own passwords.
export async function fieldnotes(
  world: World,
  request: Request,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/")
    return homePage(world, await whoHasSession(world, request));
  if (pathname === "/whole-request") {
    await setUpWholeRequest(world);
    return wholeRequestPage(world);
  }

  const eventsBefore = world.events.length;
  const response = await answer(world, request, pathname);
  // Lesson 2 also runs in your own browser, which asks for a page, not JSON.
  return request.headers.get("accept")?.includes("text/html")
    ? resultPage(world, response, world.events.slice(eventsBefore))
    : response;
}

function answer(
  world: World,
  request: Request,
  pathname: string,
): Response | Promise<Response> {
  if (!cameFromOurOwnPage(world, request)) {
    return reply(403, { error: "This request came from another site" });
  }
  if (pathname === "/sign-in") {
    return request.method === "POST"
      ? signIn(world, request)
      : showSignIn(world);
  }
  // Only as a POST. A GET would let a plain link sign people out.
  if (request.method === "POST" && pathname === "/sign-out") {
    return signOut(world, request);
  }
  if (request.method === "POST" && pathname === "/sign-out-everywhere") {
    return signOut(world, request, { atAccountsToo: true });
  }
  if (pathname === "/signed-out") return reply(200, { signedOut: true });
  if (pathname.startsWith("/notebooks/")) return notebooks(world, request);

  // Lesson 4 on: Fieldnotes as an OAuth client.
  if (pathname === "/login") return beginLogIn(world);
  if (pathname === "/callback") return finishLogIn(world, request);
  if (pathname === "/sign-in-with-token")
    return signInWithToken(world, request);
  if (pathname.startsWith("/my-notes")) {
    const rest = pathname.slice("/my-notes".length);
    const url = `${origins.notesApi}/notebooks/tide-pools/notes${rest}`;
    return callWithSession(world, request, "Notes API", url);
  }
  if (pathname === "/my-profile") {
    const url = `${origins.accounts}/userinfo`;
    return callWithSession(world, request, "Accounts", url);
  }
  if (pathname === "/my-summary") {
    const url = `${origins.summary}/summaries/tide-pools`;
    return callWithSession(world, request, "Summary service", url);
  }
  return reply(404, { error: "Not found" });
}

async function notebooks(world: World, request: Request): Promise<Response> {
  // First: who is this?
  const authorization = request.headers.get("authorization");
  const userId = authorization
    ? await whoHasPassword(world, authorization)
    : await whoHasSession(world, request);

  if (!userId) {
    // 401: I don't know who you are. The name says "unauthorized", but it's
    // about authentication. HTTP requires a 401 to name a way to sign in, and
    // Basic is the only one here with a registered name. In your own browser
    // it would open a password box, so page requests go without it.
    const isPage = request.headers.get("accept")?.includes("text/html");
    return reply(
      401,
      { error: "Not signed in" },
      isPage ? {} : { "WWW-Authenticate": 'Basic realm="Fieldnotes"' },
    );
  }
  // Second: may they do it?
  return answerNotebookRequest(world, "Fieldnotes", request, userId);
}

// Lesson 1: HTTP's built-in scheme. The username and password come with every
// request, base64-encoded, which hides them from nobody.
async function whoHasPassword(
  world: World,
  authorization: string,
): Promise<string | null> {
  const [username = "", ...rest] = atob(
    authorization.replace("Basic ", ""),
  ).split(":");
  const user = await findUserByPassword(world.users, username, rest.join(":"));
  check(
    world,
    "Fieldnotes",
    user !== null,
    `Does this password match the hash stored for “${username}”?`,
  );
  return user?.id ?? null;
}

// Lesson 2: the cookie carries an ID, and the session table says whose it is.
async function whoHasSession(
  world: World,
  request: Request,
): Promise<string | null> {
  const id = readSessionCookie(request);
  if (
    !check(
      world,
      "Fieldnotes",
      id !== null,
      "Did the request bring a password or a session cookie?",
    )
  ) {
    return null;
  }
  const session = await findSession(world, id ?? "");
  const userId = session?.userId ?? null;
  check(
    world,
    "Fieldnotes",
    userId !== null,
    "Is there a live, signed-in session for this ID?",
  );
  return userId;
}

// Cookies arrive whichever site caused the request, so a cookie alone doesn't
// say the person meant it. The Origin header says which site's page sent it.
function cameFromOurOwnPage(world: World, request: Request): boolean {
  // Reading is safe to allow: another site can cause the request but can't see
  // the answer. That only holds while no GET changes anything.
  if (request.method === "GET" || !world.sessionSettings.checkOrigin) {
    return true;
  }
  const origin = request.headers.get("origin");
  return check(
    world,
    "Fieldnotes",
    origin === origins.fieldnotes,
    `Did our own page send this? Origin is ${origin ?? "missing"}`,
  );
}

async function showSignIn(world: World): Promise<Response> {
  // Many apps start a session before anyone signs in, to hold a cart or a form.
  const { id } = await startSession(world, null);
  return reply(
    200,
    { page: "Sign-in form" },
    { "Set-Cookie": sessionCookie(world, id) },
  );
}

async function signIn(world: World, request: Request): Promise<Response> {
  const form = await readForm(request);
  applyDemoSettings(world, form);
  const username = form.get("username") ?? "";
  const user = await findUserByPassword(
    world.users,
    username,
    form.get("password") ?? "",
  );
  check(
    world,
    "Fieldnotes",
    user !== null,
    `Does this password match the hash stored for “${username}”?`,
  );
  // One message for both cases: saying which part was wrong would tell a
  // stranger which usernames exist.
  if (!user) return reply(401, { error: "Wrong username or password" });

  const oldId = readSessionCookie(request);
  if (oldId && world.mistakes.has("keep-session-id")) {
    // The mistake: sign the existing session in. If someone else chose that
    // ID, they are now signed in too.
    const session = world.sessions.get(await sha256(oldId));
    if (session) {
      session.userId = user.id;
      return reply(200, { signedInAs: user.id });
    }
  }
  // Correct: whatever ID the browser came with, throw it away and make a new
  // one. OWASP says to do this at every change of privilege.
  if (oldId) await endSession(world, oldId);
  const { id } = await startSession(world, user.id);
  return reply(
    200,
    { signedInAs: user.id },
    { "Set-Cookie": sessionCookie(world, id) },
  );
}

async function signOut(
  world: World,
  request: Request,
  { atAccountsToo = false } = {},
): Promise<Response> {
  const id = readSessionCookie(request);
  // Deleting the row is what signs you out. Clearing the cookie only tidies up
  // this browser, and does nothing about a copy.
  const session = id ? await findSession(world, id) : null;
  if (id) await endSession(world, id);
  if (session) await giveUpTokens(world, session);
  // Lesson 5: Accounts has a session of its own, and only the browser can take
  // its cookie there. So this goes on with a redirect.
  const idToken = session?.tokens?.idToken;
  if (atAccountsToo && idToken) {
    return new Response(null, {
      status: 303,
      headers: {
        location: signOutAddress(world, idToken),
        "set-cookie": clearedSessionCookie,
      },
    });
  }
  return reply(
    200,
    { signedOut: true },
    { "Set-Cookie": clearedSessionCookie },
  );
}

// Only for this demo: the sign-in form on Fieldnotes' home page lets you pick
// the protections, so you can try the forged request with and without them.
function applyDemoSettings(world: World, form: URLSearchParams): void {
  const sameSite = form.get("demo-same-site");
  if (sameSite !== "Lax" && sameSite !== "None") return;
  world.sessionSettings = {
    sameSite,
    checkOrigin: form.get("demo-check-origin") === "on",
  };
  world.notebooks = createNotebooks();
}
