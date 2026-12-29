import { randomText, sha256 } from "../auth/crypto";
import { browse, followRedirect } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import { giveAccountsAKey, recordWork, type World } from "../world";
import {
  accountsHoldings,
  browserHoldings,
  clientSessionHoldings,
  noteHoldings,
} from "./holdings";
import {
  approve,
  askForTokens,
  callApi,
  callFieldnotes,
  finishWithCode,
  logIn,
  press,
  startLogIn,
  stopBeforeCallback,
} from "./oauth-steps";

const copiedCode = "Maya's code";
const attackersLink = "Link to send Maya";
const attackersVerifier = "PKCE verifier";

// Starts at the attacker's site, whatever it looks like: everything before the
// @ is a username.
const disguisedAddress = `${origins.fieldnotes}@127.0.0.1:4105/callback`;

// A real link to the real Accounts, for a real app. Only the address to send
// the code to is wrong, and the challenge is one the attacker can answer.
async function writeAttackersLink(world: World): Promise<string> {
  const verifier = randomText();
  world.attacker.tokens[attackersVerifier] = verifier;
  const link = new URL(`${origins.accounts}/authorize`);
  link.search = new URLSearchParams({
    response_type: "code",
    client_id: "fieldnotes-app",
    redirect_uri: disguisedAddress,
    scope: "notes:read",
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
  }).toString();
  world.attacker.tokens[attackersLink] = link.href;
  return link.href;
}

