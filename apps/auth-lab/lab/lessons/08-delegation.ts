import { clientHeader } from "../auth/clients";
import { browse } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import {
  type Browser,
  giveAccountsAKey,
  recordWork,
  type World,
} from "../world";
import {
  accessTokenHoldings,
  accountsHoldings,
  browserHoldings,
  noteHoldings,
} from "./holdings";
import { accessTokenName, callApi, logInToApp } from "./oauth-steps";

const mayasToken = "Maya's token";
const exchangedToken = "Exchanged token";

// Maya's app gets a token addressed to one server.
async function giveMayaATokenFor(
  world: World,
  resource: string,
  scope: string,
): Promise<void> {
  const { maya } = world.browsers;
  await logInToApp(world, maya, maya, {
    clientId: "fieldnotes-app",
    userId: "maya",
    scope,
    resource,
  });
}

function askForSummary(world: World, browser: Browser) {
  return browse(world, browser, {
    url: `${origins.summary}/summaries/tide-pools`,
    headers: { authorization: `Bearer ${browser.tokens[accessTokenName]}` },
  });
}

// The attacker is inside one of the services, so they have its secret and
// every token that anyone sends it.
async function exchangeAs(
  world: World,
  clientId: "summary-service" | "notes-api",
  { scope = "notes:read", resource = origins.notesApi as string } = {},
): Promise<void> {
  const { attacker } = world;
  const response = await browse(world, attacker, {
    url: `${origins.accounts}/token`,
    headers: clientHeader(world, clientId),
    form: {
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      subject_token: attacker.tokens[mayasToken] ?? "",
      subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
      resource,
      scope,
    },
  });
  if (!response.ok) return;
  const { access_token }: { access_token: string } = await response.json();
  attacker.tokens[exchangedToken] = access_token;
}

function keepMayasToken(world: World): void {
  world.attacker.tokens[mayasToken] =
    world.browsers.maya.tokens[accessTokenName] ?? "";
}

function deleteNoteWith(world: World, tokenName: string) {
  const { attacker } = world;
  return callApi(world, attacker, attacker.tokens[tokenName], {
    path: "/1/delete",
    method: "POST",
  });
}

