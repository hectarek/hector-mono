import { checkAccessToken } from "../auth/check-access-token";
import { clientHeader } from "../auth/clients";
import { sha256 } from "../auth/crypto";
import { type Claims, decodeToken } from "../auth/jwt";
import { origins } from "../origins";
import { check, now, recordWork, send, type World } from "../world";
import { answerNotebookRequest, readAction } from "./notebooks";
import { reply } from "./replies";

// The Notes API holds no passwords and no sessions. It trusts a token because
// of who signed it, or because Accounts says it's good.
export async function notesApi(
  world: World,
  request: Request,
): Promise<Response> {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return reply(
      401,
      { error: "No token" },
      { "WWW-Authenticate": 'Bearer realm="Notes API"' },
    );
  }
  // Lesson 7 mixes both kinds. A token it can't read, it has to ask about.
  const isOpaque =
    world.settings.accessTokens === "opaque" && !decodeToken(token);
  const claims = isOpaque
    ? await askAccounts(world, token)
    : await checkAccessToken(world, "Notes API", origins.notesApi, token);
  if (!claims) {
    // The caller learns that the token is bad, not which check it failed.
    // (The lesson page shows you the checks.)
    return reply(
      401,
      { error: "Invalid token" },
      { "WWW-Authenticate": 'Bearer error="invalid_token"' },
    );
  }

  // The scope is what the person let this app do. What the person themselves
  // may do is a separate question, asked next. Both have to say yes.
  const needed = readAction(request) === "read" ? "notes:read" : "notes:write";
  if (
    !check(
      world,
      "Notes API",
      claims.scope?.split(" ").includes(needed) ?? false,
      `Was the app given ${needed}? The token has “${claims.scope}”`,
    )
  ) {
    return reply(
      403,
      { error: `The token lacks ${needed}` },
      {
        "WWW-Authenticate": `Bearer error="insufficient_scope", scope="${needed}"`,
      },
    );
  }
  if (claims.act) {
    recordWork(
      world,
      "Notes API",
      `Audit log: ${claims.sub}'s access, used by ${claims.act.sub}`,
    );
  }
  return answerNotebookRequest(world, "Notes API", request, claims.sub);
}

// Introspection: a question to Accounts on every call, and an answer that's
// true today. A cache trades some of that truth for speed.
async function askAccounts(
  world: World,
  token: string,
): Promise<Claims | null> {
  const hash = await sha256(token);
  const { introspectionCacheMinutes } = world.settings;
  if (introspectionCacheMinutes > 0) {
    const cached = world.introspectionCache.get(hash);
    const usable = cached !== undefined && cached.keepUntil > now(world);
    check(world, "Notes API", usable, "Do I have a recent answer about this?");
    if (usable) return cached.claims;
  }
  const response = await send(
    world,
    "Notes API",
    "Accounts",
    new Request(`${origins.accounts}/introspect`, {
      method: "POST",
      headers: clientHeader(world, "notes-api"),
      body: new URLSearchParams({ token }),
    }),
  );
  const answer: Claims & { active: boolean } = await response.json();
  if (
    !check(world, "Notes API", answer.active, "Does Accounts say it's active?")
  ) {
    return null;
  }
  if (
    !check(
      world,
      "Notes API",
      answer.aud === origins.notesApi,
      `Is it meant for this API? aud is ${answer.aud}`,
    )
  ) {
    return null;
  }
  if (introspectionCacheMinutes > 0) {
    world.introspectionCache.set(hash, {
      claims: answer,
      // Never keep an answer past the token's own expiry (RFC 7662 §4).
      keepUntil: Math.min(
        now(world) + introspectionCacheMinutes * 60_000,
        answer.exp * 1000,
      ),
    });
  }
  return answer;
}
