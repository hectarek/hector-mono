import { origins, partyAt } from "./origins";
import { type Browser, send, type World } from "./world";

// A stand-in for a browser, small enough to see into. A real one hides HttpOnly
// cookies from the page and follows redirects by itself, so a page can't show
// you either. This one keeps the few cookie rules the lessons need.

type BrowserRequest = {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  form?: Record<string, string>;
  // The page the request starts from. Fieldnotes' own, unless a lesson says not.
  fromPage?: string;
};

export async function browse(
  world: World,
  browser: Browser,
  { method, url, headers = {}, form, fromPage }: BrowserRequest,
): Promise<Response> {
  const verb = method ?? (form ? "POST" : "GET");
  const target = new URL(url);
  // Anything before an @ in an address is a username, and the site is what
  // comes after it. Browsers drop it before sending. Lesson 4 abuses it.
  target.username = "";
  target.password = "";
  const pageOrigin = fromPage ?? origins.fieldnotes;
  const request = new Request(target, {
    method: verb,
    headers,
    body: form ? new URLSearchParams(form) : undefined,
  });

  // The browser writes Origin itself. A page can't change it, which is what
  // makes it worth checking on the server.
  if (verb !== "GET") request.headers.set("origin", pageOrigin);

  // Real browsers compare registrable domains (example.com). Comparing hosts
  // gives the same answer for the two hosts used here.
  const crossSite = new URL(pageOrigin).hostname !== target.hostname;
  const cookies = browser.cookies.filter(
    (cookie) =>
      cookie.host === target.hostname &&
      // A Lax cookie does go along when someone follows a plain link (a GET)
      // from another site. It stays home for a cross-site POST.
      (!crossSite || verb === "GET" || cookie.sameSite === "None"),
  );
  if (cookies.length > 0) {
    request.headers.set(
      "cookie",
      cookies.map(({ name, value }) => `${name}=${value}`).join("; "),
    );
  }

  const response = await send(
    world,
    browser.party,
    partyAt(target.href),
    request,
  );
  for (const header of response.headers.getSetCookie()) {
    keepCookie(browser, target.hostname, header);
  }
  if (verb === "GET") browser.address = target.href;
  browser.redirectedTo = response.headers.get("location");
  return response;
}

// A redirect is only an answer that says "go here next". The browser carries
// everything in that address from one server to the other, which is how two
// servers that never talk to each other can pass a code along.
export async function followRedirect(
  world: World,
  browser: Browser,
): Promise<Response> {
  if (!browser.redirectedTo) throw new Error("Expected a redirect here");
  return browse(world, browser, { url: browser.redirectedTo });
}

function keepCookie(browser: Browser, host: string, header: string): void {
  const [pair = "", ...attributes] = header.split("; ");
  const split = pair.indexOf("=");
  const name = pair.slice(0, split);
  browser.cookies = browser.cookies.filter((cookie) => cookie.name !== name);
  // Max-Age=0 is how a server deletes a cookie: there's no "remove" header.
  if (attributes.includes("Max-Age=0")) return;
  const sameSite = attributes.find((part) => part.startsWith("SameSite="));
  browser.cookies.push({
    name,
    value: pair.slice(split + 1),
    host,
    sameSite: sameSite?.slice("SameSite=".length) ?? "Lax",
  });
}
