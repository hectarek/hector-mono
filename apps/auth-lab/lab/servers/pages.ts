import type { Client } from "../auth/clients";
import type { LabEvent } from "../events";
import { origins } from "../origins";
import { demoPasswords, type World } from "../world";
import { reply } from "./replies";

// The few plain pages you open in your own browser, in lesson 2.

function page(title: string, body: string, response?: Response): Response {
  const headers = new Headers(response?.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>${title}</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui;max-width:36rem;margin:3rem auto;padding:0 1rem}
form{margin:.5rem 0}label{display:block}button{font:inherit;padding:.3rem .8rem}</style>
<h1>${title}</h1>${body}</html>`,
    { status: response?.status ?? 200, headers },
  );
}

// Anything a person typed has to be escaped before it goes into a page, or it
// can carry a script. HttpOnly keeps that script from reading the cookie, but
// it could still send requests as the person.
const escapeHtml = (text: string) => Bun.escapeHTML(text);

export function homePage(world: World, userId: string | null): Response {
  if (!userId) {
    return page(
      "Fieldnotes",
      `<p>You're signed out. Sign in as Maya, and choose how Fieldnotes protects the session.</p>
<form method="post" action="/sign-in">
<input type="hidden" name="username" value="maya">
<input type="hidden" name="password" value="${demoPasswords.maya}">
<label><input type="radio" name="demo-same-site" value="None" checked> SameSite=None: the cookie goes with every request</label>
<label><input type="radio" name="demo-same-site" value="Lax"> SameSite=Lax: other sites' forms go without it</label>
<label><input type="checkbox" name="demo-check-origin"> Check the Origin header too</label>
<p><button>Sign in as Maya</button></p></form>`,
    );
  }
  const notes = world.notebooks[0]?.notes ?? [];
  return page(
    "Fieldnotes",
    `<p>Signed in as <strong>${escapeHtml(userId)}</strong>. Cookie: SameSite=${world.sessionSettings.sameSite}. Origin check: ${world.sessionSettings.checkOrigin ? "on" : "off"}.</p>
<h2>Tide pools</h2><ul>${notes.map(({ id, text }) => `<li>Note ${escapeHtml(id)}: ${escapeHtml(text)}</li>`).join("")}</ul>
<p>Now visit <a href="${origins.attacker}">the other site</a>, then come back here.</p>
<form method="post" action="/sign-out"><button>Sign out</button></form>`,
  );
}

// Accounts' page: who is asking, for what, and a form that posts back every
// parameter it was opened with.
export function consentPage(
  client: Client,
  scopes: string[],
  params: URLSearchParams,
  // Who is signed in to Accounts in this browser, if anyone.
  signedInAs: string | null,
): Response {
  const hidden = [...params].map(
    ([name, value]) =>
      `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
  );
  return page(
    "Accounts",
    `<p><strong>${escapeHtml(client.name)}</strong> asks for:</p>
<ul>${scopes.map((scope) => `<li><code>${escapeHtml(scope)}</code></li>`).join("")}</ul>
<p>${
      signedInAs
        ? `You're signed in to Accounts as ${escapeHtml(signedInAs)}, so it doesn't ask for a password.`
        : "Look at the address bar: this is another origin, and Fieldnotes never sees a password typed here. The lab fills it in for you."
    }</p>
<form method="post" action="/authorize">${hidden.join("")}${
      signedInAs
        ? ""
        : `
<input type="hidden" name="username" value="maya">
<input type="hidden" name="password" value="${demoPasswords.maya}">`
    }
<button name="decision" value="allow">${signedInAs ? "Allow" : "Sign in as Maya and allow"}</button>
<button name="decision" value="refuse">Refuse</button></form>`,
  );
}

// The start of lesson 11's trip in a real browser.
export function wholeRequestPage(world: World): Response {
  const checker =
    world.settings.permissionsFrom === "openfga"
      ? "the OpenFGA server"
      : "the small checker in this app, since OpenFGA isn't running";
  return page(
    "Fieldnotes, with everything on",
    `<p>Everyone is signed out, and permissions come from ${checker}.</p>
${wholeRequestLinks}`,
  );
}

const wholeRequestLinks = `<ul>
<li><a href="/login">Sign in through Accounts</a></li>
<li><a href="/my-summary">Get a summary</a></li>
<li><a href="/my-notes">Read my notes directly</a> (refused: the token is for the Summary service)</li></ul>
<form method="post" action="/sign-out"><button>Sign out of Fieldnotes</button></form>
<form method="post" action="/sign-out-everywhere"><button>Sign out of Accounts too</button></form>`;

export async function resultPage(
  world: World,
  response: Response,
  events: LabEvent[],
): Promise<Response> {
  const checks = events.flatMap((event) =>
    event.type === "check"
      ? [
          `<li>${event.by}: ${escapeHtml(event.text)} <strong>${event.passed ? "Yes" : "No"}</strong></li>`,
        ]
      : [],
  );
  return page(
    response.ok
      ? "Fieldnotes did it"
      : `Fieldnotes refused (${response.status})`,
    `<p>Answer: <code>${escapeHtml(await response.clone().text())}</code></p>
<h2>What was checked</h2><ul>${checks.join("")}</ul>
${world.provider ? wholeRequestLinks : `<p><a href="${origins.fieldnotes}">Back to Fieldnotes</a></p>`}`,
    response,
  );
}

// The attacker's site. The form needs nothing from Fieldnotes: any page can
// point a form at any address, and the visitor's browser sends it.
export function attackerSite(world: World, request: Request): Response {
  // Lesson 4 and 5: people get sent here with a code in the address.
  const code = new URL(request.url).searchParams.get("code");
  if (code) {
    world.attacker.tokens["Code that arrived"] = code;
    return reply(200, { thanks: "for the code" });
  }
  return page(
    "Free tide tables!",
    `<p>This page is on another site. Its button is a form aimed at Fieldnotes. A real one would send itself as soon as the page loads.</p>
<form method="post" action="${origins.fieldnotes}/notebooks/tide-pools/notes/1/delete">
<button>Get my tide table</button></form>`,
  );
}
