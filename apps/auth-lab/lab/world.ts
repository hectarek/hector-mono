import { randomText } from "./auth/crypto";
import type { Claims } from "./auth/jwt";
import { createSigningKey, type PublicJwk, type SigningKey } from "./auth/keys";
import { hashPassword } from "./auth/passwords";
import type { Tuple } from "./auth/relationships";
import type { LabEvent, NewEvent, Party } from "./events";
import { origins } from "./origins";

// Everything the demo servers know, in memory. There's no database: starting a
// flow builds a new world, so nothing you break carries over.

export type UserId = "maya" | "leo" | "priya";

export type User = { id: UserId; name: string; passwordHash: string };

// Someone at Accounts, from lesson 3 on. `id` is the `sub` in every token.
export type Account = User & { disabled: boolean };

// Someone at Fieldnotes, from lesson 5 on. Fieldnotes can't see Accounts'
// table, so it makes a record of its own at the first sign-in and finds it
// again by issuer and subject.
export type Member = { id: string; issuer: string; sub: string; name: string };

export type Notebook = {
  id: string;
  name: string;
  owner: string;
  team: string;
  // Teammates can read and add notes. Only the owner can delete them.
  teammates: string[];
  notes: { id: string; text: string }[];
};

export type Session = {
  // null until someone signs in: the sign-in page starts a session too.
  userId: string | null;
  expiresAt: number;
  // Lesson 4 on: a trip to Accounts this browser started and hasn't finished.
  pending?: PendingSignIn;
  // Lesson 4 on: what Fieldnotes got from Accounts. The browser never sees it.
  tokens?: ClientTokens;
};

export type PendingSignIn = { state: string; nonce: string; verifier: string };

export type ClientTokens = {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken: string | null;
  // Kept for one thing: showing Accounts who is signing out.
  idToken: string | null;
};

// An authorization code: a claim ticket, good once and for one minute.
type AuthorizationCode = {
  grantId: string;
  redirectUri: string;
  resource: string;
  challenge: string | null;
  nonce: string | null;
  expiresAt: number;
  used: boolean;
};

// What one sign-in gave one app. Codes and tokens all point back to it, so
// ending the grant can end everything that came from that sign-in. Signing in
// again makes a new one, which is why your phone stays signed in when you sign
// out on your laptop.
export type Grant = {
  id: string;
  userId: string;
  clientId: string;
  scopes: string[];
  revoked: boolean;
};

type RefreshToken = {
  grantId: string;
  resource: string;
  expiresAt: number;
  used: boolean;
};

// What Accounts remembers about an access token it issued.
export type AccessTokenRecord = {
  claims: Claims;
  grantId: string | null;
  revoked: boolean;
};

type Provider = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint: string;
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
  // The last page opened, as in an address bar.
  address: string;
  // Where the last answer said to go next, if it did.
  redirectedTo: string | null;
};

function createBrowser(party: Party): Browser {
  return { party, cookies: [], tokens: {}, address: "", redirectedTo: null };
}

// Mistakes a lesson turns on so you can watch what they let through. The code
// for each one sits next to the correct code, in an `if (world.mistakes.has(…))`.
type Mistake =
  | "skip-permission-check"
  | "keep-session-id"
  | "trust-token-header"
  | "skip-audience-check"
  | "skip-type-check"
  | "skip-pkce"
  | "skip-state-check"
  | "skip-nonce-check"
  | "match-redirect-by-prefix"
  | "believe-any-access-token"
  | "never-rotate-refresh-tokens";

// Choices that are all legitimate, which lessons switch between to compare.
type Settings = {
  // What Fieldnotes asks for, and which server it wants the token to work at.
  scope: string;
  resource: string;
  accessTokens: "jwt" | "opaque";
  introspectionCacheMinutes: number;
  // Whether Accounts remembers a browser it has signed in. On in lesson 5's
  // single sign-on flow and in lesson 11, and off elsewhere, so that every other
  // sign-in shows the whole trip.
  singleSignOn: boolean;
  summaryCallsNotesWith:
    | "its-own-token"
    | "the-users-token"
    | "an-exchanged-token";
  exchangeNamesTheActor: boolean;
  permissionsFrom: "code" | "relationships" | "openfga";
};

