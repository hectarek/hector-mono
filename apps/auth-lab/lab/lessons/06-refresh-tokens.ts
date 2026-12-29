import type { Lesson } from "../lesson";
import {
  type Browser,
  giveAccountsAKey,
  recordWork,
  type World,
} from "../world";
import {
  accountsHoldings,
  browserHoldings,
  clientSessionHoldings,
} from "./holdings";
import {
  callApi,
  callFieldnotes,
  logIn,
  logInToApp,
  refreshApp,
  refreshTokenName,
} from "./oauth-steps";

function wait(world: World, minutes: number, text: string): void {
  world.minutesPassed += minutes;
  recordWork(world, "Accounts", text);
}

// Maya uses the Fieldnotes app that has no server, so her own device holds the
// tokens and there's something to copy.
async function signMayaInToTheApp(world: World): Promise<void> {
  const { maya } = world.browsers;
  await logInToApp(world, maya, maya, {
    clientId: "fieldnotes-app",
    userId: "maya",
    scope: "offline_access notes:read",
  });
}

function copyRefreshToken(from: Browser, to: Browser): void {
  to.tokens[refreshTokenName] = from.tokens[refreshTokenName] ?? "";
}

export const refreshTokens: Lesson = {
  id: "refresh-tokens",
  title: "Staying signed in",
  summary:
    "Short-lived access without asking for the password every five minutes",
  problem: [
    "Lesson 3 ended with a rule: a leaked access token works until it expires, so make that soon. Accounts gives them five minutes. Nobody wants to sign in every five minutes.",
    "So the app gets a second token, the refresh token. It lives for weeks and works at one address only, Accounts, where it buys the next access token. Accounts looks it up every time, so it can say no.",
    "That makes the refresh token the valuable one. This lesson is about where to keep it, and how to notice when someone else has it.",
  ],
  terms: [
    {
      term: "Refresh token",
      meaning:
        "A long-lived secret that the app sends only to the authorization server, in exchange for a new access token.",
    },
    {
      term: "`offline_access`",
      meaning:
        "The scope an app asks for when it wants a refresh token: access while the person isn't there.",
    },
    {
      term: "Rotation",
      meaning:
        "Each refresh token works once. Using it returns the next one along with the access token.",
    },
    {
      term: "Token family",
      meaning:
        "Every token that goes back to one approval. In this lab they share a grant, and end together.",
    },
    {
      term: "Backend for frontend",
      meaning:
        "The web app's own server keeps the tokens and calls the APIs. The browser has only a session cookie.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Stay signed in",
      intro:
        "Fieldnotes on the web, with a server that keeps the tokens. The lab moves the clock so you don't have to wait.",
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.settings.scope = "openid offline_access notes:read";
      },
      steps: [
        {
          title: "Maya signs in",
          before:
            "The four requests you know, with `offline_access` in the scope.",
          after:
            "Look at the panel. Fieldnotes holds an access token and a refresh token, and Maya's browser holds a cookie. In the token answer, only the access token is a JWT. A refresh token is for Accounts alone, so there's nothing in it for anyone else to read.",
          code: { file: "auth/issue-tokens.ts", name: "issueRefreshToken" },
          run: (world) => logIn(world, world.browsers.maya, "maya"),
        },
        {
          title: "Six minutes later, she opens her notes",
          before: "The access token has expired. The session hasn't.",
          after:
            "Fieldnotes saw that its token was too old, traded the refresh token for a new pair, and carried on. Maya saw her notes. Accounts marked the first refresh token as used, and Fieldnotes stored the second.",
          code: {
            file: "servers/fieldnotes-client.ts",
            name: "freshAccessToken",
          },
          run: async (world) => {
            wait(world, 6, "Six minutes went by");
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
        {
          title: "And again",
          before: "Another six minutes.",
          after:
            "A chain: each refresh token bought the next, and only the newest works. Every link was a chance for Accounts to refuse, so five minutes is also how fast a decision at Accounts takes effect.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            wait(world, 6, "Six more minutes went by");
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
        {
          title: "The next day",
          before:
            "The refresh token is good for thirty days. The session at Fieldnotes lasts an hour.",
          after:
            "She has to sign in again. Two clocks are running: how long Fieldnotes trusts this browser, and how long Accounts trusts Fieldnotes. An app with “remember me” makes the first one longer. The refresh token doesn't do that.",
          code: { file: "auth/sessions.ts", name: "findSession" },
          run: async (world) => {
            wait(world, 24 * 60, "A day went by");
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
      ],
      takeaway:
        "The access token is short so that a leak ends soon. The refresh token is long so that people aren't bothered, and it only ever goes to the one server that can check on it.",
    },
    {
      id: "reused-token",
      title: "Use a stolen refresh token",
      intro:
        "Now the app without a server. Its refresh token is on Maya's device, and it has no client secret to go with it. The attacker has copied the token and uses it first.",
      question: {
        ask: "The attacker refreshes, and later Maya's app refreshes with the same token. Who ends up cut off?",
        options: [
          "Only the attacker",
          "Only Maya: her token was already used",
          "Both of them",
        ],
        answer: 2,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await signMayaInToTheApp(world);
        copyRefreshToken(world.browsers.maya, world.attacker);
      },
      steps: [
        {
          title: "The attacker refreshes first",
          before: "Same token, same client ID. Accounts sees nothing odd.",
          after:
            "The attacker has a fresh pair and reads Maya's notes. So far rotation has stopped nothing.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            await refreshApp(world, world.attacker);
            await callApi(world, world.attacker);
          },
        },
        {
          title: "Maya's app refreshes",
          before: "Minutes later, her app does what it always does.",
          after:
            "Her token has been used, and an honest app never sends one twice. Accounts now knows there are two copies. It can't tell which caller is which, so it revoked the grant, and everything under it.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: (world) => refreshApp(world, world.browsers.maya),
        },
        {
          title: "The attacker tries to go on",
          before: "They have the newest refresh token, never used.",
          after:
            "It died with the grant. The access token they already had still works for the rest of its five minutes, because the Notes API doesn't ask. Maya signs in again and gets a new grant, and the attacker can't.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            await refreshApp(world, world.attacker);
            await callApi(world, world.attacker);
          },
        },
      ],
      takeaway:
        "Rotation doesn't prevent theft. It turns the theft into something Accounts can see, as soon as both sides have refreshed.",
    },
    {
      id: "no-rotation",
      title: "Never change the refresh token",
      intro:
        "The same theft, at an Accounts whose refresh tokens stay the same until they expire.",
      question: {
        ask: "The attacker and Maya's app both use the token all week. What gives the attacker away?",
        options: [
          "Two refreshes close together",
          "Nothing in the protocol",
          "The client ID",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await signMayaInToTheApp(world);
        copyRefreshToken(world.browsers.maya, world.attacker);
        world.mistakes.add("never-rotate-refresh-tokens");
      },
      steps: [
        {
          title: "Both refresh",
          before: "One after the other, with the same token.",
          after: "Both work. To Accounts this is one busy app.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            await refreshApp(world, world.attacker);
            await refreshApp(world, world.browsers.maya);
          },
        },
        {
          title: "A week later, both refresh again",
          before: "Nothing has changed.",
          after:
            "This goes on for thirty days, unless Maya happens to revoke the app.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            wait(world, 7 * 24 * 60, "A week went by");
            await refreshApp(world, world.attacker);
            await refreshApp(world, world.browsers.maya);
          },
        },
        {
          title: "Turn rotation on",
          before: "Both refresh once more.",
          after:
            "The first one through uses the token up, and the second one trips the alarm.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            world.mistakes.clear();
            await refreshApp(world, world.attacker);
            await refreshApp(world, world.browsers.maya);
          },
        },
      ],
      takeaway:
        "RFC 9700 requires one of two things for public clients: rotate, or tie the token to a key on the device so that a copy is useless (DPoP or mutual TLS). A confidential client has its secret as a second lock.",
    },
    {
      id: "injected-script",
      title: "Run a script in the page",
      intro:
        "The attacker gets a script into a page Maya has open, through a careless comment box or a poisoned package. First in the app that keeps its tokens in `localStorage`, then in Fieldnotes on the web.",
      question: {
        ask: "Fieldnotes on the web keeps no tokens in the browser, and its cookie is `HttpOnly`. What can the script do there?",
        options: [
          "Nothing",
          "Read the cookie and use it elsewhere",
          "Make requests as Maya while the page is open, and take nothing away",
        ],
        answer: 2,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.settings.scope = "openid offline_access notes:read";
        await logIn(world, world.browsers.maya, "maya");
        await signMayaInToTheApp(world);
      },
      steps: [
        {
          title: "In the app that keeps tokens in the page",
          before:
            "The script reads `localStorage`, as any script on that page may, and sends off what it finds. Ten minutes later the attacker uses it.",
          after:
            "Maya has closed the tab, and the attacker still gets new access tokens on their own computer.",
          code: { file: "lessons/oauth-steps.ts", name: "logInToApp" },
          run: async (world) => {
            copyRefreshToken(world.browsers.maya, world.attacker);
            recordWork(
              world,
              "Maya's browser",
              "A script read the refresh token and sent it to the attacker",
            );
            wait(world, 10, "Ten minutes went by");
            await refreshApp(world, world.attacker);
            await callApi(world, world.attacker);
          },
        },
        {
          title: "In Fieldnotes on the web",
          before:
            "`document.cookie` shows nothing, and there's no token to find. So the script asks Fieldnotes for Maya's notes, from her own browser.",
          after:
            "It works: the browser attached her cookie. A script in the page can do what the page can do, and no way of storing tokens changes that.",
          code: { file: "auth/sessions.ts", name: "sessionCookie" },
          run: async (world) => {
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
        {
          title: "Maya closes the tab",
          before: "The attacker tries from their own computer.",
          after:
            "They have nothing to send. The script had to work while Maya's page was open, and left with only what it had read by then.",
          code: {
            file: "servers/fieldnotes-client.ts",
            name: "callWithSession",
          },
          run: async (world) => {
            await callFieldnotes(world, world.attacker, "/my-notes");
          },
        },
      ],
      takeaway:
        "Keeping tokens on the server doesn't make an injected script harmless. It keeps the damage to one page, for as long as it's open. Preventing the script is still the first job.",
    },
  ],
  compare: [
    {
      title: "Where a web app keeps its tokens",
      columns: ["Place", "What a script in the page gets", "Choose it when"],
      rows: [
        [
          "On your own server, behind a session cookie",
          "Requests while the page is open",
          "By default, whenever your app has a server",
        ],
        [
          "In the page's memory",
          "The access token, until the tab closes. A careful script can also start a sign-in of its own",
          "There's really no server, and the data can stand the risk",
        ],
        [
          "`localStorage`",
          "Every token, to use anywhere for as long as they last",
          "Avoid it",
        ],
        [
          "A phone's keychain",
          "Not reachable by other apps",
          "Native apps, with rotation",
        ],
      ],
    },
    {
      title: "How long should things last",
      columns: ["", "Typical", "What it decides"],
      rows: [
        [
          "Access token",
          "5 to 60 minutes",
          "How long a leak, or a decision to cut someone off, takes to play out",
        ],
        [
          "Refresh token",
          "Days to months, ending sooner when unused",
          "How long the app can work without the person",
        ],
        [
          "Session",
          "An hour of idling for a bank, months for a chat app",
          "How long this browser is trusted",
        ],
      ],
    },
  ],
  production: [
    "Only one refresh at a time for each session. Two tabs that refresh together send the same token twice, which looks like theft and signs the person out. Some providers accept the old token for a few seconds more for this reason.",
    "Refresh tokens encrypted where they're stored. Fieldnotes' server has to use them, so hashing them, as Accounts does, isn't possible there.",
    "Refresh tokens that end when they haven't been used for a while. Here they last thirty days from when each is issued.",
    "For public clients, DPoP (RFC 9449) ties each token to a key that never leaves the device, so a copied token is useless by itself.",
  ],
  sources: [
    {
      label: "RFC 9700 §4.14",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-4.14",
      about: "Rotation, reuse, and when refresh tokens should end",
    },
    {
      label: "RFC 6749 §6",
      url: "https://www.rfc-editor.org/rfc/rfc6749#section-6",
      about: "The refresh request",
    },
    {
      label: "OAuth 2.0 for Browser-Based Applications (draft)",
      url: "https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps",
      about: "Backend for frontend, and what a script in the page can do",
    },
    {
      label: "OpenID Connect Core §11",
      url: "https://openid.net/specs/openid-connect-core-1_0.html#OfflineAccess",
      about: "`offline_access`",
    },
    {
      label: "RFC 9449",
      url: "https://www.rfc-editor.org/rfc/rfc9449",
      about: "DPoP",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...clientSessionHoldings(world),
    ...accountsHoldings(world),
  ],
};
