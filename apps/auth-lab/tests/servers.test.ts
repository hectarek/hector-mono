import { beforeEach, expect, test } from "bun:test";
import { clientHeader } from "../lab/auth/clients";
import { browse, followRedirect } from "../lab/browser";
import {
  approve,
  callFieldnotes,
  logIn,
  startLogIn,
  stopBeforeCallback,
} from "../lab/lessons/oauth-steps";
import { origins } from "../lab/origins";
import { demoPasswords, giveAccountsAKey, type World } from "../lab/world";
import { createTestWorld } from "./_lab";

// Rules of the servers that no lesson step runs into.

let world: World;

beforeEach(async () => {
  world = await createTestWorld();
  await giveAccountsAKey(world);
});

const sentBackWith = () =>
  new URL(world.browsers.maya.redirectedTo ?? "").searchParams;

test("a code redeemed twice at the same moment works once", async () => {
  const { maya } = world.browsers;
  const code = await stopBeforeCallback(world, maya, "maya");
  const [session] = world.sessions.values();
  const redeem = () =>
    world.network(
      new Request(`${origins.accounts}/token`, {
        method: "POST",
        headers: clientHeader(world, "fieldnotes-web"),
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: `${origins.fieldnotes}/callback`,
          code_verifier: session?.pending?.verifier ?? "",
        }),
      }),
    );
  const answers = await Promise.all([redeem(), redeem()]);
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
});

test("no tokens for a server Accounts doesn't know", async () => {
  const { maya } = world.browsers;
  world.settings.resource = "https://made-up.example";
  await startLogIn(world, maya);
  await followRedirect(world, maya);
  expect(sentBackWith().get("error")).toBe("invalid_target");
});

test("another site can't press Allow for someone who is signed in", async () => {
  const { maya } = world.browsers;
  world.settings.singleSignOn = true;
  await logIn(world, maya, "maya");
  await startLogIn(world, maya);
  const params = new URL(maya.redirectedTo ?? "").searchParams;
  const response = await browse(world, maya, {
    url: `${origins.accounts}/authorize`,
    fromPage: origins.attacker,
    form: Object.fromEntries(params),
  });
  expect(response.status).toBe(403);
});

test("more scope than before shows the page again", async () => {
  const { maya } = world.browsers;
  world.settings.singleSignOn = true;
  await logIn(world, maya, "maya");
  world.settings.scope = "notes:read notes:write";
  await startLogIn(world, maya);
  const page = await followRedirect(world, maya);
  expect(page.status).toBe(200);
});

test("signing out of Accounts takes an ID token and a registered address", async () => {
  const { maya } = world.browsers;
  world.settings.singleSignOn = true;
  world.settings.scope = "openid notes:read";
  await logIn(world, maya, "maya");
  await browse(world, maya, { url: `${origins.accounts}/logout` });
  expect(world.accountsSessions.size).toBe(1);

  await callFieldnotes(world, maya, "/sign-out-everywhere", "POST");
  const address = new URL(maya.redirectedTo ?? "");
  const elsewhere = new URL(address);
  elsewhere.searchParams.set("post_logout_redirect_uri", origins.attacker);
  const refused = await browse(world, maya, { url: elsewhere.href });
  expect(refused.status).toBe(400);
  expect(world.accountsSessions.size).toBe(1);

  await browse(world, maya, { url: address.href });
  expect(world.accountsSessions.size).toBe(0);
});

test("a link can't sign anyone out of Fieldnotes", async () => {
  const { maya } = world.browsers;
  await logIn(world, maya, "maya");
  for (const path of ["/sign-out", "/sign-out-everywhere"]) {
    const response = await callFieldnotes(world, maya, path);
    expect(response.status).toBe(404);
  }
  expect((await callFieldnotes(world, maya, "/my-notes")).status).toBe(200);
});

test("a link can't delete a note, though the cookie comes with it", async () => {
  const { maya } = world.browsers;
  await browse(world, maya, {
    url: `${origins.fieldnotes}/sign-in`,
    fromPage: origins.fieldnotes,
    form: { username: "maya", password: demoPasswords.maya },
  });
  const notes = world.notebooks[0]?.notes.length;
  const response = await browse(world, maya, {
    url: `${origins.fieldnotes}/notebooks/tide-pools/notes/1/delete`,
    fromPage: origins.attacker,
  });
  expect(response.status).toBe(200);
  expect(world.notebooks[0]?.notes).toHaveLength(notes ?? 0);
});

test("Fieldnotes makes one user for each person, however often they sign in", async () => {
  const { maya, leo } = world.browsers;
  world.settings.scope = "openid profile notes:read";
  await logIn(world, maya, "maya");
  await logIn(world, maya, "maya");
  await startLogIn(world, leo);
  await followRedirect(world, leo);
  await approve(world, leo, "leo");
  await followRedirect(world, leo);
  expect(world.members.map(({ id, sub }) => [id, sub])).toEqual([
    ["user-1", "maya"],
    ["user-2", "leo"],
  ]);
});
