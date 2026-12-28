import { sha256 } from "../auth/crypto";
import { hashPassword } from "../auth/passwords";
import { browse } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import { demoPasswords, recordWork, type UserId } from "../world";
import { browserHoldings, noteHoldings } from "./holdings";

const notesUrl = `${origins.fieldnotes}/notebooks/tide-pools/notes`;

// The start of any list of common passwords.
const commonPasswords = [
  "123456",
  "password",
  "qwerty",
  "iloveyou",
  "sunshine1",
];

function withPassword(userId: UserId, password = demoPasswords[userId]) {
  return { authorization: `Basic ${btoa(`${userId}:${password}`)}` };
}

const lines = (rows: string[]) => rows.join("\n");

export const whoYouAre: Lesson = {
  id: "who-you-are",
  title: "Who you are, and what you may do",
  summary: "Authentication, authorization and stored passwords",
  problem: [
    "Maya keeps a notebook in Fieldnotes. Her teammate Leo may read it and add to it. Priya has an account and no business in it.",
    "Every request raises two questions. Who is this? That's authentication. May they do this? That's authorization. They fail in different ways, get attacked in different ways, and are usually built by different parts of a system.",
    "This lesson uses the plainest setup that works: one server, and a password sent with every request.",
  ],
  terms: [
    {
      term: "Authentication",
      meaning:
        "Establishing who is making a request. A failure is a 401, whose name (“Unauthorized”) is misleading.",
    },
    {
      term: "Authorization",
      meaning:
        "Deciding whether that person may do this particular thing. A failure is a 403.",
    },
    {
      term: "Hash",
      meaning:
        "A one-way function. The same input always gives the same output, and the output can't be run backwards. It needs no key.",
    },
    {
      term: "Salt",
      meaning:
        "Random bytes mixed into each password's hash and stored beside it. It isn't secret. It makes equal passwords hash differently.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Ask for Maya's notebook",
      intro:
        "Seven steps, one server. Watch which question each answer is about.",
      steps: [
        {
          title: "Store Maya's password",
          before:
            "Maya signs up. Fieldnotes has to recognize her password later without being able to read it.",
          after:
            "Read the stored text from left to right: the algorithm, its version, its cost (`m` is memory in KiB, `t` is passes, `p` is parallelism), the salt, then the hash. Checking a password repeats the work with the same salt and cost, and compares.",
          code: { file: "auth/passwords.ts", name: "hashPassword" },
          run: async (world) => {
            const start = performance.now();
            const hash = await hashPassword(demoPasswords.maya);
            const took = Math.round(performance.now() - start);
            recordWork(
              world,
              "Fieldnotes",
              `Hashed the password with Argon2id in ${took} ms`,
              hash,
            );
          },
        },
        {
          title: "Ask without saying who you are",
          before: "Maya's browser asks for her notes and sends no credentials.",
          after:
            "401 means “I don't know who you are”. HTTP requires the server to say how you could prove it, in `WWW-Authenticate`. Permission was never considered.",
          code: { file: "servers/fieldnotes.ts", name: "notebooks" },
          run: async (world) => {
            await browse(world, world.browsers.maya, { url: notesUrl });
          },
        },
        {
          title: "Send the wrong password",
          before: "Same request, with Maya's name and a guess.",
          after:
            "401 again: a claim to be Maya, not proven. The server does the same amount of hashing for a username that doesn't exist, so timing doesn't reveal who has an account.",
          code: { file: "auth/passwords.ts", name: "findUserByPassword" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              url: notesUrl,
              headers: withPassword("maya", "tide-pools"),
            });
          },
        },
        {
          title: "Send the right password",
          before: "Now the real one. Two checks have to pass.",
          after:
            "First the password, then the permission. Look at the `Authorization` header: base64 is an encoding, so anyone who sees this request has the password. Only HTTPS protects it.",
          code: { file: "servers/notebooks.ts", name: "answerNotebookRequest" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              url: notesUrl,
              headers: withPassword("maya"),
            });
          },
        },
        {
          title: "Priya asks, with her own password",
          before: "Priya's password is correct. She isn't on Maya's notebook.",
          after:
            "403 means “I know who you are, and no”. Signing in again would change nothing. A server that doesn't want to confirm the notebook exists may answer 404 here instead.",
          code: { file: "auth/permissions.ts", name: "mayDo" },
          run: async (world) => {
            await browse(world, world.browsers.priya, {
              url: notesUrl,
              headers: withPassword("priya"),
            });
          },
        },
        {
          title: "Leo reads the notebook",
          before: "Leo is a teammate on this notebook.",
          after:
            "Allowed. The same check ran for Maya, Priya and Leo, and gave different answers because the relationship to the notebook differs.",
          code: { file: "auth/permissions.ts", name: "mayDo" },
          run: async (world) => {
            await browse(world, world.browsers.leo, {
              url: notesUrl,
              headers: withPassword("leo"),
            });
          },
        },
        {
          title: "Leo deletes a note",
          before: "Same person, same notebook, same password, another action.",
          after:
            "Refused. Permission depends on three things together: who, which action, and which thing. That's why it can't be settled once at sign-in.",
          code: { file: "auth/permissions.ts", name: "mayDo" },
          run: async (world) => {
            await browse(world, world.browsers.leo, {
              method: "POST",
              url: `${notesUrl}/1/delete`,
              headers: withPassword("leo"),
            });
          },
        },
      ],
      takeaway:
        "Every request here cost a slow password check and put the password on the wire again. Lesson 2 fixes that by proving who you are once.",
    },
    {
      id: "fast-hash",
      title: "Steal a table of fast, unsalted hashes",
      intro:
        "Suppose Fieldnotes had stored a plain SHA-256 of each password, and someone copied the table.",
      question: {
        ask: "The attacker has a list of common passwords. How much hashing does it take to test the whole list against all three people?",
        options: [
          "One hash per password on the list, however many people there are",
          "One hash per password, per person",
          "It can't be done, because a hash can't be reversed",
        ],
        answer: 0,
      },
      steps: [
        {
          title: "Read the stolen table",
          before: "Three people, three SHA-256 hashes, no salt.",
          after:
            "Two rows are identical, so before guessing anything the attacker knows Leo and Priya use the same password.",
          code: { file: "auth/crypto.ts", name: "sha256" },
          run: async (world) => {
            const rows = await Promise.all(
              world.users.map(
                async ({ id }) =>
                  `${id.padEnd(6)} ${await sha256(demoPasswords[id])}`,
              ),
            );
            world.attacker.tokens["Stolen table (SHA-256)"] = lines(rows);
            recordWork(world, "Attacker", "Copied the user table", lines(rows));
          },
        },
        {
          title: "Look the hashes up",
          before:
            "Nobody reverses a hash. The attacker hashes likely passwords and compares the results.",
          after:
            "One pass over the list cracked two people, in a fraction of a millisecond. The hashed list can be prepared in advance and reused against every site that stores passwords this way.",
          run: async (world) => {
            const start = performance.now();
            const known = new Map<string, string>();
            for (const word of commonPasswords) {
              known.set(await sha256(word), word);
            }
            const took = performance.now() - start;
            const rows = await Promise.all(
              world.users.map(async ({ id }) => {
                const word = known.get(await sha256(demoPasswords[id]));
                return `${id.padEnd(6)} ${word ?? "not on the list"}`;
              }),
            );
            recordWork(
              world,
              "Attacker",
              `Hashed ${commonPasswords.length} common passwords in ${took.toFixed(2)} ms, then looked up all three people`,
              lines(rows),
            );
          },
        },
      ],
      takeaway:
        "Hashing alone isn't enough. A fast hash makes guesses cheap, and without a salt one guess counts against everybody.",
    },
    {
      id: "slow-hash",
      title: "Steal the real table",
      intro:
        "The same theft against what Fieldnotes really stores: Argon2id with a salt per person.",
      question: {
        ask: "Leo and Priya still use `sunshine1`, which is on the attacker's list. What happens?",
        options: [
          "The salt keeps both passwords safe",
          "Both are still found, but every guess is slow and counts against one person only",
          "Finding Leo's reveals Priya's, since they're the same password",
        ],
        answer: 1,
      },
      steps: [
        {
          title: "Read the stolen table",
          before: "Same people, same passwords, stored properly.",
          after:
            "Leo's and Priya's rows look unrelated now. The salts are right there in the table, and they don't need to be secret: their job is to make every row a separate problem.",
          code: { file: "auth/passwords.ts", name: "hashPassword" },
          run: async (world) => {
            const table = lines(
              world.users.map(
                ({ id, passwordHash }) => `${id.padEnd(6)} ${passwordHash}`,
              ),
            );
            world.attacker.tokens["Stolen table (Argon2id)"] = table;
            recordWork(world, "Attacker", "Copied the user table", table);
          },
        },
        {
          title: "Try the same list",
          before:
            "With a salt per person, each guess has to be hashed again for each row.",
          after:
            "The weak password still falls: salting and slowness raise the price of a guess, and a password on every list needs only a few. That's why sites also refuse known-leaked passwords and ask for a second factor.",
          run: async (world) => {
            let guesses = 0;
            const rows: string[] = [];
            const start = performance.now();
            for (const { id, passwordHash } of world.users) {
              let found = "not on the list";
              for (const word of commonPasswords) {
                guesses += 1;
                if (await Bun.password.verify(word, passwordHash)) {
                  found = word;
                  break;
                }
              }
              rows.push(`${id.padEnd(6)} ${found}`);
            }
            const each = (performance.now() - start) / guesses;
            recordWork(
              world,
              "Attacker",
              `Made ${guesses} guesses at about ${each.toFixed(0)} ms each`,
              lines(rows),
            );
          },
        },
      ],
      takeaway:
        "The salt stops shared and precomputed work. The slow, memory-hungry function makes each remaining guess expensive. Neither saves a password that's on everybody's list.",
    },
    {
      id: "missing-check",
      title: "Forget the second question",
      intro:
        "Fieldnotes still checks passwords, but someone forgot the permission check on this route.",
      question: {
        ask: "Priya signs in with her own password and asks for Maya's notebook by its address. What does she get?",
        options: [
          "401, because the notebook isn't hers",
          "403, because she isn't a teammate",
          "200, and Maya's notes",
        ],
        answer: 2,
      },
      steps: [
        {
          title: "Priya asks for Maya's notes",
          before: "Watch how many checks run.",
          after:
            "One check, and it passed: she really is Priya. Nothing in a log looks wrong, since every request came from a signed-in user.",
          code: { file: "servers/notebooks.ts", name: "answerNotebookRequest" },
          run: async (world) => {
            world.mistakes.add("skip-permission-check");
            await browse(world, world.browsers.priya, {
              url: notesUrl,
              headers: withPassword("priya"),
            });
          },
        },
        {
          title: "Put the check back",
          before: "The identical request, with the permission check restored.",
          after:
            "403. Hiding the link in the interface would not have helped, because Priya can type the address. The server has to check on every request.",
          code: { file: "auth/permissions.ts", name: "mayDo" },
          run: async (world) => {
            world.mistakes.clear();
            await browse(world, world.browsers.priya, {
              url: notesUrl,
              headers: withPassword("priya"),
            });
          },
        },
      ],
      takeaway:
        "This is broken access control, the first entry in OWASP's Top 10. Good authentication does nothing to prevent it.",
    },
  ],
  compare: [
    {
      title: "Ways to prove who you are",
      columns: ["Method", "What it gives you", "Choose it when"],
      rows: [
        [
          "Password you store",
          "Works everywhere. You own the leaks, resets, guessing attempts and support",
          "You have to, and then with a second factor",
        ],
        [
          "Someone else's sign-in (OpenID Connect, lesson 5)",
          "You never see a password. You depend on the provider",
          "People already have an account there, which covers most work apps",
        ],
        [
          "Passkey (WebAuthn)",
          "The device signs a challenge with a private key. Nothing reusable leaves it, and it won't work on a look-alike site",
          "You run your own sign-in and are building it today",
        ],
        [
          "Password on every request (Basic)",
          "No state at all. The password is exposed each time",
          "Rarely: an internal tool or a script, over HTTPS",
        ],
      ],
    },
  ],
  production: [
    "HTTPS everywhere. This demo uses plain HTTP, so its passwords cross your own machine in the open.",
    "Limits on sign-in attempts, per account and per address. This demo lets you guess forever.",
    "A check of new passwords against known leaks, and a second factor.",
    "Usually, a provider or a maintained library for all of the above. The permission check stays yours: nobody else knows who may read which notebook.",
  ],
  sources: [
    {
      label: "RFC 9110 §15.5.2 and §15.5.4",
      url: "https://www.rfc-editor.org/rfc/rfc9110#section-15.5.2",
      about: "401, its required header, and 403 or 404",
    },
    {
      label: "RFC 7617",
      url: "https://www.rfc-editor.org/rfc/rfc7617#section-4",
      about: "Basic authentication and its weaknesses",
    },
    {
      label: "OWASP: Password Storage",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
      about: "Argon2id settings and salts",
    },
    {
      label: "OWASP Top 10: Broken Access Control",
      url: "https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/",
      about: "The missing check, at scale",
    },
    {
      label: "WebAuthn",
      url: "https://www.w3.org/TR/webauthn-3/",
      about: "Passkeys, which this lab leaves out",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    {
      party: "Fieldnotes",
      name: "User table",
      value: lines(
        world.users.map(
          ({ id, passwordHash }) => `${id.padEnd(6)} ${passwordHash}`,
        ),
      ),
    },
    ...noteHoldings(world, "Fieldnotes"),
  ],
};
