import { createSigningKey } from "../auth/keys";
import { tuplesFor } from "../auth/notebook-model";
import { changeFacts } from "../auth/openfga";
import { writeTuple } from "../auth/relationships";
import { browse } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import { setUpWholeRequest } from "../servers/whole-request";
import {
  beginSignIn,
  configure,
  finishSignIn,
  verifyAccessToken,
} from "../with-libraries";
import { check, recordWork, type World } from "../world";
import {
  accountsHoldings,
  browserHoldings,
  clientSessionHoldings,
} from "./holdings";
import { approve, callFieldnotes, logIn } from "./oauth-steps";

const leosLink = {
  user: "user:leo",
  relation: "member",
  object: "team:tide-pools-team",
};

const readNotes = (world: World) =>
  callFieldnotes(world, world.browsers.leo, "/my-notes");

async function signLeoInAgain(world: World): Promise<void> {
  world.browsers.leo.cookies = [];
  await logIn(world, world.browsers.leo, "leo");
}

export const wholeRequest: Lesson = {
  id: "whole-request",
  title: "The whole request",
  summary: "Every layer at once, then taken away one at a time",
  problem: [
    "Leo presses “Summarize”. Behind that click are a session, two tokens, three servers and a chain of relationships. Each came from a lesson, and each answers a question the others can't.",
    "Here they run together. Then you'll see the same sign-in done by the libraries you'd use at work, against the same server.",
    "The break at the end is the one to remember: remove access at each layer in turn, and see how long the old access lasts.",
  ],
  terms: [
    {
      term: "Authentication",
      meaning:
        "Who is this? A password once, an ID token for the app, and a session after that.",
    },
    {
      term: "Delegated access",
      meaning:
        "What did they let this app do? Scopes, and `act` when one service calls another.",
    },
    {
      term: "Authorization",
      meaning:
        "May this person do this to that thing? A function, a rule or a relationship.",
    },
    {
      term: "Enforcement point",
      meaning:
        "The server that actually says no. It has to be the one that holds the data, whatever was checked before it.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "One click, every layer",
      intro:
        "Leo is on Maya's team. Permissions come from OpenFGA if it's running, and otherwise from the small checker with the same tuples.",
      prepare: setUpWholeRequest,
      steps: [
        {
          title: "Leo signs in",
          before:
            "OpenID Connect, with PKCE, state and nonce. Fieldnotes asks for a token that works at the Summary service.",
          after:
            "Fieldnotes ends up with three tokens and Leo's browser with one cookie. See if you can say what each check in the list is protecting against.",
          code: { file: "servers/fieldnotes-client.ts", name: "finishLogIn" },
          run: (world) => logIn(world, world.browsers.leo, "leo"),
        },
        {
          title: "He asks for a summary",
          before:
            "Browser to Fieldnotes, to the Summary service, to Accounts, to the Notes API, to the relationships.",
          after:
            "Read it from the top: the session says which browser, the token says which person and app, the exchange narrows it, the scope limits the app, `act` names the service, and the relationship decides about this notebook. No server took another's word for more than its own question.",
          code: { file: "servers/summary-service.ts", name: "summaryService" },
          run: async (world) => {
            await callFieldnotes(world, world.browsers.leo, "/my-summary");
          },
        },
        {
          title: "He opens the notes directly",
          before:
            "Leo may read them, and he allowed Fieldnotes to. The token is the one for the Summary service.",
          after:
            "401, from the audience. Everyone agrees that Leo may do this, and it's still the wrong token. A real client keeps one access token for each API, and gets each with the same refresh token by naming the `resource` it wants.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            await readNotes(world);
          },
        },
      ],
      takeaway:
        "When a request is refused, ask which question it failed: which browser, which person, which app, which server, or which thing. The status code and the server that sent it usually tell you.",
    },
    {
      id: "libraries",
      title: "With real libraries",
      intro:
        "The same sign-in, with `openid-client` where Fieldnotes' code was and `jose` where the API's checks were. Nobody wrote either for this lab, so they also test the hand-written server.",
      prepare: setUpWholeRequest,
      steps: [
        {
          title: "openid-client signs Leo in",
          before:
            "Discovery, the redirect, the code and the ID token, in three calls.",
          after:
            "The same requests as in lesson 5. The library made the random values, sent the secret and the verifier, and checked the ID token. One surprise: it leaves out the ID token's signature unless you turn that on, as the lab does. A token that came straight from Accounts over HTTPS has already proved who sent it. What's left for you is to keep the three values in the session, and to start a session of your own afterwards.",
          code: { file: "with-libraries.ts", name: "finishSignIn" },
          run: async (world) => {
            const { leo } = world.browsers;
            const config = await configure(world);
            const started = await beginSignIn(
              config,
              world.settings.scope,
              world.settings.resource,
            );
            await browse(world, leo, { url: started.address });
            await approve(world, leo, "leo");
            const tokens = await finishSignIn(
              config,
              leo.redirectedTo ?? "",
              started,
            );
            leo.redirectedTo = null;
            recordWork(
              world,
              "Fieldnotes",
              `openid-client says this is ${tokens.claims()?.name}`,
              JSON.stringify(tokens.claims(), null, 2),
            );
            world.attacker.tokens["Access token from the library"] =
              tokens.access_token;
          },
        },
        {
          title: "jose checks the access token",
          before:
            "As the Summary service, which it's for, and then as the Notes API, which it isn't.",
          after:
            "One accepted and one refused, for the reason you'd expect. Look at the code: every check is an option you pass. Forget `audience` and it's skipped, and nothing warns you.",
          code: { file: "with-libraries.ts", name: "verifyAccessToken" },
          run: async (world) => {
            const token =
              world.attacker.tokens["Access token from the library"] ?? "";
            for (const [by, audience] of [
              ["Summary service", origins.summary],
              ["Notes API", origins.notesApi],
            ] as const) {
              try {
                const { sub } = await verifyAccessToken(
                  world,
                  by,
                  audience,
                  token,
                );
                check(
                  world,
                  by,
                  true,
                  `Does jose accept it? It's about ${sub}`,
                );
              } catch (error) {
                const reason = error instanceof Error ? error.message : "";
                check(world, by, false, `Does jose accept it? ${reason}`);
              }
            }
          },
        },
      ],
      takeaway:
        "Use the libraries. What you've learned is how to configure them, what to look for in review, and where to look when one says no.",
    },
    {
      id: "take-it-away",
      title: "Remove access at each layer",
      intro:
        "Leo is signed in and reading notes, with a JWT that lasts five minutes. You end his access four times, in four places, and put it back in between.",
      question: {
        ask: "Which of these lets him go on reading for a while?",
        options: [
          "Taking him off the team",
          "Revoking his grant at Accounts",
          "Ending his session at Fieldnotes",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await setUpWholeRequest(world);
        world.settings.resource = origins.notesApi;
        await logIn(world, world.browsers.leo, "leo");
        await readNotes(world);
      },
      steps: [
        {
          title: "The relationship",
          before: "One tuple goes, and Leo reads again.",
          after:
            "At once. The Notes API looks this up on every request. It works wherever his token is, and leaves the rest of his access alone.",
          code: { file: "auth/openfga.ts", name: "changeFacts" },
          run: async (world) => {
            await changeFacts(world, { remove: [leosLink] });
            recordWork(
              world,
              "Fieldnotes",
              "Removed a tuple",
              writeTuple(leosLink),
            );
            await readNotes(world);
          },
        },
        {
          title: "The grant",
          before:
            "He's back on the team. An administrator revokes his grant at Accounts, and he reads now and again six minutes later.",
          after:
            "It worked, and then it stopped: when the token ran out, Accounts refused to renew it. Up to five minutes, in every app that uses this grant.",
          code: { file: "servers/accounts-tokens.ts", name: "refresh" },
          run: async (world) => {
            await changeFacts(world, { write: [leosLink] });
            for (const grant of world.grants.values()) grant.revoked = true;
            recordWork(world, "Accounts", "Revoked every grant Leo has given");
            await readNotes(world);
            world.minutesPassed += 6;
            recordWork(world, "Accounts", "Six minutes went by");
            await readNotes(world);
          },
        },
        {
          title: "The session",
          before: "He signs in again, and Fieldnotes deletes his session.",
          after:
            "At once, in this browser at this app. The tokens that were in the session are still good. Nobody else had them, because the browser never did.",
          code: { file: "auth/sessions.ts", name: "findSession" },
          run: async (world) => {
            await signLeoInAgain(world);
            world.sessions.clear();
            recordWork(world, "Fieldnotes", "Deleted his session");
            await readNotes(world);
          },
        },
        {
          title: "The signing key",
          before:
            "The emergency: Accounts' private key has leaked. It throws key-1 away and publishes key-2. Leo reads, then the Notes API drops its stored copy of the old key, and he reads again.",
          after:
            "The first one worked, since the API still had key-1. Replacing a key takes effect when each API forgets the old one, so know how long yours keep them. Then it stopped, for everyone.",
          code: {
            file: "auth/check-access-token.ts",
            name: "findAccountsKey",
          },
          run: async (world) => {
            await signLeoInAgain(world);
            world.signingKeys = [await createSigningKey("key-2")];
            recordWork(world, "Accounts", "Replaced key-1 with key-2");
            await readNotes(world);
            world.cachedKeys = {};
            recordWork(world, "Notes API", "Dropped its copies of the keys");
            await readNotes(world);
          },
        },
      ],
      takeaway:
        "Every layer that saves a lookup also remembers the past. Know the age of each copy, and in an emergency start with the layer that's checked on every request.",
    },
  ],
  inYourBrowser: {
    intro:
      "The same flow without the stand-in. Your own browser follows the redirects, keeps the cookie, and shows you Accounts' page at its own address. Opening it resets the servers, and starting a flow above resets them again.",
    steps: [
      "Open Fieldnotes and choose “Sign in through Accounts”. Watch the address change from port 4101 to 4102. All the parameters from lesson 4 are in it.",
      "Allow it. You're back on 4101, with a code in the address. The page lists what was checked while it loaded.",
      "Reload that page. The session it belonged to was replaced when you signed in, so the state no longer matches.",
      "Go back, choose “Get a summary”, and find the exchange and the relationship in the list.",
      "In the developer tools, look for a token anywhere: cookies, storage, or network responses. There's only the session ID.",
    ],
    url: `${origins.fieldnotes}/whole-request`,
  },
  compare: [
    {
      title: "Which layer said no",
      columns: ["You see", "The question that failed", "What to look at"],
      rows: [
        [
          "401 from your own app",
          "Which browser is this?",
          "The session: expired, ended, or the cookie wasn't sent",
        ],
        [
          "400 `invalid_grant` from the token address",
          "Is this code or refresh token good?",
          "Used twice, too old, revoked, wrong verifier or redirect address",
        ],
        [
          "401 `invalid_token` from an API",
          "Is this token for me, and still good?",
          "Decode it and read `aud`, `exp`, `iss` and `typ`",
        ],
        [
          "403 `insufficient_scope`",
          "Did the person let this app do it?",
          "The scope you asked for at sign-in",
        ],
        [
          "403 without it",
          "May this person do it to this thing?",
          "The role, attribute or relationship",
        ],
      ],
    },
    {
      title: "How long old access lasts, in this lab",
      columns: ["You remove", "It takes effect", "For"],
      rows: [
        ["A relationship", "On the next request", "One person, one thing"],
        ["The session", "On the next request", "One browser, one app"],
        [
          "The grant",
          "Within five minutes, the access token's lifetime",
          "One person, one app, everywhere it runs",
        ],
        ["The signing key", "When each API drops its copy", "Everyone"],
      ],
    },
  ],
  production: [
    "An identity provider for Accounts, bought or run by you, such as Auth0, Entra, Keycloak or Clerk. You'd write the client and the API checks, with libraries.",
    "One ID that travels with a request through every server, so that you can line up the logs of all five hops. Here the page does it for you.",
    "HTTPS between your own servers as well, often with a certificate for each service, so that being inside the network isn't a permission.",
    "Passkeys in place of the password. They change the first step and none of the others, which is a good test of whether the layers are separate.",
  ],
  sources: [
    {
      label: "openid-client",
      url: "https://github.com/panva/openid-client",
      about: "The certified client library used here",
    },
    {
      label: "jose",
      url: "https://github.com/panva/jose",
      about: "Signing and checking tokens",
    },
    {
      label: "RFC 8707 §2.2",
      url: "https://www.rfc-editor.org/rfc/rfc8707#section-2.2",
      about: "One refresh token, and an access token for each API",
    },
    {
      label: "RFC 9700",
      url: "https://www.rfc-editor.org/rfc/rfc9700",
      about:
        "The one to reread before you ship. Most of these lessons are in it",
    },
    {
      label: "NIST SP 800-207",
      url: "https://csrc.nist.gov/pubs/sp/800/207/final",
      about: "Zero trust: decide on every request, near the data",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...clientSessionHoldings(world),
    ...accountsHoldings(world),
    {
      party: world.openfga ? "OpenFGA" : "Notes API",
      name: "Tuples",
      value: (world.tuples.length > 0
        ? world.tuples
        : tuplesFor(world.notebooks)
      )
        .map(writeTuple)
        .join("\n"),
    },
  ],
};
