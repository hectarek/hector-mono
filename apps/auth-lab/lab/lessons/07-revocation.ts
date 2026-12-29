import type { Lesson } from "../lesson";
import {
  type Browser,
  giveAccountsAKey,
  recordWork,
  type UserId,
  type World,
} from "../world";
import {
  accessTokenHoldings,
  accountsHoldings,
  browserHoldings,
} from "./holdings";
import {
  accessTokenName,
  callApi,
  forgetTokens,
  logInToApp,
  refreshApp,
  refreshTokenName,
  revokeToken,
} from "./oauth-steps";

const mayasCopy = "Copy of Maya's token";
const leosCopy = "Copy of Leo's token";

function signInToTheApp(world: World, userId: UserId): Promise<void> {
  const browser = world.browsers[userId];
  return logInToApp(world, browser, browser, {
    clientId: "fieldnotes-app",
    userId,
    scope: "offline_access notes:read",
  });
}

function wait(world: World, minutes: number, text: string): void {
  world.minutesPassed += minutes;
  recordWork(world, "Notes API", text);
}

async function signOutProperly(world: World, browser: Browser): Promise<void> {
  await revokeToken(world, browser, browser.tokens[refreshTokenName]);
  forgetTokens(browser);
}

export const revocation: Lesson = {
  id: "revocation",
  title: "Taking access back",
  summary: "Revocation, introspection, and how fast “no” travels",
  problem: [
    "Maya loses her laptop, or signs out, or leaves the team. Something should stop working. Which servers find out, and when?",
    "Accounts can write “revoked” in its own table at once. The Notes API never looks at that table. It checks a signature and an expiry, and both are still fine.",
    "There are two ways out: keep tokens so short that it hardly matters, or have the API ask. This lesson runs both next to each other.",
  ],
  terms: [
    {
      term: "Revocation",
      meaning:
        "Telling the authorization server that a token shouldn't work any more, or an administrator doing it.",
    },
    {
      term: "Introspection",
      meaning:
        "An API asking the authorization server: is this token good right now, and what does it allow?",
    },
    {
      term: "Self-contained token",
      meaning:
        "A JWT. The API can judge it alone, from what was true when it was signed.",
    },
    {
      term: "Opaque token",
      meaning:
        "A random string that means nothing without asking whoever issued it.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Revoke two kinds of token",
      intro:
        "Accounts gave Maya's app a JWT and Leo's app an opaque token. The attacker has a copy of each.",
      prepare: async (world) => {
        await giveAccountsAKey(world);
        const { maya, leo } = world.browsers;
        await signInToTheApp(world, "maya");
        world.settings.accessTokens = "opaque";
        await signInToTheApp(world, "leo");
        world.attacker.tokens[mayasCopy] = maya.tokens[accessTokenName] ?? "";
        world.attacker.tokens[leosCopy] = leo.tokens[accessTokenName] ?? "";
      },
      steps: [
        {
          title: "Maya's app calls the API with its JWT",
          before: "You've seen this since lesson 3.",
          after:
            "One fetch for the public key, and after that no call to Accounts, however many requests come in. The API's answer depends on nothing but the token and the clock.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            await callApi(world, world.browsers.maya);
          },
        },
        {
          title: "Leo's app calls it with an opaque token",
          before: "The API can't read this one. It has to ask.",
          after:
            "Accounts answered `active: true` with everything a JWT would have said. The API sent its own ID and secret with the question: anyone allowed to ask could use this address to find out which stolen tokens still work.",
          code: { file: "servers/accounts-tokens.ts", name: "introspect" },
          run: async (world) => {
            await callApi(world, world.browsers.leo);
          },
        },
        {
          title: "Both sign out",
          before:
            "Each app revokes its refresh token at Accounts, then deletes its copies.",
          after:
            "Both grants say REVOKED. Accounts did the same work for both, and the answer to a revocation is an empty 200, whether or not the token existed.",
          code: { file: "servers/accounts-tokens.ts", name: "revoke" },
          run: async (world) => {
            await signOutProperly(world, world.browsers.maya);
            await signOutProperly(world, world.browsers.leo);
          },
        },
        {
          title: "The attacker tries both copies",
          before: "Both tokens are revoked, and neither has expired.",
          after:
            "The JWT worked and the opaque token didn't. Accounts knew both were dead. Only one of these requests asked it.",
          code: { file: "servers/notes-api.ts", name: "notesApi" },
          run: async (world) => {
            const { attacker } = world;
            await callApi(world, attacker, attacker.tokens[mayasCopy]);
            await callApi(world, attacker, attacker.tokens[leosCopy]);
          },
        },
        {
          title: "Six minutes later",
          before: "The JWT again.",
          after:
            "Now it's over, because `exp` has passed. With JWTs, the lifetime you choose is the longest a revoked token goes on working.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            wait(world, 6, "Six minutes went by");
            const { attacker } = world;
            await callApi(world, attacker, attacker.tokens[mayasCopy]);
          },
        },
      ],
      takeaway:
        "Revoking is easy. What matters is who checks. A JWT saves a request on every call and pays for it with minutes of leftover access. Introspection is the reverse.",
    },
    {
      id: "cached-answer",
      title: "Remember the answer",
      intro:
        "Asking Accounts on every request is slow, so the Notes API now keeps each answer for two minutes.",
      question: {
        ask: "Leo's token is revoked right after the API asked about it. When does it stop working?",
        options: [
          "At once: opaque tokens can be revoked",
          "Within two minutes",
          "When the token expires",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.settings.accessTokens = "opaque";
        world.settings.introspectionCacheMinutes = 2;
        await signInToTheApp(world, "leo");
        world.attacker.tokens[leosCopy] =
          world.browsers.leo.tokens[accessTokenName] ?? "";
      },
      steps: [
        {
          title: "Leo calls the API",
          before: "It has no answer about this token yet.",
          after: "It asked, and kept what it heard.",
          code: { file: "servers/notes-api.ts", name: "askAccounts" },
          run: async (world) => {
            await callApi(world, world.browsers.leo);
          },
        },
        {
          title: "Leo signs out, and the attacker calls",
          before: "The grant is revoked before the attacker's request.",
          after:
            "It worked. The API gave an answer that was true a moment ago. A cache turns “is it good?” into “was it good recently?”, which is what a short JWT says too.",
          code: { file: "servers/notes-api.ts", name: "askAccounts" },
          run: async (world) => {
            await signOutProperly(world, world.browsers.leo);
            await callApi(
              world,
              world.attacker,
              world.attacker.tokens[leosCopy],
            );
          },
        },
        {
          title: "Three minutes later",
          before: "The remembered answer is too old to use.",
          after:
            "The API asked again and heard `active: false`. Nothing else came with it: Accounts doesn't say whether the token was revoked, expired or never existed.",
          code: { file: "servers/notes-api.ts", name: "askAccounts" },
          run: async (world) => {
            wait(world, 3, "Three minutes went by");
            await callApi(
              world,
              world.attacker,
              world.attacker.tokens[leosCopy],
            );
          },
        },
      ],
      takeaway:
        "Every copy of a decision has an age. When you add a cache, you're choosing how long a revoked token may live, so choose it on purpose.",
    },
    {
      id: "local-sign-out",
      title: "Sign out in the app only",
      intro:
        "Maya presses “Sign out”. The app deletes its tokens and shows the welcome page. It doesn't tell Accounts. The attacker copied her refresh token last week.",
      question: {
        ask: "What did signing out do about the attacker's copy?",
        options: [
          "Ended it",
          "Nothing",
          "Ended it once the access token runs out",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await signInToTheApp(world, "maya");
        world.attacker.tokens[refreshTokenName] =
          world.browsers.maya.tokens[refreshTokenName] ?? "";
      },
      steps: [
        {
          title: "Maya signs out",
          before: "The app clears its storage.",
          after:
            "It looks finished: her tokens are gone from the panel. The grant at Accounts still stands.",
          code: { file: "lessons/oauth-steps.ts", name: "forgetTokens" },
          run: async (world) => {
            forgetTokens(world.browsers.maya);
            recordWork(world, "Maya's browser", "Deleted its tokens");
          },
        },
        {
          title: "The attacker refreshes",
          before: "With the copied token.",
          after:
            "New tokens, and Maya's notes. Rotation doesn't help either, because Maya's app has nothing left to refresh with, so the alarm never goes off.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            await refreshApp(world, world.attacker);
            await callApi(world, world.attacker);
          },
        },
        {
          title: "Sign out properly",
          before:
            "Maya signs in again, the attacker copies the token again, and this time the app revokes it on the way out.",
          after:
            "The copy is worthless. Clearing your own storage is housekeeping, and revoking is the sign-out.",
          code: { file: "servers/accounts-tokens.ts", name: "revoke" },
          run: async (world) => {
            const { maya } = world.browsers;
            await signInToTheApp(world, "maya");
            world.attacker.tokens[refreshTokenName] =
              maya.tokens[refreshTokenName] ?? "";
            await signOutProperly(world, maya);
            await refreshApp(world, world.attacker);
          },
        },
      ],
      takeaway:
        "For each way of ending access, ask which server has to hear about it, and whether it does.",
    },
  ],
  compare: [
    {
      title: "JWT or opaque",
      columns: ["", "JWT, checked locally", "Opaque, introspected"],
      rows: [
        ["Cost of a request", "A signature check", "A call to Accounts"],
        ["If Accounts is down", "The API keeps working", "The API stops"],
        [
          "After revoking",
          "Works until it expires",
          "Stops at once, or when the cache does",
        ],
        ["What a holder can read in it", "Every claim", "Nothing"],
        [
          "Choose it when",
          "There are many APIs or many requests, and minutes of delay are acceptable",
          "The data is sensitive, or ending access has to be immediate",
        ],
      ],
    },
    {
      title: "Things that end access, and when they bite",
      columns: ["You do this", "What stops at once", "What goes on"],
      rows: [
        [
          "Delete the session at Fieldnotes",
          "That browser",
          "Tokens copied elsewhere",
        ],
        [
          "Revoke the grant at Accounts",
          "Refreshing and exchanging, and any API that introspects",
          "JWTs already issued, until `exp`",
        ],
        [
          "Take Leo off the team",
          "Whatever the API checks on each request",
          "Whatever was copied into a token, such as a role",
        ],
        [
          "Remove the signing key",
          "Every token it signed, for everyone, once APIs drop their copy of the key",
          "Sessions and refresh tokens, so apps fetch new tokens and carry on",
        ],
        [
          "Close the person's account at Accounts",
          "Signing in, refreshing, and any API that introspects",
          "JWTs already issued, until `exp`, and sessions at apps that aren't told",
        ],
      ],
    },
  ],
  production: [
    "Many systems mix the two: JWTs for ordinary calls, and introspection for the few that matter most, such as paying or deleting.",
    "A gateway at the edge can introspect an opaque token once and pass a short JWT inward, so clients never hold anything readable.",
    "Changing a password usually revokes every grant that person has. Revoking alone doesn't keep anyone out, since they can sign in again; closing the account does, in lesson 11.",
    "An API can also be told: Accounts publishes events such as “session revoked”, and APIs subscribe. OpenID's Shared Signals and CAEP standardize that.",
  ],
  sources: [
    {
      label: "RFC 7009",
      url: "https://www.rfc-editor.org/rfc/rfc7009",
      about: "Token revocation",
    },
    {
      label: "RFC 7662",
      url: "https://www.rfc-editor.org/rfc/rfc7662",
      about: "Introspection, and in §4 what caching an answer costs",
    },
    {
      label: "RFC 7009 §3",
      url: "https://www.rfc-editor.org/rfc/rfc7009#section-3",
      about: "Self-contained tokens against handles",
    },
    {
      label: "OpenID CAEP",
      url: "https://openid.net/specs/openid-caep-1_0-final.html",
      about: "Telling other servers that access changed",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...accountsHoldings(world),
    ...accessTokenHoldings(world),
    ...[...world.introspectionCache].map(([hash, { claims, keepUntil }]) => ({
      party: "Notes API" as const,
      name: `Remembered answer ${hash.slice(0, 6)}`,
      value: `active, ${claims.sub}, ${claims.scope}\nused until ${new Date(keepUntil).toLocaleTimeString("en-US", { timeStyle: "short" })}`,
    })),
  ],
};
