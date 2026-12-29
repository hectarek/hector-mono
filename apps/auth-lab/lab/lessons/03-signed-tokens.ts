import { randomText } from "../auth/crypto";
import { decodeToken, joinParts, signToken } from "../auth/jwt";
import {
  createSigningKey,
  importPublicJwk,
  importSharedSecret,
  type PublicJwk,
  toPem,
} from "../auth/keys";
import { browse } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import {
  type Browser,
  demoPasswords,
  giveAccountsAKey,
  recordWork,
  type UserId,
  type World,
} from "../world";
import { browserHoldings, noteHoldings } from "./holdings";

const notesUrl = `${origins.notesApi}/notebooks/tide-pools/notes`;
const tokenName = "Access token";
const forgedName = "Forged token";

async function getToken(
  world: World,
  userId: UserId,
  audience: string = origins.notesApi,
): Promise<string> {
  const browser = world.browsers[userId];
  const response = await browse(world, browser, {
    url: `${origins.accounts}/token-for-password`,
    form: { username: userId, password: demoPasswords[userId], audience },
  });
  const body: { access_token: string } = await response.json();
  browser.tokens[tokenName] = body.access_token;
  return body.access_token;
}

async function readNotes(
  world: World,
  browser: Browser,
  token: string | undefined,
): Promise<void> {
  await browse(world, browser, {
    url: notesUrl,
    headers: { authorization: `Bearer ${token}` },
  });
}

// Most breaks start here: Leo, a teammate, with a real token of his own.
async function giveLeoAToken(world: World): Promise<void> {
  await giveAccountsAKey(world);
  await getToken(world, "leo");
}

function decodeOrThrow(token: string | undefined) {
  const decoded = decodeToken(token ?? "");
  if (!decoded) throw new Error("Expected a token here");
  return decoded;
}

