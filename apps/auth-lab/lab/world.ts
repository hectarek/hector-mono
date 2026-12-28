import type { PublicJwk, SigningKey } from "./auth/keys";
import { hashPassword } from "./auth/passwords";
import type { LabEvent, NewEvent, Party } from "./events";

// Everything the demo servers know, in memory. There's no database: starting a
// flow builds a new world, so nothing you break carries over.

export type UserId = "maya" | "leo" | "priya";

export type User = { id: UserId; name: string; passwordHash: string };

export type Notebook = {
  id: string;
  name: string;
  owner: string;
  // Teammates can read and add notes. Only the owner can delete them.
  teammates: string[];
  notes: { id: string; text: string }[];
};

export type Session = {
  // null until someone signs in: the sign-in page starts a session too.
  userId: UserId | null;
  expiresAt: number;
};

type Cookie = {
  name: string;
  value: string;
  host: string;
  sameSite: string;
};

export type Browser = {
  party: Party;
  cookies: Cookie[];
  // Tokens the person's app was handed, by name. Used from lesson 3 on.
  tokens: Record<string, string>;
};

function createBrowser(party: Party): Browser {
  return { party, cookies: [], tokens: {} };
}

// Mistakes a lesson turns on so you can watch what they let through. The code
// for each one sits next to the correct code, in an `if (world.mistakes.has(…))`.
type Mistake =
  | "skip-permission-check"
  | "keep-session-id"
  | "trust-token-header"
  | "skip-audience-check";

export type World = {
  users: User[];
  notebooks: Notebook[];

  // Fieldnotes' session table. The key is the SHA-256 of the session ID.
  sessions: Map<string, Session>;
  sessionSettings: { sameSite: "Lax" | "None"; checkOrigin: boolean };

  // Accounts' signing keys, newest first, and the secret it shares in lesson 3.
  signingKeys: SigningKey[];
  sharedSecret: string | null;
  // The Notes API's copy of Accounts' public keys.
  cachedKeys: PublicJwk[];

  browsers: Record<UserId, Browser>;
  attacker: Browser;

  mistakes: Set<Mistake>;
  events: LabEvent[];
  // Moves the servers' clock, so you can see an expiry without waiting for it.
  minutesPassed: number;
  // How a request reaches a server: over HTTP in the app, directly in tests.
  network: (request: Request) => Promise<Response>;
};

// These passwords belong to made-up people and open nothing but this demo. Leo
// and Priya share a common one on purpose, for lesson 1's leaked table.
export const demoPasswords: Record<UserId, string> = {
  maya: "wading-birds-at-low-tide",
  leo: "sunshine1",
  priya: "sunshine1",
};

export async function createWorld(network: World["network"]): Promise<World> {
  const people: [UserId, string][] = [
    ["maya", "Maya"],
    ["leo", "Leo"],
    ["priya", "Priya"],
  ];
  return {
    users: await Promise.all(
      people.map(async ([id, name]) => ({
        id,
        name,
        passwordHash: await hashPassword(demoPasswords[id]),
      })),
    ),
    notebooks: createNotebooks(),
    sessions: new Map(),
    sessionSettings: { sameSite: "Lax", checkOrigin: true },
    signingKeys: [],
    sharedSecret: null,
    cachedKeys: [],
    browsers: {
      maya: createBrowser("Maya's browser"),
      leo: createBrowser("Leo's browser"),
      priya: createBrowser("Priya's browser"),
    },
    attacker: createBrowser("Attacker"),
    mistakes: new Set(),
    events: [],
    minutesPassed: 0,
    network,
  };
}

export function createNotebooks(): Notebook[] {
  return [
    {
      id: "tide-pools",
      name: "Tide pools",
      owner: "maya",
      teammates: ["leo"],
      notes: [
        { id: "1", text: "Three ochre stars under the north ledge." },
        { id: "2", text: "Low tide at 6:42, wind from the west." },
      ],
    },
  ];
}

export function now(world: World): number {
  return Date.now() + world.minutesPassed * 60_000;
}

function record(world: World, event: NewEvent): void {
  world.events.push({ id: world.events.length, ...event });
}

export function recordWork(
  world: World,
  by: Party,
  text: string,
  detail?: string,
): void {
  record(world, { type: "work", by, text, detail });
}

// Records a decision and hands it back, so a server can write
// `if (!check(world, "Notes API", token.aud === me, "…")) return refuse()`.
export function check(
  world: World,
  by: Party,
  passed: boolean,
  text: string,
): boolean {
  record(world, { type: "check", by, passed, text });
  return passed;
}

// Sends a request and records both halves of it. Browsers and servers both use
// this, so a server calling another server shows up in the lesson too.
export async function send(
  world: World,
  from: Party,
  to: Party,
  request: Request,
): Promise<Response> {
  record(world, {
    type: "request",
    from,
    to,
    method: request.method,
    url: request.url,
    headers: [...request.headers],
    body: await request.clone().text(),
  });
  const response = await world.network(request);
  record(world, {
    type: "response",
    from: to,
    to: from,
    status: response.status,
    // Dates and lengths are in every answer and teach nothing here.
    headers: [...response.headers].filter(
      ([name]) => name !== "date" && name !== "content-length",
    ),
    body: await response.clone().text(),
  });
  return response;
}
