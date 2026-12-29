import { checkAccessToken } from "../auth/check-access-token";
import { clientHeader } from "../auth/clients";
import { origins } from "../origins";
import { send, type World } from "../world";
import { reply } from "./replies";

// The Summary service: called with someone's token, it has to call the Notes
// API in turn. Lesson 8 is about which token it should use for that.
export async function summaryService(
  world: World,
  request: Request,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  const notebookId = pathname.split("/")[2];
  if (!pathname.startsWith("/summaries/") || !notebookId) {
    return reply(404, { error: "Not found" });
  }
  const usersToken = request.headers
    .get("authorization")
    ?.replace("Bearer ", "");
  if (!usersToken) {
    return reply(
      401,
      { error: "No token" },
      { "WWW-Authenticate": 'Bearer realm="Summary service"' },
    );
  }
  const claims = await checkAccessToken(
    world,
    "Summary service",
    origins.summary,
    usersToken,
  );
  if (!claims) {
    return reply(
      401,
      { error: "Invalid token" },
      { "WWW-Authenticate": 'Bearer error="invalid_token"' },
    );
  }

  const token = await tokenForNotes(world, usersToken);
  if (!token) return reply(502, { error: "Accounts gave me no token" });
  const response = await send(
    world,
    "Summary service",
    "Notes API",
    new Request(`${origins.notesApi}/notebooks/${notebookId}/notes`, {
      headers: { authorization: `Bearer ${token}` },
    }),
  );
  if (!response.ok) {
    return reply(response.status, { error: "The Notes API refused" });
  }
  const { notes }: { notes: { text: string }[] } = await response.json();
  return reply(200, {
    summary: `${notes.length} notes. The latest: ${notes.at(-1)?.text}`,
  });
}

// The three choices, side by side.
async function tokenForNotes(
  world: World,
  usersToken: string,
): Promise<string | null> {
  const { summaryCallsNotesWith } = world.settings;
  // Pass it along. It only works if the token was good at both servers, and
  // then this service could do anything the person's app can.
  if (summaryCallsNotesWith === "the-users-token") return usersToken;

  const form: Record<string, string> =
    summaryCallsNotesWith === "its-own-token"
      ? // Its own name. The Notes API won't know which person this is for.
        { grant_type: "client_credentials" }
      : // Trade the person's token for one made for this one call.
        {
          grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
          subject_token: usersToken,
          subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
          resource: origins.notesApi,
          scope: "notes:read",
        };
  const response = await send(
    world,
    "Summary service",
    "Accounts",
    new Request(`${origins.accounts}/token`, {
      method: "POST",
      headers: clientHeader(world, "summary-service"),
      body: new URLSearchParams(form),
    }),
  );
  if (!response.ok) return null;
  const { access_token }: { access_token: string } = await response.json();
  return access_token;
}