export const oauth: Lesson = {
  id: "oauth",
  title: "OAuth 2.0: access without the password",
  summary: "Letting an app act for you, without telling it who you are",
  problem: [
    "In lesson 3 Maya gave her password to get a token. If every app asked for it, each could do anything she can, for as long as the password lasts, and she couldn't take it back from just one of them.",
    "OAuth puts Accounts in the middle. Fieldnotes sends Maya to Accounts, she signs in there and allows one named thing, and Fieldnotes gets a token for that thing. It never sees the password.",
    "Fieldnotes and Accounts are separate servers, and the only thing connecting them at that moment is Maya's browser. Nearly every rule in this lesson exists because that road is public.",
  ],
  terms: [
    {
      term: "Client",
      meaning:
        "The app that wants access. Confidential if it runs on a server and can keep a secret, public if it runs on people's devices and can't.",
    },
    {
      term: "Authorization server",
      meaning:
        "The server that asks the person and hands out tokens: Accounts.",
    },
    {
      term: "Resource server",
      meaning: "The API that takes the token: the Notes API.",
    },
    {
      term: "Authorization code",
      meaning:
        "A one-minute, one-use ticket that travels through the browser. The client trades it for a token in a request of its own.",
    },
    {
      term: "PKCE",
      meaning:
        "The client makes up a secret (the verifier), sends its hash ahead (the challenge), and shows the secret when it redeems the code. Say it “pixy”.",
    },
    {
      term: "State",
      meaning:
        "A random value the client puts in the browser's session and expects back, so it knows this browser started this sign-in.",
    },
    {
      term: "Scope",
      meaning:
        "What the person lets the app do, such as `notes:read`. It can only narrow what the person may do, and never adds to it.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Connect Fieldnotes",
      intro:
        "The authorization code flow, one hop at a time. Watch what goes through the browser and what goes straight from server to server.",
      prepare: giveAccountsAKey,
      steps: [
        {
          title: "Maya presses “Connect”",
          before:
            "Fieldnotes has no password box any more. It answers with a redirect to Accounts.",
          after:
            "Everything in that address is public: it's in Maya's browser, her history, and any log on the way. The panel shows what Fieldnotes kept back. It sent the challenge and kept the verifier, and nobody can get from one to the other.",
          code: { file: "servers/fieldnotes-client.ts", name: "beginLogIn" },
          run: async (world) => {
            await startLogIn(world, world.browsers.maya);
          },
        },
        {
          title: "The browser goes to Accounts",
          before: "Accounts decides whether to show its page at all.",
          after:
            "Before anything else it checks where it would send Maya back to. Her browser sent Accounts the Fieldnotes cookie as well: cookies ignore ports, and both servers are on `localhost` here. In production they'd be on different hosts and it wouldn't happen.",
          code: { file: "servers/accounts-authorize.ts", name: "authorize" },
          run: async (world) => {
            await followRedirect(world, world.browsers.maya);
          },
        },
        {
          title: "Maya signs in and allows it",
          before:
            "She types her password into Accounts' own page. Fieldnotes isn't part of this request.",
          after:
            "Accounts wrote down a grant (Maya allowed Fieldnotes to read notes) and answered with a code. A code and not a token, because this answer also goes through the browser.",
          code: { file: "servers/accounts-authorize.ts", name: "approve" },
          run: async (world) => {
            await approve(world, world.browsers.maya, "maya");
          },
        },
        {
          title: "The browser brings the code back",
          before:
            "Fieldnotes checks the state, then trades the code for a token.",
          after:
            "The trade is the request from Fieldnotes to Accounts in the middle. It carries the client's secret, the code and the verifier, and the token comes back the same way. Maya's browser got a cookie. Notice `signedInAs: null`: Fieldnotes may read some notes now, and nobody has told it whose they are.",
          code: { file: "servers/accounts-tokens.ts", name: "redeemCode" },
          run: async (world) => {
            await followRedirect(world, world.browsers.maya);
          },
        },
        {
          title: "Read her notes",
          before:
            "Maya's browser asks Fieldnotes, which asks the Notes API with the token it keeps.",
          after:
            "The API asked two different questions at the end. The scope: did Maya let this app read? The permission: may Maya read this notebook?",
          code: {
            file: "servers/fieldnotes-client.ts",
            name: "callWithSession",
          },
          run: async (world) => {
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
        {
          title: "Try to delete one",
          before:
            "Maya owns the notebook, so she may delete. She only let Fieldnotes read.",
          after:
            "403, from the scope. Maya may do this and the app may not. That's the point of a scope: a bug in Fieldnotes, or someone inside it, can't delete her notes.",
          code: { file: "servers/notes-api.ts", name: "notesApi" },
          run: async (world) => {
            await callFieldnotes(
              world,
              world.browsers.maya,
              "/my-notes/1/delete",
              "POST",
            );
          },
        },
        {
          title: "Now the other way around",
          before:
            "Fieldnotes asks Leo for `notes:write` too, and he allows it. Leo is a teammate, and may not delete.",
          after:
            "The scope passed and the permission didn't. Leo can't give an app more than he has. A scope is a limit on the app, and an API that reads `notes:write` as “may write” has skipped the real question.",
          code: { file: "auth/permissions.ts", name: "mayDo" },
          run: async (world) => {
            world.settings.scope = "notes:read notes:write";
            await logIn(world, world.browsers.leo, "leo");
            await callFieldnotes(
              world,
              world.browsers.leo,
              "/my-notes/1/delete",
              "POST",
            );
          },
        },
        {
          title: "Priya says no",
          before:
            "Priya presses “Connect”, reads what's asked, and presses “Refuse”.",
          after:
            "Accounts still sends her back, with `error=access_denied` where the code would be, and with the state. Fieldnotes checks the state first, as always, and then has to handle the error. Apps that only expect a code show a broken page here.",
          code: { file: "servers/fieldnotes-client.ts", name: "finishLogIn" },
          run: async (world) => {
            const { priya } = world.browsers;
            await startLogIn(world, priya);
            await followRedirect(world, priya);
            await press(world, priya, "refuse");
            await followRedirect(world, priya);
          },
        },
      ],
      takeaway:
        "The person's approval goes through the browser as a code. The token goes from server to server. What the app may do is the overlap of what the person allowed and what the person may do.",
    },
    {
      id: "replayed-code",
      title: "Use the code twice",
      intro:
        "Maya has connected Fieldnotes. The address with her code in it is still in her browser history, and the attacker finds it there.",
      question: {
        ask: "The attacker takes the used code to Fieldnotes in a sign-in of their own. What does Accounts do?",
        options: [
          "Refuses, and nothing else changes",
          "Refuses, and ends what Maya's own sign-in got",
          "Accepts it until the minute is over",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        const { maya } = world.browsers;
        const code = await stopBeforeCallback(world, maya, "maya");
        world.attacker.tokens[copiedCode] = code;
        await followRedirect(world, maya);
      },
      steps: [
        {
          title: "Send the used code again",
          before:
            "The attacker starts at Fieldnotes like anyone, then swaps the copied code in.",
          after:
            "Refused, and look at the grant in the panel: revoked. Accounts can't tell which of the two is Maya, so it stops trusting both.",
          code: { file: "servers/accounts-tokens.ts", name: "redeemCode" },
          run: (world) =>
            finishWithCode(
              world,
              world.attacker,
              world.attacker.tokens[copiedCode] ?? "",
            ),
        },
        {
          title: "Is Maya cut off?",
          before: "Her grant is gone. She opens her notes.",
          after:
            "They still open. Her access token is a JWT, the Notes API doesn't ask Accounts about it, and it has a few minutes left. Accounts can refuse to issue more, and that's all. Lesson 7 is about this gap.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            await callFieldnotes(world, world.browsers.maya, "/my-notes");
          },
        },
      ],
      takeaway:
        "A code that shows up twice is evidence of a leak. Refusing it is required, and ending everything it produced is what the spec recommends.",
    },
    {
      id: "stolen-code",
      title: "Get to the code first",
      intro:
        "This time the attacker gets Maya's code before Fieldnotes does. Accounts and Fieldnotes don't use PKCE yet.",
      question: {
        ask: "Redeeming a code takes Fieldnotes' client secret, which the attacker doesn't have. Is an unused code worth anything to them?",
        options: [
          "No: without the secret it can't be redeemed",
          "Yes: they can get Fieldnotes to redeem it for them",
          "Only if they guess the state",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.mistakes.add("skip-pkce");
      },
      steps: [
        {
          title: "Maya's code leaks before it's used",
          before:
            "She allows access, and her browser never makes it back to Fieldnotes.",
          after:
            "A bad extension, a shared proxy or a log could do this. The attacker now holds a live code.",
          code: { file: "servers/accounts-authorize.ts", name: "approve" },
          run: async (world) => {
            world.attacker.tokens[copiedCode] = await stopBeforeCallback(
              world,
              world.browsers.maya,
              "maya",
            );
          },
        },
        {
          title: "Finish the attacker's sign-in with Maya's code",
          before:
            "The attacker starts their own sign-in, so they have a proper cookie and state. Then they swap the code.",
          after:
            "Fieldnotes added its secret itself, as it does for every code. The attacker's session at Fieldnotes now holds a token for Maya's notes, and reads them. This is called code injection, and a client secret does nothing about it.",
          code: { file: "servers/fieldnotes-client.ts", name: "finishLogIn" },
          run: async (world) => {
            await finishWithCode(
              world,
              world.attacker,
              world.attacker.tokens[copiedCode] ?? "",
            );
            await callFieldnotes(world, world.attacker, "/my-notes");
          },
        },
        {
          title: "The same again, with PKCE",
          before:
            "Maya's code is now tied to the challenge that her sign-in sent.",
          after:
            "Fieldnotes sent the attacker's verifier, from the attacker's session, and it doesn't hash to Maya's challenge. PKCE was invented for phone apps, which have no secret. RFC 9700 recommends it for every client because of this attack.",
          code: { file: "servers/accounts-tokens.ts", name: "redeemCode" },
          run: async (world) => {
            world.mistakes.clear();
            const code = await stopBeforeCallback(
              world,
              world.browsers.maya,
              "maya",
            );
            world.attacker.tokens[copiedCode] = code;
            await finishWithCode(world, world.attacker, code);
          },
        },
      ],
      takeaway:
        "The client secret proves which app is redeeming a code. PKCE proves it's the same sign-in that asked for it. You want both.",
    },
    {
      id: "changed-redirect",
      title: "Change where the code goes",
      intro:
        "The attacker writes a link to the real Accounts page, for the real Fieldnotes app, and changes `redirect_uri`. Accounts carelessly accepts any address that begins with Fieldnotes' own.",
      question: {
        ask: "PKCE is on. Does it stop this?",
        options: [
          "Yes: the attacker doesn't have the verifier",
          "No: the attacker chose the verifier",
          "Yes: Maya would have to approve it",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.mistakes.add("match-redirect-by-prefix");
      },
      steps: [
        {
          title: "Write the link",
          before: `The address to send the code to is \`${disguisedAddress}\`.`,
          after:
            "It begins with Fieldnotes' address and leads somewhere else. In a URL, whatever comes before an `@` is a username, so the host is `127.0.0.1:4105`. The challenge is the attacker's own, and they keep the verifier.",
          code: {
            file: "servers/accounts-authorize.ts",
            name: "isRegisteredRedirect",
          },
          run: async (world) => {
            recordWork(
              world,
              "Attacker",
              "Wrote a link to Accounts, in the Fieldnotes app's name",
              await writeAttackersLink(world),
            );
          },
        },
        {
          title: "Maya follows it",
          before:
            "She sees the real Accounts, at its real address, naming an app she uses.",
          after:
            "She did nothing wrong, and there was nothing for her to notice. Her browser delivered the code to the attacker's site.",
          code: {
            file: "servers/accounts-authorize.ts",
            name: "isRegisteredRedirect",
          },
          run: async (world) => {
            const { maya } = world.browsers;
            await browse(world, maya, {
              url: world.attacker.tokens[attackersLink] ?? "",
            });
            await approve(world, maya, "maya");
            await followRedirect(world, maya);
          },
        },
        {
          title: "Redeem it",
          before:
            "This client is public, so Accounts can't ask it for a secret.",
          after:
            "Every check at the token address passed, PKCE included, and the attacker reads Maya's notes. PKCE ties a code to whoever started the sign-in, and here that was the attacker.",
          code: { file: "servers/accounts-tokens.ts", name: "redeemCode" },
          run: async (world) => {
            const { attacker } = world;
            await askForTokens(world, attacker, {
              grant_type: "authorization_code",
              client_id: "fieldnotes-app",
              code: attacker.tokens["Code that arrived"] ?? "",
              redirect_uri: disguisedAddress,
              code_verifier: attacker.tokens[attackersVerifier] ?? "",
            });
            await callApi(world, attacker);
          },
        },
        {
          title: "The same link, with exact matching",
          before:
            "Accounts now compares the whole address with the one that was registered.",
          after:
            "Refused, on a plain page with no redirect. Sending the error back to `redirect_uri` would mean trusting the address that just failed.",
          code: { file: "servers/accounts-authorize.ts", name: "authorize" },
          run: async (world) => {
            world.mistakes.clear();
            await browse(world, world.browsers.maya, {
              url: world.attacker.tokens[attackersLink] ?? "",
            });
          },
        },
      ],
      takeaway:
        "Register whole addresses and compare them as exact strings. No wildcards, no “starts with”.",
    },
    {
      id: "dropped-state",
      title: "Forget the state",
      intro:
        "Priya wants Maya to use Fieldnotes without noticing that it's connected to Priya's account. Fieldnotes checks no state, and doesn't use PKCE.",
      question: {
        ask: "Priya gets a code for her own account and sends Maya a link to Fieldnotes with that code in it. What happens when Maya opens it?",
        options: [
          "Priya gets into Maya's account",
          "Maya's Fieldnotes is connected to Priya's account",
          "Nothing: the code belongs to Priya",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.mistakes.add("skip-state-check").add("skip-pkce");
      },
      steps: [
        {
          title: "Priya gets a code and stops",
          before: "She signs in as herself, and keeps the last redirect.",
          after:
            "Nothing here is forged. It's her own account and a good code.",
          code: { file: "servers/accounts-authorize.ts", name: "approve" },
          run: async (world) => {
            const { priya } = world.browsers;
            priya.tokens["Priya's code"] = await stopBeforeCallback(
              world,
              priya,
              "priya",
            );
          },
        },
        {
          title: "Maya opens Priya's link",
          before: "One click on a link that really does go to Fieldnotes.",
          after:
            "Maya's browser now has a session with Priya's token in it. When Maya reads her notes, the API refuses “priya”. With a notebook Priya did own, anything Maya wrote would have gone to her.",
          code: { file: "servers/fieldnotes-client.ts", name: "finishLogIn" },
          run: async (world) => {
            const { maya, priya } = world.browsers;
            await callFieldnotes(
              world,
              maya,
              `/callback?code=${priya.tokens["Priya's code"]}`,
            );
            await callFieldnotes(world, maya, "/my-notes");
          },
        },
        {
          title: "The same link, with the state checked",
          before:
            "Priya gets a fresh code. Her link even includes her own state.",
          after:
            "Maya's session never started a sign-in, so there's no state for Priya's to match. Fieldnotes stops before it talks to Accounts.",
          code: { file: "servers/fieldnotes-client.ts", name: "finishLogIn" },
          run: async (world) => {
            world.mistakes.clear();
            const { maya, priya } = world.browsers;
            maya.cookies = [];
            await stopBeforeCallback(world, priya, "priya");
            const { search } = new URL(priya.redirectedTo ?? "");
            await callFieldnotes(world, maya, `/callback${search}`);
          },
        },
      ],
      takeaway:
        "This is lesson 2's forged request, aimed at the callback. PKCE would also have stopped it, since Maya's session has no verifier, and RFC 9700 lets a client rely on that. Checking the state costs one line and works whatever Accounts supports.",
    },
  ],
  compare: [
    {
      title: "Which grant",
      columns: ["Grant", "How it works", "Choose it when"],
      rows: [
        [
          "Authorization code with PKCE",
          "This lesson",
          "A person is there. Web, phone and desktop apps alike",
        ],
        [
          "Client credentials",
          "The app shows its own ID and secret, with no person involved. Lesson 8",
          "One service calls another about its own business",
        ],
        [
          "Device code",
          "The device shows a short code, and the person approves on their phone",
          "The device has no browser or keyboard, such as a TV or a command line on a remote machine",
        ],
        [
          "Implicit",
          "The token itself came back through the browser",
          "Don't. RFC 9700 says clients should not use it",
        ],
        [
          "Password",
          "The app collects the password, as in lesson 3",
          "Never. RFC 9700 says it must not be used",
        ],
      ],
    },
    {
      title: "Scope or permission",
      columns: ["", "Scope", "Permission"],
      rows: [
        ["Question", "What may this app do for you?", "What may you do?"],
        [
          "Who decides",
          "The person, on the consent page. For a company's own apps, often an administrator in advance",
          "Whoever owns the thing, or an administrator",
        ],
        [
          "Where it lives",
          "In the token, fixed when it was issued",
          "In the API's own data, read on every request",
        ],
        [
          "Granularity",
          "Kinds of things: `notes:read`",
          "Single things: this notebook",
        ],
      ],
    },
  ],
  production: [
    "HTTPS everywhere. The code, the token and the cookie would all be readable without it.",
    "A client library that runs this flow, such as `openid-client`, and an authorization server you didn't write. Lesson 11 points that library at this one.",
    "Accounts would keep its own session, so someone already signed in skips the password. It's switched off here so that you see the whole trip each time, and lesson 5 switches it on.",
    "Accounts would store only hashes of the client secrets, or better, let clients sign with a key so that there's no shared secret at all.",
    "An app that talks to more than one authorization server also has to check which one answered, or an attacker can mix them up. The `iss` parameter in RFC 9207 does that.",
  ],
  sources: [
    {
      label: "RFC 6749 §4.1",
      url: "https://www.rfc-editor.org/rfc/rfc6749#section-4.1",
      about: "The authorization code grant, and what a reused code must do",
    },
    {
      label: "RFC 7636",
      url: "https://www.rfc-editor.org/rfc/rfc7636",
      about: "PKCE",
    },
    {
      label: "RFC 9700 §2.1",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-2.1",
      about: "Exact redirect addresses, CSRF, and PKCE for every client",
    },
    {
      label: "RFC 9700 §4.5",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-4.5",
      about: "Code injection, step by step",
    },
    {
      label: "RFC 9700 §4.12",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-4.12",
      about: "Why the redirect after a password form is a 303",
    },
    {
      label: "RFC 6750 §3.1",
      url: "https://www.rfc-editor.org/rfc/rfc6750#section-3.1",
      about: "`insufficient_scope`",
    },
    {
      label: "RFC 8628",
      url: "https://www.rfc-editor.org/rfc/rfc8628",
      about: "The device code grant",
    },
    {
      label: "RFC 9207",
      url: "https://www.rfc-editor.org/rfc/rfc9207",
      about: "Saying which server answered",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...clientSessionHoldings(world),
    ...accountsHoldings(world),
    ...noteHoldings(world, "Notes API"),
  ],
};
