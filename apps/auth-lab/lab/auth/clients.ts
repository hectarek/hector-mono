import { origins } from "../origins";
import type { World } from "../world";
import { sha256 } from "./crypto";
import type { Claims } from "./jwt";

// The apps and services Accounts knows. "Client" is OAuth's word for any
// program that asks it for a token. Someone registers each one in advance, and
// Accounts refuses whatever isn't written down here.

export type Client = {
  id: string;
  name: string;
  // Confidential: it runs on a server and can keep a secret. Public: it runs
  // on people's own devices, where anyone can read whatever is built into it.
  confidential: boolean;
  // Where Accounts may send people back to, spelled out in full.
  redirectUris: string[];
  // The same, for coming back after signing out.
  postLogoutRedirectUris?: string[];
  scopes: string[];
  grantTypes: string[];
  // Services only: its own address, which is the `aud` of tokens meant for it.
  address?: string;
  // May it ask whether someone else's token is still good?
  mayIntrospect?: boolean;
  // May it swap a person's token for one that works somewhere else?
  mayExchange?: { audience: string; scopes: string[] };
};

const tokenExchange = "urn:ietf:params:oauth:grant-type:token-exchange";

const clients: Client[] = [
  {
    id: "fieldnotes-web",
    name: "Fieldnotes",
    confidential: true,
    redirectUris: [`${origins.fieldnotes}/callback`],
    postLogoutRedirectUris: [`${origins.fieldnotes}/signed-out`],
    scopes: [
      "openid",
      "profile",
      "offline_access",
      "notes:read",
      "notes:write",
    ],
    grantTypes: ["authorization_code", "refresh_token"],
  },
  {
    // Fieldnotes without a server of its own: a phone app, or a page that does
    // everything in the browser.
    id: "fieldnotes-app",
    name: "Fieldnotes app",
    confidential: false,
    redirectUris: [`${origins.fieldnotes}/app-callback`],
    scopes: [
      "openid",
      "profile",
      "offline_access",
      "notes:read",
      "notes:write",
    ],
    grantTypes: ["authorization_code", "refresh_token"],
  },
  {
    // Someone else's app, registered like any other. Lesson 5 is about why
    // that has to be safe.
    id: "tide-quiz",
    name: "Tide Quiz",
    confidential: false,
    redirectUris: [`${origins.attacker}/callback`],
    scopes: ["openid", "profile"],
    grantTypes: ["authorization_code"],
  },
  {
    id: "summary-service",
    name: "Summary service",
    confidential: true,
    redirectUris: [],
    scopes: ["notes:read"],
    grantTypes: ["client_credentials", tokenExchange],
    address: origins.summary,
    mayExchange: { audience: origins.notesApi, scopes: ["notes:read"] },
  },
  {
    id: "notes-api",
    name: "Notes API",
    confidential: true,
    redirectUris: [],
    scopes: [],
    grantTypes: [],
    address: origins.notesApi,
    mayIntrospect: true,
  },
];

export function findClient(id: string | null): Client | null {
  return clients.find((client) => client.id === id) ?? null;
}

// The app an ID token was issued to.
export const clientOf = ({ aud }: Claims) => findClient(aud);

// Accounts makes tokens only for servers it knows. A token for any address an
// app cares to name would carry Accounts' signature to a server nobody vetted.
export function isRegisteredServer(address: string): boolean {
  return clients.some((client) => client.address === address);
}

// How a server says which client it is: its ID and secret, in the same Basic
// header a person used in lesson 1 (RFC 6749 §2.3.1). A public client can only
// say its name, so its requests have to be safe without this.
export async function authenticateClient(
  world: World,
  request: Request,
  form: URLSearchParams,
): Promise<Client | null> {
  const authorization = request.headers.get("authorization");
  if (!authorization) {
    const client = findClient(form.get("client_id"));
    return client?.confidential ? null : client;
  }
  // OAuth has both halves URL-encoded before they're joined, which plain Basic
  // doesn't. A certified library sends "fieldnotes%2Dweb", so skipping this
  // works with your own client and fails with everyone else's.
  const [id = "", secret = ""] = atob(authorization.replace("Basic ", ""))
    .split(":")
    .map((part) => decodeURIComponent(part.replaceAll("+", " ")));
  const stored = world.clientSecrets[id];
  // Comparing hashes takes the same time wherever the first difference is, so
  // the timing says nothing about how much of a guess was right. Production
  // would also store only the hash.
  return stored && (await sha256(secret)) === (await sha256(stored))
    ? findClient(id)
    : null;
}

export function clientHeader(world: World, clientId: string) {
  const secret = world.clientSecrets[clientId] ?? "";
  return { authorization: `Basic ${btoa(`${clientId}:${secret}`)}` };
}
