import type { LabEvent } from "../events";
import { origins } from "../origins";
import { demoPasswords, type World } from "../world";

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

export async function resultPage(
  response: Response,
  events: LabEvent[],
): Promise<Response> {
  const checks = events.flatMap((event) =>
    event.type === "check"
      ? [`<li>${event.passed ? "Yes" : "No"}: ${escapeHtml(event.text)}</li>`]
      : [],
  );
  return page(
    response.ok
      ? "Fieldnotes did it"
      : `Fieldnotes refused (${response.status})`,
    `<p>Answer: <code>${escapeHtml(await response.clone().text())}</code></p>
<h2>What Fieldnotes checked</h2><ul>${checks.join("")}</ul>
<p><a href="${origins.fieldnotes}">Back to Fieldnotes</a></p>`,
    response,
  );
}

// The attacker's site. The form needs nothing from Fieldnotes: any page can
// point a form at any address, and the visitor's browser sends it.
export function attackerSite(): Response {
  return page(
    "Free tide tables!",
    `<p>This page is on another site. Its button is a form aimed at Fieldnotes. A real one would send itself as soon as the page loads.</p>
<form method="post" action="${origins.fieldnotes}/notebooks/tide-pools/notes/1/delete">
<button>Get my tide table</button></form>`,
  );
}