export type World = {
  // Fieldnotes' own users with passwords, in lessons 1 and 2.
  users: User[];
  // Accounts' users, who are the same people with the same passwords.
  accounts: Account[];
  // Fieldnotes' users once Accounts does the signing in.
  members: Member[];
  notebooks: Notebook[];

  // Fieldnotes' session table. The key is the SHA-256 of the session ID.
  sessions: Map<string, Session>;
  sessionSettings: { sameSite: "Lax" | "None"; checkOrigin: boolean };

  // Accounts' signing keys, newest first, and the secret it shares in lesson 3.
  signingKeys: SigningKey[];
  sharedSecret: string | null;
  // Each server's own copy of Accounts' public keys.
  cachedKeys: Partial<Record<Party, PublicJwk[]>>;

  // Accounts' addresses, once Fieldnotes has read them (lesson 5).
  provider: Provider | null;

  // What Accounts keeps for OAuth. Codes and tokens are filed under their
  // SHA-256, like session IDs, so the tables are useless to a thief.
  clientSecrets: Record<string, string>;
  codes: Map<string, AuthorizationCode>;
  grants: Map<string, Grant>;
  accountsSessions: Map<string, { accountId: UserId; expiresAt: number }>;
  // The scopes each person has allowed each app, so it asks only once.
  consents: Map<string, string[]>;
  refreshTokens: Map<string, RefreshToken>;
  accessTokens: Map<string, AccessTokenRecord>;
  // The Notes API's remembered introspection answers, by token hash.
  introspectionCache: Map<string, { claims: Claims; keepUntil: number }>;

  // Lesson 10: who is related to what, and the store on the OpenFGA server.
  tuples: Tuple[];
  openfga: { storeId: string; modelId: string } | null;

  browsers: Record<UserId, Browser>;
  attacker: Browser;

  settings: Settings;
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
  const users = await Promise.all(
    people.map(async ([id, name]) => ({
      id,
      name,
      passwordHash: await hashPassword(demoPasswords[id]),
    })),
  );
  return {
    users,
    accounts: users.map((user) => ({ ...user, disabled: false })),
    members: [],
    notebooks: createNotebooks(),
    sessions: new Map(),
    sessionSettings: { sameSite: "Lax", checkOrigin: true },
    signingKeys: [],
    sharedSecret: null,
    cachedKeys: {},
    // One secret for each server that calls Accounts as itself, made fresh.
    clientSecrets: {
      "fieldnotes-web": randomText(),
      "notes-api": randomText(),
      "summary-service": randomText(),
    },
    codes: new Map(),
    grants: new Map(),
    accountsSessions: new Map(),
    consents: new Map(),
    refreshTokens: new Map(),
    accessTokens: new Map(),
    introspectionCache: new Map(),
    tuples: [],
    openfga: null,
    provider: null,
    browsers: {
      maya: createBrowser("Maya's browser"),
      leo: createBrowser("Leo's browser"),
      priya: createBrowser("Priya's browser"),
    },
    attacker: createBrowser("Attacker"),
    settings: {
      scope: "notes:read",
      resource: origins.notesApi,
      accessTokens: "jwt",
      introspectionCacheMinutes: 0,
      singleSignOn: false,
      summaryCallsNotesWith: "an-exchanged-token",
      exchangeNamesTheActor: true,
      permissionsFrom: "code",
    },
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
      team: "shore",
      teammates: ["leo"],
      notes: [
        { id: "1", text: "Three ochre stars under the north ledge." },
        { id: "2", text: "Low tide at 6:42, wind from the west." },
      ],
    },
  ];
}

// Lessons after the third start here: one key pair, ready to sign.
export async function giveAccountsAKey(world: World): Promise<void> {
  world.sharedSecret = null;
  world.signingKeys = [await createSigningKey("key-1")];
}

export function now(world: World): number {
  return Date.now() + world.minutesPassed * 60_000;
}

export function nowInSeconds(world: World): number {
  return Math.floor(now(world) / 1000);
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
