import { browse } from "../browser";
import type { Lesson } from "../lesson";
import { origins } from "../origins";
import { type Browser, demoPasswords, recordWork, type World } from "../world";
import { browserHoldings, noteHoldings } from "./holdings";

const notesUrl = `${origins.fieldnotes}/notebooks/tide-pools/notes`;

async function signInAsMaya(world: World): Promise<void> {
  await browse(world, world.browsers.maya, {
    url: `${origins.fieldnotes}/sign-in`,
    form: { username: "maya", password: demoPasswords.maya },
  });
}

async function readNotes(world: World, browser: Browser): Promise<void> {
  await browse(world, browser, { url: notesUrl });
}

// What the attacker's page makes Maya's browser do.
async function sendForgedDelete(world: World): Promise<void> {
  await browse(world, world.browsers.maya, {
    method: "POST",
    url: `${notesUrl}/1/delete`,
    fromPage: origins.attacker,
  });
}

function copyCookie(from: Browser, to: Browser): void {
  to.cookies = from.cookies.map((cookie) => ({ ...cookie }));
}

export const sessions: Lesson = {
  id: "sessions",
  title: "Sessions and cookies",
  summary: "Proving who you are once, and remembering it",
  problem: [
    "HTTP has no memory. Each request arrives alone, so after sign-in something has to connect the next request to it.",
    "A session does that. After checking the password once, the server makes up a long random ID, writes down whose it is, and gives the ID to the browser in a cookie. The browser sends it back by itself.",
    "The ID is now as good as the password until the session ends. Most of this lesson is about that sentence.",
  ],
  terms: [
    {
      term: "Session ID",
      meaning:
        "A random value that means nothing by itself. The server's table says what it stands for.",
    },
    {
      term: "Cookie",
      meaning:
        "A value a server asks the browser to keep and send back on later requests to the same host.",
    },
    {
      term: "Bearer credential",
      meaning:
        "Anything that works for whoever holds it, like cash. Session cookies are one, and so are most tokens.",
    },
    {
      term: "Site and origin",
      meaning:
        "An origin is scheme, host and port. A site is wider: `app.example.com` and `www.example.com` are two origins on one site. `SameSite` cookies go by site.",
    },
    {
      term: "Same-origin policy and CORS",
      meaning:
        "A page's script can't read an answer from another origin, unless that server says it may, with CORS headers. CORS lets more through. It never blocks a request that a plain form could send, so it's no defense against CSRF.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Sign in, stay signed in, sign out",
      intro:
        "Watch the panel of who holds what. The cookie and the table row appear together and should go together.",
      steps: [
        {
          title: "Open the sign-in page",
          before: "Maya hasn't signed in. Fieldnotes starts a session anyway.",
          after:
            "Many apps do this to hold a cart or a half-filled form. The row belongs to nobody yet. Remember this ID.",
          code: { file: "auth/sessions.ts", name: "startSession" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              url: `${origins.fieldnotes}/sign-in`,
            });
          },
        },
        {
          title: "Sign in",
          before: "Maya sends her password, for the only time.",
          after:
            "She got a different ID, and the old row is gone. In the cookie, `HttpOnly` hides it from scripts and `SameSite=Lax` keeps it off other sites' forms. The table stores a hash of the ID, so a stolen table isn't a pile of working cookies.",
          code: { file: "servers/fieldnotes.ts", name: "signIn" },
          run: signInAsMaya,
        },
        {
          title: "Read the notes",
          before: "No password this time.",
          after:
            "The browser attached the cookie without being asked. The server hashed it, found the row, and learned it's Maya. Then the permission check from lesson 1 ran as before: a session answers only the first question.",
          code: { file: "auth/sessions.ts", name: "findSession" },
          run: (world) => readNotes(world, world.browsers.maya),
        },
        {
          title: "Add a note",
          before: "This request changes something, so one more check runs.",
          after:
            "The browser wrote the `Origin` header, and a page can't change it. Fieldnotes compares it with its own address before doing anything.",
          code: { file: "servers/fieldnotes.ts", name: "cameFromOurOwnPage" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              url: notesUrl,
              form: { text: "Two hermit crabs trading shells." },
            });
          },
        },
        {
          title: "Sign out",
          before: "Two things have to happen, in two places.",
          after:
            "The server deleted the row, and told the browser to drop the cookie by setting it again with `Max-Age=0`. Only the first one matters for security.",
          code: { file: "servers/fieldnotes.ts", name: "signOut" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              method: "POST",
              url: `${origins.fieldnotes}/sign-out`,
            });
          },
        },
        {
          title: "Read the notes again",
          before: "Same address as before.",
          after: "Back to 401. The server has forgotten her.",
          code: { file: "servers/fieldnotes.ts", name: "whoHasSession" },
          run: (world) => readNotes(world, world.browsers.maya),
        },
      ],
      takeaway:
        "The browser holds a random ID and the server holds the meaning. Because the meaning lives in one place, the server can change or end it at any moment.",
    },
    {
      id: "copied-cookie",
      title: "Copy the cookie",
      intro:
        "Maya is signed in. Malware, a shared computer or a leaked log gives someone else her cookie.",
      question: {
        ask: "The attacker sends Maya's cookie from another computer. Later, Maya signs out on hers. What can the attacker do?",
        options: [
          "Nothing at any point: the cookie is tied to Maya's browser",
          "Act as Maya until she signs out, then nothing",
          "Act as Maya until the cookie's Max-Age runs out, even after she signs out",
        ],
        answer: 1,
      },
      prepare: signInAsMaya,
      steps: [
        {
          title: "Use the copy",
          before: "The attacker has the cookie and no password.",
          after:
            "200, as Maya. Nothing in the request tells the server that this isn't her browser. That's what bearer credential means.",
          code: { file: "auth/sessions.ts", name: "readSessionCookie" },
          run: async (world) => {
            copyCookie(world.browsers.maya, world.attacker);
            await readNotes(world, world.attacker);
          },
        },
        {
          title: "Maya signs out",
          before: "On her own computer, knowing nothing of the copy.",
          after:
            "Her browser dropped its cookie. The attacker's copy is still there, since no server can reach into another computer. But the row it pointed to is gone.",
          code: { file: "auth/sessions.ts", name: "endSession" },
          run: async (world) => {
            await browse(world, world.browsers.maya, {
              method: "POST",
              url: `${origins.fieldnotes}/sign-out`,
            });
          },
        },
        {
          title: "Use the copy again",
          before: "The same cookie, byte for byte.",
          after:
            "401 on the very next request. A “sign out everywhere” button deletes all of a person's rows and works the same way. Keep this in mind for lesson 3, where nothing on the server can be deleted.",
          code: { file: "auth/sessions.ts", name: "findSession" },
          run: (world) => readNotes(world, world.attacker),
        },
      ],
      takeaway:
        "You can't stop a bearer credential from being copied, so you limit the damage: short lifetimes, a way to end it on the server, and a fresh sign-in before anything serious.",
    },
    {
      id: "forged-request",
      title: "Forge a request from another site",
      intro:
        "Maya is signed in and visits an attacker's page. The page can't read her cookie. It holds a form aimed at Fieldnotes, and submits it.",
      question: {
        ask: "The attacker never sees the cookie. Can the page delete one of Maya's notes?",
        options: [
          "No: a page can't send requests to another site",
          "No: without the cookie, the attacker isn't signed in",
          "Yes, if the browser attaches the cookie and the server checks nothing else",
        ],
        answer: 2,
      },
      steps: [
        {
          title: "Maya signs in, without protection",
          before:
            "The cookie is set with `SameSite=None`, and the Origin check is off. That was the old default for every cookie.",
          after: "An ordinary sign-in. Note the `SameSite` in the panel.",
          code: { file: "auth/sessions.ts", name: "sessionCookie" },
          run: async (world) => {
            world.sessionSettings = { sameSite: "None", checkOrigin: false };
            await signInAsMaya(world);
          },
        },
        {
          title: "The attacker's page submits its form",
          before: "Maya only opened a page. Her browser does the rest.",
          after:
            "The note is gone. Maya's browser sent it, with Maya's cookie, so to Fieldnotes it is Maya. The attacker never learned the cookie and never saw the answer, and needed neither. The same-origin policy only hides the answer. Look at `Origin`: the evidence was there.",
          code: { file: "lessons/02-sessions.ts", name: "sendForgedDelete" },
          run: sendForgedDelete,
        },
        {
          title: "Try it against SameSite=Lax",
          before:
            "Maya signs in again and gets a `Lax` cookie. Then the same form is sent.",
          after:
            "The browser kept the cookie home, so Fieldnotes saw a stranger. `Lax` still sends it when someone follows a link here, which is why a GET must never change anything.",
          code: { file: "browser.ts", name: "browse" },
          run: async (world) => {
            world.sessionSettings = { sameSite: "Lax", checkOrigin: false };
            await signInAsMaya(world);
            await sendForgedDelete(world);
          },
        },
        {
          title: "Try it against the Origin check",
          before:
            "Back to `SameSite=None`, which some embedded apps need. This time the server checks `Origin`.",
          after:
            "The cookie arrived, and the server refused before looking at it. Use both: `SameSite` doesn't stop another subdomain of your own site, and this check does.",
          code: { file: "servers/fieldnotes.ts", name: "cameFromOurOwnPage" },
          run: async (world) => {
            world.sessionSettings = { sameSite: "None", checkOrigin: true };
            await signInAsMaya(world);
            await sendForgedDelete(world);
          },
        },
      ],
      takeaway:
        "This is cross-site request forgery (CSRF). It works because the browser attaches cookies by itself. A token your own code adds to a header isn't attached that way, so this attack doesn't apply to it.",
    },
    {
      id: "planted-session",
      title: "Plant a session before sign-in",
      intro:
        "This time the attacker gives Maya an ID instead of stealing hers. Fieldnotes makes the mistake of keeping the same ID through sign-in.",
      question: {
        ask: "The attacker opens the sign-in page, gets an ID that belongs to nobody, and plants it in Maya's browser. She signs in. What does the attacker have?",
        options: [
          "A signed-in session as Maya",
          "An ID that still belongs to nobody",
          "Nothing, since the server would notice two browsers",
        ],
        answer: 0,
      },
      steps: [
        {
          title: "The attacker collects an ID",
          before: "Anyone can open the sign-in page.",
          after: "A real session ID that belongs to nobody.",
          code: { file: "auth/sessions.ts", name: "startSession" },
          run: async (world) => {
            world.mistakes.add("keep-session-id");
            await browse(world, world.attacker, {
              url: `${origins.fieldnotes}/sign-in`,
            });
          },
        },
        {
          title: "Plant it, and Maya signs in",
          before:
            "Planting a cookie takes a foothold, such as control of another subdomain. Then Maya signs in as she always does.",
          after:
            "No `Set-Cookie` in the answer. The server marked the existing row as Maya's, and two browsers hold that ID.",
          code: { file: "servers/fieldnotes.ts", name: "signIn" },
          run: async (world) => {
            copyCookie(world.attacker, world.browsers.maya);
            recordWork(
              world,
              "Attacker",
              "Planted its own session ID in Maya's browser",
            );
            await signInAsMaya(world);
          },
        },
        {
          title: "The attacker reads the notes",
          before: "With the ID it had all along.",
          after: "Signed in as Maya, with nothing stolen from her.",
          run: (world) => readNotes(world, world.attacker),
        },
        {
          title: "Do it again, with a new ID at sign-in",
          before:
            "The whole attack once more. Now Fieldnotes replaces the ID when Maya signs in.",
          after:
            "Maya got an ID the attacker has never seen, and the planted one stopped working. One line of code decides this.",
          code: { file: "servers/fieldnotes.ts", name: "signIn" },
          run: async (world) => {
            world.mistakes.clear();
            await browse(world, world.attacker, {
              url: `${origins.fieldnotes}/sign-in`,
            });
            copyCookie(world.attacker, world.browsers.maya);
            await signInAsMaya(world);
            await readNotes(world, world.attacker);
          },
        },
      ],
      takeaway:
        "This is session fixation. Change the session ID whenever someone's privileges change: at sign-in, and again when they confirm their password for something sensitive.",
    },
  ],
  inYourBrowser: {
    intro:
      "`SameSite` is enforced by the browser, and everything above used a stand-in for one. See the real thing, in Chrome or Edge. Safari and Firefox may treat the `SameSite=None` cookie differently on a plain HTTP address like this one. Starting a flow above resets the servers, which signs you out there too.",
    steps: [
      "Open Fieldnotes, leave `SameSite=None` chosen, and sign in as Maya.",
      "Follow the link to the other site and press its button. Note 1 is deleted.",
      "Go back, sign out, and sign in again with `SameSite=Lax`. Press the other site's button again: no cookie arrives.",
      "Try `SameSite=None` with the Origin check on.",
      "In the developer tools, look at the cookie under Application. Then type `document.cookie` in the console: `HttpOnly` hides the session cookie.",
    ],
    url: origins.fieldnotes,
  },
  compare: [
    {
      title: "Where to keep the session",
      columns: ["Approach", "What it gives you", "Choose it when"],
      rows: [
        [
          "Random ID, row on the server",
          "Ends the moment you delete the row. Every request looks it up",
          "By default, for a web app with its own server",
        ],
        [
          "Signed data in the cookie (such as a JWT)",
          "No lookup. A copy keeps working until it expires, whatever you do",
          "Lookups really are the bottleneck, and a few minutes of leftover access is acceptable",
        ],
        [
          "Token in `localStorage`",
          "Not attached by itself, so no CSRF. Any script on the page can read and send it away",
          "Avoid it for anything that matters. Lesson 6 shows the alternative",
        ],
      ],
    },
  ],
  production: [
    "HTTPS with `Secure`, and a name starting with `__Host-`, which makes the browser refuse a copy planted by another subdomain. This demo runs on plain HTTP, so it leaves out the name, and sets `Secure` only where `SameSite=None` requires it.",
    "Sessions in Redis or a database, so they survive a restart and work across several servers. Here they're a `Map` in memory.",
    "Two time limits: one for being idle and one for total age. This demo has only the second.",
    "Usually, your framework's session library. What to check in one: does it change the ID at sign-in, and can you end a session from the server?",
  ],
  sources: [
    {
      label: "RFC 6265bis (draft)",
      url: "https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis",
      about: "SameSite, HttpOnly, Secure and __Host-",
    },
    {
      label: "RFC 6265 §8.5",
      url: "https://www.rfc-editor.org/rfc/rfc6265#section-8.5",
      about: "Cookies ignore the port",
    },
    {
      label: "OWASP: Session Management",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html",
      about: "Random IDs, changing them, and time limits",
    },
    {
      label: "OWASP: CSRF Prevention",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html",
      about: "Why SameSite is one layer and not the whole defense",
    },
    {
      label: "MDN: CORS",
      url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS",
      about: "What needs permission across origins, and what is sent anyway",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    ...[...world.sessions].map(([idHash, { userId, expiresAt }]) => ({
      party: "Fieldnotes" as const,
      name: `Session row (${userId ?? "nobody yet"})`,
      value: `SHA-256 of the ID: ${idHash}\nends at ${new Date(expiresAt).toLocaleTimeString("en-US", { timeStyle: "short" })}`,
    })),
    ...noteHoldings(world, "Fieldnotes"),
  ],
};