export const signedTokens: Lesson = {
  id: "signed-tokens",
  title: "Signed tokens (JWTs)",
  summary: "Letting another server trust who you are, without asking",
  problem: [
    "Fieldnotes grows. The notes move to their own server, the Notes API, and a server called Accounts takes over passwords. When Maya calls the Notes API, how does it know she's Maya?",
    "It could ask Accounts about every request, or share the session table. Or Accounts could write down who she is, sign it, and let Maya carry the note. The Notes API then checks the signature and asks nobody.",
    "That signed note is a JSON Web Token. It saves a lookup, and it costs you control: once signed, it stays true until it expires.",
  ],
  terms: [
    {
      term: "JWT",
      meaning:
        "Three base64url parts: a header, the claims, and a signature over the first two. Anyone can read it, and nobody can change it unnoticed.",
    },
    {
      term: "Claim",
      meaning:
        "One statement in the token. `iss` is who issued it, `sub` who it's about, `aud` who it's for, `exp` when it ends.",
    },
    {
      term: "Symmetric key (HS256)",
      meaning:
        "One secret that both makes and checks signatures. Everyone who can check can also make.",
    },
    {
      term: "Asymmetric key pair (RS256, ES256)",
      meaning:
        "The private key signs, the public key only checks. The public one can be published.",
    },
    {
      term: "JWKS",
      meaning:
        "The issuer's public keys as JSON at a known address, each with a `kid` (key ID).",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Sign, check, and change keys",
      intro:
        "First with a shared secret, then with a key pair, then with a new key while old tokens are still out there.",
      prepare: async (world) => {
        world.sharedSecret = randomText();
      },
      steps: [
        {
          title: "Accounts signs a token with a shared secret",
          before:
            "Maya gives Accounts her password and gets a token. This way of getting one is a shortcut that real apps must not use; lesson 4 replaces it.",
          after:
            "Open the decoded token. You could read it without any key: base64url hides nothing, so never put a secret in a JWT. The signature is what makes it worth something.",
          code: { file: "auth/jwt.ts", name: "signToken" },
          run: async (world) => {
            await getToken(world, "maya");
          },
        },
        {
          title: "The Notes API checks it",
          before: "The API has never heard of Maya and holds no password.",
          after:
            "Six questions about the token, then what it's allowed to be used for (its scope, in lesson 4), then the permission check from lesson 1. No request to Accounts. But look at who holds the secret: the Notes API has it too, so it could sign tokens itself.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: (world) =>
            readNotes(
              world,
              world.browsers.maya,
              world.browsers.maya.tokens[tokenName],
            ),
        },
        {
          title: "Accounts switches to a key pair",
          before:
            "Accounts makes a private key and a public key, and throws the shared secret away.",
          after:
            "The private key can't even be exported by Accounts' own code. The panel shows that no other server holds anything secret now.",
          code: { file: "auth/keys.ts", name: "createSigningKey" },
          run: async (world) => {
            await giveAccountsAKey(world);
            recordWork(
              world,
              "Accounts",
              "Made a 2048-bit RSA key pair, key-1, and dropped the shared secret",
            );
          },
        },
        {
          title: "Maya gets a new token",
          before: "The same request as before.",
          after:
            "In the header, `alg` is `RS256` and `kid` names the key. The claims look the same. The signature is longer: an RSA signature is as big as its key.",
          code: { file: "auth/issue-tokens.ts", name: "issueAccessToken" },
          run: async (world) => {
            await getToken(world, "maya");
          },
        },
        {
          title: "The API fetches the public key, once",
          before: "The API sees a `kid` it doesn't know.",
          after:
            "It asked Accounts for its public keys, a request that needs no credentials, and kept them. The question it asked was about keys, not about Maya.",
          code: { file: "auth/check-access-token.ts", name: "findAccountsKey" },
          run: (world) =>
            readNotes(
              world,
              world.browsers.maya,
              world.browsers.maya.tokens[tokenName],
            ),
        },
        {
          title: "Call the API again",
          before: "Same token.",
          after:
            "No call to Accounts at all. If Accounts went down now, this would keep working. It also means Accounts can't stop it, which is lesson 7's problem.",
          code: {
            file: "auth/check-access-token.ts",
            name: "isSignedByAccounts",
          },
          run: (world) =>
            readNotes(
              world,
              world.browsers.maya,
              world.browsers.maya.tokens[tokenName],
            ),
        },
        {
          title: "Accounts changes its key",
          before:
            "Accounts adds key-2 and signs new tokens with it. Leo signs in and calls the API.",
          after:
            "The API met an unknown `kid`, fetched the keys again and found it. Nobody had to deploy or restart anything.",
          code: { file: "auth/check-access-token.ts", name: "findAccountsKey" },
          run: async (world) => {
            world.signingKeys.unshift(await createSigningKey("key-2"));
            recordWork(
              world,
              "Accounts",
              "Added key-2 for signing. key-1 stays published",
            );
            const token = await getToken(world, "leo");
            await readNotes(world, world.browsers.leo, token);
          },
        },
        {
          title: "Maya's older token still works",
          before: "It was signed with key-1.",
          after:
            "It works because key-1 is still published. Accounts can remove it once the last token it signed has expired. If a private key leaks, you remove it at once and accept that everyone signs in again.",
          code: { file: "servers/accounts.ts", name: "publicKeys" },
          run: (world) =>
            readNotes(
              world,
              world.browsers.maya,
              world.browsers.maya.tokens[tokenName],
            ),
        },
      ],
      takeaway:
        "The API trusts the key, the key vouches for the token, and the token describes the person. Asymmetric keys mean only the issuer can vouch.",
    },
    {
      id: "edited-claim",
      title: "Edit a claim",
      intro:
        "Leo may read Maya's notebook and not delete from it. He has a real token, and can decode it and change `sub` to `maya`.",
      question: {
        ask: "He sends the edited token with its original signature. Which check stops him?",
        options: [
          "The permission check",
          "The signature check",
          "The issuer check",
        ],
        answer: 1,
      },
      prepare: giveLeoAToken,
      steps: [
        {
          title: "Change sub to maya",
          before: "Decode, edit, encode again. No key needed.",
          after:
            "Compare the two tokens in the panel. The middle part differs and the signature is the same.",
          code: { file: "auth/jwt.ts", name: "decodeToken" },
          run: async (world) => {
            const { leo } = world.browsers;
            const token = decodeOrThrow(leo.tokens[tokenName]);
            const edited = joinParts(token.header, {
              ...token.claims,
              sub: "maya",
            });
            leo.tokens[forgedName] = `${edited}.${token.signature}`;
            recordWork(
              world,
              "Leo's browser",
              "Changed sub from leo to maya, and kept the signature",
              leo.tokens[forgedName],
            );
          },
        },
        {
          title: "Delete a note as “Maya”",
          before: "Leo sends the edited token.",
          after:
            "Refused at the signature, before any claim was believed. The signature covers the exact text, so any change breaks it. Code that only decodes a token would have let this through, and decoding looks just like checking until someone tries this.",
          code: { file: "auth/jwt.ts", name: "hasValidSignature" },
          run: async (world) => {
            await browse(world, world.browsers.leo, {
              method: "POST",
              url: `${notesUrl}/1/delete`,
              headers: {
                authorization: `Bearer ${world.browsers.leo.tokens[forgedName]}`,
              },
            });
          },
        },
      ],
      takeaway:
        "Decoding is not verifying. In a library, make sure you're calling the function that takes a key.",
    },
    {
      id: "alg-none",
      title: "Ask not to be checked",
      intro:
        "The JWT standard includes `alg: none`, for a token that isn't signed. Here the Notes API carelessly checks each token the way its header says to.",
      question: {
        ask: "The attacker has no account and no key. They write a token about Maya with `alg: none` and an empty signature. What does the careless API do?",
        options: [
          "Refuses it, since the signature is missing",
          "Accepts it as Maya's",
          "Crashes",
        ],
        answer: 1,
      },
      prepare: giveLeoAToken,
      steps: [
        {
          title: "Send an unsigned token to a careless API",
          before:
            "The attacker makes up every claim. All they need is what a real token looks like.",
          after:
            "It let them in as Maya. The header said there was nothing to check, and the API took the attacker's word for it. Several real JWT libraries once did this.",
          code: { file: "auth/careless-check.ts", name: "trustsTheHeader" },
          run: async (world) => {
            world.mistakes.add("trust-token-header");
            const { header, claims } = decodeOrThrow(
              world.browsers.leo.tokens[tokenName],
            );
            const forged = `${joinParts({ ...header, alg: "none" }, { ...claims, sub: "maya" })}.`;
            world.attacker.tokens[forgedName] = forged;
            await readNotes(world, world.attacker, forged);
          },
        },
        {
          title: "Send it to an API that chose the algorithm itself",
          before: "The same token. This API accepts RS256 and nothing else.",
          after:
            "Refused. The header can still say anything, and no longer decides anything.",
          code: {
            file: "auth/check-access-token.ts",
            name: "isSignedByAccounts",
          },
          run: async (world) => {
            world.mistakes.clear();
            await readNotes(
              world,
              world.attacker,
              world.attacker.tokens[forgedName],
            );
          },
        },
      ],
      takeaway:
        "Until the signature is checked, the header is attacker-written text like the rest. Give your library an explicit list of algorithms.",
    },
    {
      id: "swapped-algorithm",
      title: "Turn the public key into a secret",
      intro:
        "A subtler version of the same mistake. The careless API refuses `none`, say, but still lets the header choose between RS256 and HS256.",
      question: {
        ask: "Accounts signs with RS256, and the attacker knows only the public key. Can they make a token the careless API accepts?",
        options: [
          "No: a public key can't sign",
          "Yes: by signing with HS256 and using the public key as the shared secret",
          "Only by factoring the RSA key",
        ],
        answer: 1,
      },
      prepare: giveLeoAToken,
      steps: [
        {
          title: "Fetch the public key",
          before: "It's published, so this isn't an attack yet.",
          after: "Anyone may have this. That's the point of a public key.",
          code: { file: "auth/keys.ts", name: "toPublicJwk" },
          run: async (world) => {
            const response = await browse(world, world.attacker, {
              url: `${origins.accounts}/.well-known/jwks.json`,
            });
            const { keys }: { keys: PublicJwk[] } = await response.json();
            const [jwk] = keys;
            if (!jwk) throw new Error("Accounts published no key");
            world.attacker.tokens["Accounts' public key"] = await toPem(
              await importPublicJwk(jwk),
            );
          },
        },
        {
          title: "Sign with it, using HS256",
          before:
            "HS256 accepts any bytes as its secret. The attacker uses the text of the public key.",
          after:
            "In as Maya, with a signature that really is valid. The API told its library “check this with the key I have”, the header said HS256, and so a public value was used as a secret.",
          code: { file: "auth/careless-check.ts", name: "trustsTheHeader" },
          run: async (world) => {
            world.mistakes.add("trust-token-header");
            const { header, claims } = decodeOrThrow(
              world.browsers.leo.tokens[tokenName],
            );
            const publicKey =
              world.attacker.tokens["Accounts' public key"] ?? "";
            const forged = await signToken(
              { ...header, alg: "HS256" },
              { ...claims, sub: "maya" },
              await importSharedSecret(publicKey),
            );
            world.attacker.tokens[forgedName] = forged;
            await readNotes(world, world.attacker, forged);
          },
        },
        {
          title: "Send it to the careful API",
          before: "The same token.",
          after:
            "Refused, by the same one-line rule that stopped `none`: this key goes with RS256 and nothing else.",
          code: {
            file: "auth/check-access-token.ts",
            name: "isSignedByAccounts",
          },
          run: async (world) => {
            world.mistakes.clear();
            await readNotes(
              world,
              world.attacker,
              world.attacker.tokens[forgedName],
            );
          },
        },
      ],
      takeaway:
        "Tie each key to one algorithm. Nobody broke RSA here; the attacker avoided it.",
    },
    {
      id: "shared-secret",
      title: "Forge with the shared secret",
      intro:
        "Accounts and the Notes API share one HS256 secret, as in the flow's first steps. Someone gets hold of the Notes API's configuration.",
      question: {
        ask: "The Notes API only ever checks tokens. What can the attacker do with its secret?",
        options: [
          "Check tokens, and nothing more",
          "Read tokens that were hidden before",
          "Sign tokens as anyone",
        ],
        answer: 2,
      },
      prepare: async (world) => {
        world.sharedSecret = randomText();
        await getToken(world, "leo");
      },
      steps: [
        {
          title: "Sign a token as Maya",
          before: "The attacker has the secret from the API's settings.",
          after:
            "Every check passed, and they were all done correctly. Nothing can tell this token from a real one, because with a shared secret there's no difference to find.",
          code: { file: "auth/keys.ts", name: "importSharedSecret" },
          run: async (world) => {
            const secret = world.sharedSecret ?? "";
            world.attacker.tokens["Shared secret"] = secret;
            const { claims } = decodeOrThrow(
              world.browsers.leo.tokens[tokenName],
            );
            const forged = await signToken(
              { alg: "HS256", typ: "at+jwt" },
              { ...claims, sub: "maya" },
              await importSharedSecret(secret),
            );
            world.attacker.tokens[forgedName] = forged;
            await readNotes(world, world.attacker, forged);
          },
        },
      ],
      takeaway:
        "With a shared secret, your weakest checker can sign as everyone. With a key pair, breaking into an API gives the attacker that API, and no way to make tokens for the others.",
    },
    {
      id: "wrong-audience",
      title: "Use a token meant for someone else",
      intro:
        "Accounts serves other services too. Maya sends a token to the Summary service, and an attacker who runs or has broken into it keeps the token.",
      question: {
        ask: "The token is real, unexpired, and signed by Accounts about Maya. What tells the Notes API not to take it?",
        options: ["The signature", "The `aud` claim", "The `sub` claim"],
        answer: 1,
      },
      prepare: giveAccountsAKey,
      steps: [
        {
          title: "Maya gets a token for the Summary service",
          before: "An honest request. The attacker ends up with the result.",
          after:
            "Look at `aud`: it names the Summary service's address, not the Notes API's.",
          code: { file: "auth/issue-tokens.ts", name: "issueAccessToken" },
          run: async (world) => {
            world.attacker.tokens["Maya's Summary token"] = await getToken(
              world,
              "maya",
              origins.summary,
            );
          },
        },
        {
          title: "Send it to an API that doesn't check aud",
          before: "The signature is valid, because the token is real.",
          after:
            "Maya's notes, to a service she never gave them to. Forgetting this check is easy, since everything works without it.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            world.mistakes.add("skip-audience-check");
            await readNotes(
              world,
              world.attacker,
              world.attacker.tokens["Maya's Summary token"],
            );
          },
        },
        {
          title: "Send it to an API that does",
          before: "The same token.",
          after:
            "Refused. Without this check, every service that receives a token can use it on every other one. Lesson 8 shows how a service gets a token of its own instead.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            world.mistakes.clear();
            await readNotes(
              world,
              world.attacker,
              world.attacker.tokens["Maya's Summary token"],
            );
          },
        },
      ],
      takeaway:
        "A valid signature says who wrote the token. It doesn't say the token was written for you.",
    },
    {
      id: "expired",
      title: "Let it expire",
      intro:
        "Maya's token leaks. Nobody can delete it, since no server keeps a list of tokens.",
      question: {
        ask: "What ends the attacker's access?",
        options: [
          "Maya signing out",
          "Maya changing her password",
          "Only the token's `exp`",
        ],
        answer: 2,
      },
      prepare: async (world) => {
        await giveAccountsAKey(world);
        world.attacker.tokens["Copy of Maya's token"] = await getToken(
          world,
          "maya",
        );
      },
      steps: [
        {
          title: "Use the copy",
          before: "Within its five minutes.",
          after:
            "It works, as the copied cookie did in lesson 2. There, deleting a row stopped it. Here there's no row.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: (world) =>
            readNotes(
              world,
              world.attacker,
              world.attacker.tokens["Copy of Maya's token"],
            ),
        },
        {
          title: "Wait six minutes",
          before: "The lab moves the servers' clock forward for you.",
          after:
            "The signature is as good as ever, and `exp` has passed. The token's lifetime is how long a leak lasts, which is why access tokens live for minutes. Staying signed in longer than that takes a refresh token, in lesson 6.",
          code: {
            file: "auth/check-access-token.ts",
            name: "checkAccessToken",
          },
          run: async (world) => {
            world.minutesPassed += 6;
            recordWork(world, "Notes API", "Six minutes went by");
            await readNotes(
              world,
              world.attacker,
              world.attacker.tokens["Copy of Maya's token"],
            );
          },
        },
      ],
      takeaway:
        "A session is a question the server can answer differently tomorrow. A JWT is an answer already given. Lesson 7 looks at taking it back early.",
    },
  ],
  compare: [
    {
      title: "Four things that get mixed up",
      columns: ["", "Key needed", "What it's for", "In this lab"],
      rows: [
        [
          "Encoding",
          "None, and anyone can undo it",
          "Carrying bytes safely as text",
          "base64url in a JWT",
        ],
        [
          "Hashing",
          "None, and nobody can undo it",
          "Recognizing a value without keeping it",
          "Passwords (slow), session IDs (fast)",
        ],
        [
          "Signing",
          "One to make, and the same or a public one to check",
          "Proving who wrote something and that it hasn't changed",
          "JWTs",
        ],
        [
          "Encryption",
          "One to hide, one to read",
          "Keeping content secret",
          "HTTPS. An ordinary JWT isn't encrypted",
        ],
      ],
    },
    {
      title: "Which signature",
      columns: ["Algorithm", "What it gives you", "Choose it when"],
      rows: [
        [
          "HS256 (shared secret)",
          "Fast and small. Every checker can also sign",
          "One server both signs and checks",
        ],
        [
          "RS256 (RSA key pair)",
          "Every library supports it. Signatures are 256 bytes or more",
          "Different servers sign and check, and you want no surprises",
        ],
        [
          "ES256 or EdDSA (elliptic curves)",
          "Same split of powers, with 64-byte signatures",
          "Both ends support it, which is usual today",
        ],
      ],
    },
  ],
  production: [
    "A maintained library such as `jose` for signing and checking. This lab's tests make sure `jose` agrees with the hand-written version.",
    "The signing key in a key service that signs on request, so no server ever holds it. Here it's made in memory at startup.",
    "A minute or so of tolerance on `exp`, because clocks drift, and a limit on how often an unknown `kid` triggers a fetch.",
    "The caller gets a plain “invalid token”, and the reason goes to your logs. Here the page shows you both.",
  ],
  sources: [
    {
      label: "RFC 7519",
      url: "https://www.rfc-editor.org/rfc/rfc7519#section-4.1",
      about: "JWT and its registered claims",
    },
    {
      label: "RFC 8725",
      url: "https://www.rfc-editor.org/rfc/rfc8725",
      about: "JWT attacks and best practice: algorithms, audience, types",
    },
    {
      label: "RFC 7517",
      url: "https://www.rfc-editor.org/rfc/rfc7517",
      about: "Keys as JSON, and `kid`",
    },
    {
      label: "RFC 9068 §4",
      url: "https://www.rfc-editor.org/rfc/rfc9068#section-4",
      about: "Checking a JWT access token, and `at+jwt`",
    },
    {
      label: "RFC 6750 §3",
      url: "https://www.rfc-editor.org/rfc/rfc6750#section-3",
      about: "Bearer tokens and `invalid_token`",
    },
    {
      label: "RFC 9700 §2.4",
      url: "https://www.rfc-editor.org/rfc/rfc9700#section-2.4",
      about: "Why an app must not trade a password for a token",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...(world.sharedSecret
      ? (["Accounts", "Notes API"] as const).map((party) => ({
          party,
          name: "Shared secret (signs and checks)",
          value: world.sharedSecret ?? "",
        }))
      : []),
    ...world.signingKeys.map(({ id }) => ({
      party: "Accounts" as const,
      name: `Private key ${id}`,
      value: "Can sign. Can't be read out, even by Accounts' own code",
    })),
    ...(world.cachedKeys["Notes API"] ?? []).map(({ kid, n }) => ({
      party: "Notes API" as const,
      name: `Public key ${kid}`,
      value: n,
    })),
    ...noteHoldings(world, "Notes API"),
  ],
};