export const delegation: Lesson = {
  id: "delegation",
  title: "Acting for someone else",
  summary: "What a service should send when it calls another one for you",
  problem: [
    "Maya asks the Summary service to sum up her notebook. The service has to read her notes from the Notes API first. So one server calls another, on behalf of a person who isn't there.",
    "Which token should it send? Its own says nothing about Maya. Hers was given to somebody else, and does more than this job needs.",
    "Token exchange gives it a third kind: made for this call, about Maya, and naming the service that uses it. The same question comes up whenever something acts for you, and an AI agent calling tools with your account is the newest case.",
  ],
  terms: [
    {
      term: "Client credentials",
      meaning:
        "The grant where an app asks for a token about itself. No person is involved.",
    },
    {
      term: "Token exchange",
      meaning:
        "Trading one token for another at the authorization server: a different audience, less scope, the same person.",
    },
    {
      term: "Delegation",
      meaning:
        "The new token says both: this is about Maya, and the Summary service is the one acting. The `act` claim names the actor.",
    },
    {
      term: "Impersonation",
      meaning:
        "The new token says only Maya. Whoever receives it can't tell that a service is using it.",
    },
    {
      term: "Confused deputy",
      meaning:
        "A trusted service tricked into using its own power for someone who doesn't have it.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Read Maya's notes for her",
      intro:
        "The same request three times. Only the token that the Summary service uses for its own call changes.",
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await giveMayaATokenFor(world, origins.summary, "notes:read");
        world.settings.summaryCallsNotesWith = "its-own-token";
      },
      steps: [
        {
          title: "With the service's own token",
          before:
            "Maya's token is addressed to the Summary service. The service asks Accounts for one of its own.",
          after:
            "Refused, and rightly: `sub` is `summary-service`, which owns no notebook. The tempting fix is to let the service read every notebook. Then the API can't say no any more, and anyone who finds a way to ask the service for someone else's summary gets it. That's the confused deputy.",
          code: {
            file: "servers/accounts-tokens.ts",
            name: "tokenForTheClientItself",
          },
          run: async (world) => {
            await askForSummary(world, world.browsers.maya);
          },
        },
        {
          title: "With an exchanged token",
          before:
            "The service sends Accounts the token it was called with, and says where it wants to go and what for.",
          after:
            "Compare the two decoded tokens. `sub` stayed Maya, `aud` changed to the Notes API, and `act` names the service. The API decided by what Maya may do, and its log shows who did it. The new token also ends no later than the old one.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: async (world) => {
            world.settings.summaryCallsNotesWith = "an-exchanged-token";
            await askForSummary(world, world.browsers.maya);
          },
        },
        {
          title: "The same exchange, without act",
          before: "Accounts leaves the actor out: impersonation.",
          after:
            "The same answer, and no line in the audit log. The token's `client_id` still hints at who asked for it, but nothing says “Maya, through someone”. Six months later, nobody can tell what Maya did from what was done for her.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: async (world) => {
            world.settings.exchangeNamesTheActor = false;
            await askForSummary(world, world.browsers.maya);
          },
        },
      ],
      takeaway:
        "Decide by the person, and record the actor. Delegation keeps both in the token, which is why it should be your default.",
    },
    {
      id: "passed-along",
      title: "Pass the token along",
      intro:
        "The shortcut: Maya's app sends the Summary service the same token it uses for the Notes API, and the service forwards it. For that to work, the service can't check the audience.",
      question: {
        ask: "Someone breaks into the Summary service, which only ever reads. What can they do to Maya's notes?",
        options: [
          "Read them",
          "Anything Maya's app can do, delete included",
          "Nothing, without Maya",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await giveMayaATokenFor(
          world,
          origins.notesApi,
          "notes:read notes:write",
        );
        world.settings.summaryCallsNotesWith = "the-users-token";
        world.mistakes.add("skip-audience-check");
      },
      steps: [
        {
          title: "Maya asks for a summary",
          before: "One token, used at two servers.",
          after:
            "It works, and it's the least code. The Notes API saw a request from Maya's app: the Summary service left no trace.",
          code: { file: "servers/summary-service.ts", name: "tokenForNotes" },
          run: async (world) => {
            await askForSummary(world, world.browsers.maya);
          },
        },
        {
          title: "The attacker in the Summary service uses her token",
          before: "It passes through the service on every request.",
          after:
            "Deleted. Maya's app needed `notes:write` for itself, so everything it calls got that too. Each service you add to such a chain can do whatever the first one could.",
          code: { file: "servers/notes-api.ts", name: "notesApi" },
          run: async (world) => {
            keepMayasToken(world);
            await deleteNoteWith(world, mayasToken);
          },
        },
        {
          title: "The same break-in, with token exchange",
          before:
            "Maya's app now sends a token for the Summary service. The attacker tries that one at the Notes API, then exchanges it as the service would.",
          after:
            "Her token has the wrong audience, and the exchanged one can only read. The attacker can still read the notes of whoever calls while they're inside, since that's the service's job. They can't do anything else, or go anywhere else.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: async (world) => {
            world.mistakes.clear();
            world.settings.summaryCallsNotesWith = "an-exchanged-token";
            await giveMayaATokenFor(
              world,
              origins.summary,
              "notes:read notes:write",
            );
            keepMayasToken(world);
            await deleteNoteWith(world, mayasToken);
            await exchangeAs(world, "summary-service");
            await deleteNoteWith(world, exchangedToken);
          },
        },
      ],
      takeaway:
        "A token should reach only the server named in it. The MCP specification, which AI agents use to call tools, forbids passing tokens along for this reason.",
    },
    {
      id: "more-scope",
      title: "Ask for more",
      intro:
        "The attacker is inside the Summary service again, with its secret and a token Maya sent it. Maya allowed her app `notes:read notes:write`.",
      question: {
        ask: "The service exchanges Maya's token and asks for `notes:write`. Maya did allow it. Does Accounts agree?",
        options: [
          "Yes: Maya's token includes it",
          "No: this service may only ever get `notes:read`",
          "Yes, but only for five minutes",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await giveMayaATokenFor(
          world,
          origins.summary,
          "notes:read notes:write",
        );
        keepMayasToken(world);
      },
      steps: [
        {
          title: "Ask for notes:write",
          before: "With the service's real secret.",
          after:
            "`invalid_scope`. Two lists have to agree: what Maya allowed, and what this service is trusted with. The second is written down at Accounts, where nobody inside the service can change it.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: (world) =>
            exchangeAs(world, "summary-service", {
              scope: "notes:read notes:write",
            }),
        },
        {
          title: "Ask for another server",
          before: "A token for Accounts' own address, say.",
          after:
            "`invalid_target`. The service has one place to go, and that's on the list too.",
          code: { file: "auth/clients.ts", name: "clients" },
          run: (world) =>
            exchangeAs(world, "summary-service", {
              resource: origins.accounts,
            }),
        },
        {
          title: "Ask for what it may have",
          before: "`notes:read`, at the Notes API.",
          after:
            "This works. A broken-into service still has its own powers, which is why the list should be short.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: async (world) => {
            await exchangeAs(world, "summary-service");
            await callApi(
              world,
              world.attacker,
              world.attacker.tokens[exchangedToken],
            );
          },
        },
      ],
      takeaway:
        "An exchange can only narrow. What comes out is the overlap of what the person allowed, what the service is trusted with, and what was asked for.",
    },
    {
      id: "wrong-service",
      title: "Exchange as the wrong service",
      intro:
        "Now the attacker is inside the Notes API. It receives people's tokens all day and has an ID and secret of its own, for introspection.",
      question: {
        ask: "It tries to exchange a token that Maya sent it. What does Accounts check first?",
        options: [
          "Whether Maya is signed in",
          "Whether this client may exchange tokens at all",
          "Whether the token has expired",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        await giveMayaATokenFor(world, origins.notesApi, "notes:read");
        keepMayasToken(world);
      },
      steps: [
        {
          title: "As the Notes API",
          before: "A real client, a real secret and a real token.",
          after:
            "`unauthorized_client`. Being known to Accounts isn't enough. The Notes API has no reason to act for people elsewhere, so nobody gave it this grant.",
          code: {
            file: "servers/accounts-tokens.ts",
            name: "answerTokenRequest",
          },
          run: (world) => exchangeAs(world, "notes-api"),
        },
        {
          title: "As the Summary service, with that same token",
          before:
            "Suppose the attacker has the Summary service's secret as well. That one may exchange.",
          after:
            "Refused again: this token was addressed to the Notes API. A service may only trade in tokens that were sent to it. Without that rule, one service allowed to exchange could turn any token it finds into access of its own.",
          code: { file: "servers/accounts-tokens.ts", name: "exchangeToken" },
          run: async (world) => {
            recordWork(
              world,
              "Attacker",
              "Now has the Summary service's secret",
            );
            await exchangeAs(world, "summary-service");
          },
        },
      ],
      takeaway:
        "Three things to settle for every exchange: who's asking, whether the token was meant for them, and where they may take it.",
    },
  ],
  compare: [
    {
      title: "Which token should a service send",
      columns: ["Token", "The next server knows", "Choose it when"],
      rows: [
        [
          "Its own (client credentials)",
          "Which service is calling",
          "The work is the service's own: a nightly clean-up, a health check",
        ],
        [
          "The person's, passed along",
          "Which person, and the wrong app",
          "Avoid it. Inside one small system behind one audience it's common, and every part of that system then has the same power",
        ],
        [
          "An exchanged one",
          "Which person, and which service acts for them",
          "A service does something because a person asked",
        ],
      ],
    },
    {
      title: "Delegation or impersonation",
      columns: ["", "Delegation", "Impersonation"],
      rows: [
        ["The token says", "Maya, through the Summary service", "Maya"],
        ["Your logs show", "Both", "Maya"],
        [
          "The API can",
          "Refuse some actions to an actor, such as deleting",
          "Treat it as Maya and nothing else",
        ],
        [
          "Choose it when",
          "By default",
          "The next server can't handle an actor, or support staff must see exactly what a customer sees, with a log kept elsewhere",
        ],
      ],
    },
  ],
  production: [
    "The person's own token can name who may act for them, in a `may_act` claim, so the permission travels with it. Here the list is only at Accounts.",
    "Exchanged tokens cached for their short life, or every call costs an extra trip to Accounts.",
    "Longer chains nest: `act` holds an `act`. Only the outermost actor should count when you decide, and the rest are for the log.",
    "Not every provider supports token exchange, and those that do vary in what they accept. Some have their own version, such as Microsoft Entra's on-behalf-of flow.",
  ],
  sources: [
    {
      label: "RFC 8693",
      url: "https://www.rfc-editor.org/rfc/rfc8693",
      about: "Token exchange",
    },
    {
      label: "RFC 8693 §1.1",
      url: "https://www.rfc-editor.org/rfc/rfc8693#section-1.1",
      about: "Delegation against impersonation",
    },
    {
      label: "RFC 8693 §4.1",
      url: "https://www.rfc-editor.org/rfc/rfc8693#section-4.1",
      about: "`act`, chains of actors, and `may_act` in §4.4",
    },
    {
      label: "RFC 8707",
      url: "https://www.rfc-editor.org/rfc/rfc8707",
      about: "Asking for a token for one server, with `resource`",
    },
    {
      label: "RFC 6749 §4.4",
      url: "https://www.rfc-editor.org/rfc/rfc6749#section-4.4",
      about: "Client credentials",
    },
    {
      label: "MCP security best practices",
      url: "https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices",
      about: "Why token passthrough is forbidden, and the confused deputy",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...accountsHoldings(world),
    ...accessTokenHoldings(world),
    ...noteHoldings(world, "Notes API"),
  ],
};
