import { browse, followRedirect } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import { discoverAccounts } from "../servers/fieldnotes-client";
import { type Browser, giveAccountsAKey, type World } from "../world";
import {
  accountsHoldings,
  browserHoldings,
  clientSessionHoldings,
} from "./holdings";
import {
  accessTokenName,
  approve,
  callApi,
  callFieldnotes,
  finishWithCode,
  idTokenName,
  logIn,
  logInToApp,
  startLogIn,
  stopBeforeCallback,
} from "./oauth-steps";

const copiedCode = "Maya's code";

async function askForSignIn(world: World): Promise<void> {
  await giveAccountsAKey(world);
  world.settings.scope = "openid profile notes:read";
}

function signInWithToken(
  world: World,
  browser: Browser,
  field: "access_token" | "id_token",
) {
  const name = field === "id_token" ? idTokenName : accessTokenName;
  return browse(world, browser, {
    url: `${origins.fieldnotes}/sign-in-with-token`,
    form: { [field]: browser.tokens[name] ?? "" },
  });
}

export const openIdConnect: Lesson = {
  id: "openid-connect",
  title: "OpenID Connect: signing in",
  summary: "Proving to an app who just signed in",
  problem: [
    "After lesson 4 Fieldnotes could read some notes, and its session said `signedInAs: null`. OAuth tells an app what it may do. It doesn't say who is sitting there.",
    "Apps tried to work it out anyway: get an access token, ask an API whose it is, and sign that person in. The last break shows how that goes wrong.",
    "OpenID Connect adds one thing to OAuth: an ID token, signed by Accounts and addressed to the app, that says who signed in and which sign-in it answers. Everything else about the flow stays the same.",
  ],
  terms: [
    {
      term: "ID token",
      meaning:
        "A JWT for the app to read. Its `aud` is the app's client ID. It isn't a key to anything.",
    },
    {
      term: "`openid` scope",
      meaning:
        "What turns an OAuth request into a sign-in. `profile` and `email` ask for more facts.",
    },
    {
      term: "Nonce",
      meaning:
        "A random value the app sends with the request and finds again inside the ID token. It ties the token to one sign-in in one browser.",
    },
    {
      term: "Single sign-on",
      meaning:
        "Signing in once at the provider and then into many apps. The provider has a session of its own, with its own cookie.",
    },
    {
      term: "Discovery",
      meaning:
        "A JSON document at a known address that lists the provider's addresses and what it supports.",
    },
    {
      term: "UserInfo",
      meaning:
        "An API at the provider that returns facts about the person, for an access token with the `openid` scope.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Sign in through Accounts",
      intro:
        "The flow from lesson 4 with `openid` in the scope. Look for what's new: discovery, the nonce and the ID token.",
      prepare: askForSignIn,
      steps: [
        {
          title: "Fieldnotes looks up Accounts",
          before:
            "All Fieldnotes is given is the issuer's address. It adds `/.well-known/openid-configuration`.",
          after:
            "One request replaces a page of settings: where to send people, where to redeem codes, where the public keys are. A library does this when your server starts.",
          code: { file: "servers/accounts.ts", name: "discovery" },
          run: discoverAccounts,
        },
        {
          title: "Maya presses “Sign in”",
          before: "The same redirect as lesson 4, with two additions.",
          after:
            "The scope includes `openid`, and there's a `nonce`. State, nonce and verifier look alike and protect different things; the table below puts them side by side.",
          code: { file: "servers/fieldnotes-client.ts", name: "beginLogIn" },
          run: async (world) => {
            await startLogIn(world, world.browsers.maya);
          },
        },
        {
          title: "She signs in at Accounts",
          before: "Two requests: open the page, then send the form.",
          after:
            "Accounts files the nonce with the code. It will copy it into the ID token without knowing what it's for.",
          code: { file: "servers/accounts-authorize.ts", name: "approve" },
          run: async (world) => {
            await followRedirect(world, world.browsers.maya);
            await approve(world, world.browsers.maya, "maya");
          },
        },
        {
          title: "Fieldnotes checks the ID token",
          before: "The code comes back, and this time it buys two tokens.",
          after:
            "Open both decoded tokens and compare them. The access token's `aud` is the Notes API and Fieldnotes has no business reading it. The ID token's `aud` is Fieldnotes. After five checks Fieldnotes looked for a user of its own that goes with this issuer and `sub`, found none, and made one: a first sign-in is also a sign-up. The session points to that user.",
          code: { file: "auth/check-id-token.ts", name: "checkIdToken" },
          run: async (world) => {
            await followRedirect(world, world.browsers.maya);
          },
        },
        {
          title: "Ask for her profile",
          before:
            "Fieldnotes calls UserInfo with the access token it already has.",
          after:
            "This token's `aud` is the Notes API, and Accounts took it anyway. That's fine, because Accounts issued it and can look it up. Any other server should refuse a token that isn't addressed to it. `sub` is the ID to store, with the issuer. Names and email addresses change and get reused, so use them for showing and never for finding the account.",
          code: { file: "servers/accounts.ts", name: "userInfo" },
          run: async (world) => {
            await callFieldnotes(world, world.browsers.maya, "/my-profile");
          },
        },
      ],
      takeaway:
        "The ID token has done its job. Fieldnotes read it once and started a session, and will need it again only to sign Maya out of Accounts. From now on the cookie from lesson 2 says who Maya is.",
    },
    {
      id: "single-sign-on",
      title: "Sign in once, sign out twice",
      intro:
        "Now Accounts keeps a session of its own, as real providers do. That makes two sessions in one browser, and signing out has to end the right ones. The lab switches this on here and in lesson 11.",
      question: {
        ask: "Maya signs out of Fieldnotes on a shared computer. The next person presses “Sign in”. What do they see?",
        options: [
          "Accounts' page, asking for a password",
          "Maya's notes, with no page in between",
          "An error, because Maya's grant was revoked",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await askForSignIn(world);
        world.settings.scope = "openid profile offline_access notes:read";
        world.settings.singleSignOn = true;
      },
      steps: [
        {
          title: "Maya signs in to Fieldnotes",
          before: "The trip you know, with her password typed at Accounts.",
          after:
            "Two cookies in the panel. `accounts_session` came from Accounts, along with the code, and `fieldnotes_session` from Fieldnotes. Both servers are on `localhost`, so the browser sends both cookies to both; in production each would get only its own.",
          code: {
            file: "servers/accounts-session.ts",
            name: "startAccountsSession",
          },
          run: (world) => logIn(world, world.browsers.maya, "maya"),
        },
        {
          title: "She opens Tide Quiz",
          before:
            "Another app that signs people in through Accounts. The attacker made it, as you'll see in the last break, but nothing goes wrong here.",
          after:
            "No password. That's single sign-on: Tide Quiz sent her to Accounts, and Accounts knew her. It still asked whether Tide Quiz may know who she is, since she'd never said so.",
          code: { file: "servers/accounts-authorize.ts", name: "authorize" },
          run: (world) =>
            logInToApp(world, world.browsers.maya, world.attacker, {
              clientId: "tide-quiz",
              userId: "maya",
              scope: "openid profile",
              signedInAlready: true,
            }),
        },
        {
          title: "Sign out of Fieldnotes, then press “Sign in”",
          before:
            "Fieldnotes deletes its session and revokes its tokens at Accounts. That's everything it has.",
          after:
            "Signed in again with two redirects and no page. Fieldnotes did everything right, and the session that mattered was at Accounts. She'd allowed Fieldnotes before, so there was nothing left to ask.",
          code: {
            file: "servers/accounts-authorize.ts",
            name: "maySkipThePage",
          },
          run: async (world) => {
            const { maya } = world.browsers;
            await callFieldnotes(world, maya, "/sign-out", "POST");
            await startLogIn(world, maya);
            await followRedirect(world, maya);
            await followRedirect(world, maya);
          },
        },
        {
          title: "Sign out of Accounts too",
          before:
            "Fieldnotes ends its own session, then sends the browser to Accounts with Maya's ID token. After that, someone presses “Sign in”.",
          after:
            "Now Accounts shows its sign-in page. The ID token told it whose session to end. Without one, any site could sign people out with a link. Tide Quiz still has its own session and wasn't told.",
          code: { file: "servers/accounts-session.ts", name: "logOut" },
          run: async (world) => {
            const { maya } = world.browsers;
            await callFieldnotes(world, maya, "/sign-out-everywhere", "POST");
            await followRedirect(world, maya);
            await followRedirect(world, maya);
            await startLogIn(world, maya);
            await followRedirect(world, maya);
          },
        },
      ],
      takeaway:
        "Each app has a session, and the provider has one more. Decide what your “Sign out” button ends. Many apps end only their own, which suits your own laptop and not a shared computer.",
    },
    {
      id: "wrong-token",
      title: "Send the ID token to the API",
      intro:
        "A common mix-up. The app has two JWTs, both signed by Accounts and both about Maya, and sends the wrong one.",
      question: {
        ask: "The signature is right, the issuer is right, and it hasn't expired. What does the Notes API do?",
        options: [
          "Accepts it: it proves who Maya is",
          "Refuses it: it isn't an access token",
          "Asks Accounts about it",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        const { maya } = world.browsers;
        await logInToApp(world, maya, maya, {
          clientId: "fieldnotes-app",
          userId: "maya",
          scope: "openid notes:read",
        });
      },
      steps: [
        {
          title: "Call the API with it",
          before:
            "This time Maya uses the Fieldnotes app that runs on her own device, so the tokens are with her.",
          after:
            "Stopped by `typ`. Accounts writes `at+jwt` on access tokens and `JWT` on ID tokens, so the API can tell them apart before it reads any claim.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            const { maya } = world.browsers;
            await callApi(world, maya, maya.tokens[idTokenName]);
          },
        },
        {
          title: "Call an API that doesn't look at typ",
          before:
            "Plenty of issuers don't set it, so plenty of APIs don't look.",
          after:
            "The audience catches it: this token was written for `fieldnotes-app`. An API that skipped this check as well would accept every ID token anyone holds, and an ID token carries no scope to say what the person allowed.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            world.mistakes.add("skip-type-check");
            const { maya } = world.browsers;
            await callApi(world, maya, maya.tokens[idTokenName]);
          },
        },
      ],
      takeaway:
        "ID tokens are for the app, and access tokens are for the API. If your app is reading its access token, or calling an API with its ID token, something is in the wrong place.",
    },
    {
      id: "replayed-sign-in",
      title: "Replay someone's sign-in",
      intro:
        "The stolen code from lesson 4 again, now against a sign-in. Accounts doesn't support PKCE, and Fieldnotes forgot to check the nonce.",
      question: {
        ask: "With no help from Accounts, can Fieldnotes tell by itself that the code came from someone else's sign-in?",
        options: [
          "No: only Accounts knows who the code was for",
          "Yes: the ID token carries the nonce of the sign-in it was made for",
          "Yes: the state won't match",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await askForSignIn(world);
        world.mistakes.add("skip-pkce").add("skip-nonce-check");
      },
      steps: [
        {
          title: "Maya's code leaks before it's used",
          before: "As in lesson 4.",
          after: "The code stands for Maya's sign-in, with Maya's nonce.",
          code: { file: "servers/fieldnotes-client.ts", name: "beginLogIn" },
          run: async (world) => {
            world.attacker.tokens[copiedCode] = await stopBeforeCallback(
              world,
              world.browsers.maya,
              "maya",
            );
          },
        },
        {
          title: "The attacker finishes with it",
          before: "In a sign-in of their own, with their own state.",
          after:
            "`signedInAs: Maya`. The ID token is real and every check that ran was right to pass. It's an answer to a question that this browser didn't ask.",
          code: { file: "auth/check-id-token.ts", name: "checkIdToken" },
          run: (world) =>
            finishWithCode(
              world,
              world.attacker,
              world.attacker.tokens[copiedCode] ?? "",
            ),
        },
        {
          title: "Again, with the nonce checked",
          before: "Still no PKCE. A fresh code of Maya's.",
          after:
            "The token has Maya's nonce, and the attacker's session expects another. One difference from PKCE: here Accounts had already handed over the tokens before Fieldnotes said no. PKCE stops the trade itself, so prefer it and keep the nonce.",
          code: { file: "auth/check-id-token.ts", name: "checkIdToken" },
          run: async (world) => {
            world.mistakes.delete("skip-nonce-check");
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
        "A signed statement can be true and still not be about this moment. The nonce makes it an answer to your own question.",
    },
    {
      id: "access-token-sign-in",
      title: "Sign in with an access token",
      intro:
        "Tide Quiz is someone else's app, properly registered at Accounts. Maya signs in to it, and its owner is the attacker. Meanwhile, Fieldnotes lets its phone app sign in by sending an access token.",
      question: {
        ask: "Fieldnotes asks UserInfo whose token it is, and Accounts says “Maya”. Who may have sent it?",
        options: [
          "Maya, since it's her token",
          "Any app Maya has ever signed in to",
          "Only the Fieldnotes app",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.mistakes.add("believe-any-access-token");
      },
      steps: [
        {
          title: "Maya signs in to Tide Quiz",
          before: "An honest sign-in to an app she chose to try.",
          after:
            "Tide Quiz has an access token and an ID token about Maya, as any app she signs in to does. It has no right to her notes.",
          code: { file: "servers/accounts-authorize.ts", name: "authorize" },
          run: (world) =>
            logInToApp(world, world.browsers.maya, world.attacker, {
              clientId: "tide-quiz",
              userId: "maya",
              scope: "openid profile",
            }),
        },
        {
          title: "Its owner sends that access token to Fieldnotes",
          before: "One request, with a real token.",
          after:
            "Signed in as Maya. UserInfo told the truth about whose token it is. Fieldnotes took that as an answer to who sent it.",
          code: {
            file: "servers/fieldnotes-client.ts",
            name: "signInWithToken",
          },
          run: async (world) => {
            await signInWithToken(world, world.attacker, "access_token");
          },
        },
        {
          title: "Now Fieldnotes accepts only its own ID tokens",
          before:
            "The attacker tries the access token, and then Tide Quiz's ID token about Maya.",
          after:
            "The first isn't a sign-in at all. The second is one, addressed to `tide-quiz`. An app may hand its ID token to its own server like this, and to nobody else. An access token has no place that says “for Fieldnotes to sign people in with”, and an ID token does.",
          code: { file: "auth/check-id-token.ts", name: "checkIdToken" },
          run: async (world) => {
            world.mistakes.clear();
            await signInWithToken(world, world.attacker, "access_token");
            await signInWithToken(world, world.attacker, "id_token");
          },
        },
      ],
      takeaway:
        "This is why “sign in with OAuth” isn't a thing, and why OpenID Connect exists. An access token is like a key: it opens the door for whoever holds it, and says nothing about them.",
    },
  ],
  compare: [
    {
      title: "Three random values",
      columns: ["", "State", "Nonce", "PKCE verifier"],
      rows: [
        [
          "Comes back in",
          "The redirect",
          "The ID token",
          "Never. Only its hash was sent",
        ],
        [
          "Checked by",
          "The app, before redeeming",
          "The app, after redeeming",
          "The authorization server",
        ],
        [
          "Stops",
          "Someone else's code planted in your browser",
          "A stolen code or ID token used in another sign-in",
          "A stolen code being redeemed, and planted ones too",
        ],
      ],
    },
    {
      title: "Which token",
      columns: ["", "ID token", "Access token", "Refresh token"],
      rows: [
        ["Read by", "The app", "The API", "Only the authorization server"],
        [
          "Says",
          "Who signed in, when, and to which app",
          "What the holder may do, and where",
          "Nothing. It's a name for a grant",
        ],
        [
          "Sent to",
          "The app's own server, and back to Accounts to sign out",
          "One API",
          "The token address, nowhere else",
        ],
        ["Lives for", "One reading", "Minutes", "Days or weeks (lesson 6)"],
      ],
    },
    {
      title: "Which protocol",
      columns: ["", "What it answers", "Choose it when"],
      rows: [
        [
          "OAuth 2.0",
          "What may this app do?",
          "An app needs someone's data in another service",
        ],
        ["OpenID Connect", "Who signed in?", "People sign in to your app"],
        [
          "SAML",
          "Who signed in? In XML, and older",
          "A large customer's identity system speaks nothing else",
        ],
      ],
    },
  ],
  production: [
    "An app can ask for a fresh sign-in before something serious, with `max_age` or `prompt=login`, and then has to check `auth_time` in the ID token. A single sign-on session may be hours old.",
    "A certified library checks the ID token. It also handles the cases left out here, such as `azp`, `at_hash` and `max_age`.",
    "A sign-in session of your own afterwards, as in lesson 2. Using the ID token as the session means nobody can end it.",
    "Accounts from more than one provider are matched by issuer and `sub` together. Matching by email address lets anyone in who can get a provider to vouch for that address.",
    "Accounts tells the other apps when someone signs out, with OpenID Connect's back-channel logout: a signed message to each app's server. Here, Tide Quiz never hears about it.",
  ],
  sources: [
    {
      label: "OpenID Connect Core §3.1.3.7",
      url: "https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation",
      about: "Every check on an ID token",
    },
    {
      label: "OpenID Connect Core §5.7",
      url: "https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability",
      about: "Why only issuer and `sub` identify a person",
    },
    {
      label: "OpenID Connect Discovery",
      url: "https://openid.net/specs/openid-connect-discovery-1_0.html",
      about: "The configuration document",
    },
    {
      label: "OpenID Connect RP-Initiated Logout",
      url: "https://openid.net/specs/openid-connect-rpinitiated-1_0.html",
      about: "Signing out at the provider, and why it takes the ID token",
    },
    {
      label: "OpenID Connect Back-Channel Logout",
      url: "https://openid.net/specs/openid-connect-backchannel-1_0.html",
      about: "Telling every other app",
    },
    {
      label: "RFC 6749 §10.2",
      url: "https://www.rfc-editor.org/rfc/rfc6749#section-10.2",
      about: "When a server may skip the consent page",
    },
    {
      label: "RFC 9700 §4.5.3.2",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-4.5.3.2",
      about: "Nonce against code injection, and its limits",
    },
    {
      label: "RFC 9068 §5",
      url: "https://www.rfc-editor.org/rfc/rfc9068#section-5",
      about: "Keeping ID tokens and access tokens apart",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...clientSessionHoldings(world),
    ...accountsHoldings(world),
  ],
};
