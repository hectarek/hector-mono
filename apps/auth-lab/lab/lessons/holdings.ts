import type { Holding } from "../events";
import { nowInSeconds, type World } from "../world";

// Shared pieces of the "who holds what" panel. Each lesson picks the ones that
// matter to it.

export function browserHoldings(world: World): Holding[] {
  return [...Object.values(world.browsers), world.attacker].flatMap(
    ({ party, cookies, tokens }) => [
      ...cookies.map(({ name, value, sameSite }) => ({
        party,
        name: `Cookie ${name} (SameSite=${sameSite})`,
        value,
      })),
      ...Object.entries(tokens).map(([name, value]) => ({
        party,
        name,
        value,
      })),
    ],
  );
}

export function noteHoldings(
  world: World,
  party: "Fieldnotes" | "Notes API",
): Holding[] {
  return world.notebooks.map(({ name, notes }) => ({
    party,
    name: `Notes in “${name}”`,
    value: notes.map(({ id, text }) => `${id}. ${text}`).join("\n"),
  }));
}

// What Fieldnotes keeps for each browser once Accounts does the signing in.
export function clientSessionHoldings(world: World): Holding[] {
  const members = world.members.map(({ id, issuer, sub, name }) => ({
    party: "Fieldnotes" as const,
    name: `User ${id}`,
    value: `${name}, who is “${sub}” at ${issuer}`,
  }));
  const sessions = [...world.sessions.values()].flatMap((session, index) => {
    const label = `Session ${index + 1}`;
    const { pending, tokens, userId } = session;
    if (!pending && !tokens) {
      return [
        {
          party: "Fieldnotes" as const,
          name: label,
          value: `Signed in as ${userId ?? "nobody"}`,
        },
      ];
    }
    return [
      {
        party: "Fieldnotes" as const,
        name: `${label} (${userId ?? "nobody signed in"})`,
        value: pending
          ? `Waiting for the browser to come back\nstate ${pending.state}\nverifier ${pending.verifier}\nnonce ${pending.nonce}`
          : [
              `access token ${tokens?.accessToken}`,
              `refresh token ${tokens?.refreshToken ?? "none"}`,
            ].join("\n"),
      },
    ];
  });
  return [...members, ...sessions];
}

// Accounts' tables. Codes and tokens are filed under hashes, so what shows
// here is what each one stands for.
export function accountsHoldings(world: World): Holding[] {
  const party = "Accounts" as const;
  const inUse = (used: boolean) => (used ? "used" : "not used yet");
  return [
    ...[...world.accountsSessions.values()].map(({ accountId }) => ({
      party,
      name: "Session at Accounts",
      value: `Signed in as ${accountId}`,
    })),
    ...[...world.grants.values()].map((grant) => ({
      party,
      name: `Grant ${grant.id}`,
      value: `${grant.userId} allowed ${grant.clientId}: ${grant.scopes.join(" ")}\n${grant.revoked ? "REVOKED" : "stands"}`,
    })),
    ...[...world.codes].map(([hash, code]) => ({
      party,
      name: `Code ${hash.slice(0, 6)}`,
      value: `for grant ${code.grantId}, ${inUse(code.used)}\nchallenge ${code.challenge ?? "none"}`,
    })),
    ...[...world.refreshTokens].map(([hash, token]) => ({
      party,
      name: `Refresh token ${hash.slice(0, 6)}`,
      value: `for grant ${token.grantId}, ${inUse(token.used)}`,
    })),
  ];
}

export function accessTokenHoldings(world: World): Holding[] {
  return [...world.accessTokens].map(([hash, { claims, revoked }]) => ({
    party: "Accounts" as const,
    name: `Access token ${hash.slice(0, 6)}`,
    value: `${claims.sub}, for ${claims.aud}\n${revoked ? "REVOKED" : claims.exp > nowInSeconds(world) ? "live" : "expired"}`,
  }));
}
