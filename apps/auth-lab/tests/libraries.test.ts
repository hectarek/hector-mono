import { beforeEach, describe, expect, test } from "bun:test";
import * as client from "openid-client";
import { browse } from "../lab/browser";
import { approve } from "../lab/lessons/oauth-steps";
import { origins } from "../lab/origins";
import {
  beginSignIn,
  configure,
  fetchAs,
  finishSignIn,
} from "../lab/with-libraries";
import { giveAccountsAKey, type World } from "../lab/world";
import { createTestWorld } from "./_lab";

// openid-client is a certified client that knows nothing about this lab. If the
// hand-written Accounts server gets the protocol wrong, it fails here.

let world: World;
let config: client.Configuration;

async function signIn(scope: string, resource: string) {
  const { maya } = world.browsers;
  const started = await beginSignIn(config, scope, resource);
  await browse(world, maya, { url: started.address });
  await approve(world, maya, "maya");
  return { started, callback: maya.redirectedTo ?? "" };
}

function configureAs(clientId: "summary-service" | "notes-api") {
  const other = new client.Configuration(
    config.serverMetadata(),
    clientId,
    undefined,
    client.ClientSecretBasic(world.clientSecrets[clientId] ?? ""),
  );
  client.allowInsecureRequests(other);
  other[client.customFetch] = fetchAs(world, "Summary service");
  return other;
}

beforeEach(async () => {
  world = await createTestWorld();
  await giveAccountsAKey(world);
  config = await configure(world);
});

describe("openid-client against the hand-written Accounts server", () => {
  test("signs in, refreshes and revokes", async () => {
    const { started, callback } = await signIn(
      "openid profile offline_access notes:read",
      origins.notesApi,
    );
    const tokens = await finishSignIn(config, callback, started);
    expect(tokens.claims()).toMatchObject({ sub: "maya", name: "Maya" });

    const fresh = await client.refreshTokenGrant(
      config,
      tokens.refresh_token ?? "",
    );
    expect(fresh.refresh_token).not.toBe(tokens.refresh_token);

    await client.tokenRevocation(config, fresh.refresh_token ?? "");
    expect(
      client.refreshTokenGrant(config, fresh.refresh_token ?? ""),
    ).rejects.toMatchObject({ error: "invalid_grant" });
  });

  test("exchanges a token as the Summary service, and introspects it as the Notes API", async () => {
    world.settings.accessTokens = "opaque";
    const { started, callback } = await signIn(
      "openid notes:read",
      origins.summary,
    );
    const { access_token } = await finishSignIn(config, callback, started);

    const exchanged = await client.genericGrantRequest(
      configureAs("summary-service"),
      "urn:ietf:params:oauth:grant-type:token-exchange",
      {
        subject_token: access_token,
        subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
        resource: origins.notesApi,
        scope: "notes:read",
      },
    );
    expect(exchanged.issued_token_type).toBe(
      "urn:ietf:params:oauth:token-type:access_token",
    );

    const answer = await client.tokenIntrospection(
      configureAs("notes-api"),
      exchanged.access_token,
    );
    expect(answer).toMatchObject({
      active: true,
      sub: "maya",
      aud: origins.notesApi,
      act: { sub: "summary-service" },
    });
  });

  test("refuses a callback with another browser's state", async () => {
    const { started, callback } = await signIn(
      "openid notes:read",
      origins.notesApi,
    );
    expect(
      finishSignIn(config, callback, { ...started, state: "another" }),
    ).rejects.toThrow();
  });

  test("refuses an ID token with another sign-in's nonce", async () => {
    const { started, callback } = await signIn(
      "openid notes:read",
      origins.notesApi,
    );
    expect(
      finishSignIn(config, callback, { ...started, nonce: "another" }),
    ).rejects.toThrow();
  });
});
