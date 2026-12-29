import { now, type Session, type World } from "../world";
import { randomText, sha256 } from "./crypto";

// A server-side session. The browser holds a random ID that means nothing by
// itself; everything the ID stands for stays in the server's table.

const sessionMinutes = 60;
const cookieName = "fieldnotes_session";

export async function startSession(
  world: World,
  userId: string | null,
): Promise<{ id: string; session: Session }> {
  // 256 random bits. OWASP asks for at least 128 when you make your own.
  const id = randomText();
  // The table keeps a hash of the ID, so reading a leaked table doesn't let
  // anyone in. A fast hash is right here, unlike for passwords: nobody can
  // guess 256 random bits however many tries they get.
  const session: Session = {
    userId,
    expiresAt: now(world) + sessionMinutes * 60_000,
  };
  world.sessions.set(await sha256(id), session);
  return { id, session };
}

export async function findSession(
  world: World,
  id: string,
): Promise<Session | null> {
  const session = world.sessions.get(await sha256(id));
  return session && session.expiresAt > now(world) ? session : null;
}

export async function endSession(world: World, id: string): Promise<void> {
  world.sessions.delete(await sha256(id));
}

export function readSessionCookie(request: Request): string | null {
  return readCookie(request, cookieName);
}

export function readCookie(request: Request, name: string): string | null {
  const pairs = request.headers.get("cookie")?.split("; ") ?? [];
  const pair = pairs.find((item) => item.startsWith(`${name}=`));
  return pair?.slice(name.length + 1) ?? null;
}

export function sessionCookie(world: World, id: string): string {
  const { sameSite } = world.sessionSettings;
  return [
    `${cookieName}=${id}`,
    "Path=/",
    `Max-Age=${sessionMinutes * 60}`,
    // Scripts on the page can't read it, so injected script can't copy it out.
    "HttpOnly",
    // Lax: other sites' forms and fetches don't get to send it.
    `SameSite=${sameSite}`,
    // Secure means HTTPS only. Production always sets it, and names the cookie
    // __Host-… so no other subdomain can plant one. This demo runs on plain
    // HTTP, and not every browser makes an exception for localhost, so it's
    // only here when SameSite=None requires it.
    ...(sameSite === "None" ? ["Secure"] : []),
  ].join("; ");
}

export const clearedSessionCookie = `${cookieName}=; Path=/; Max-Age=0`;
