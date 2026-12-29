import { createRemoteJWKSet, customFetch as joseFetch, jwtVerify } from "jose";
import * as client from "openid-client";
import type { Party } from "./events";
import { origins, partyAt } from "./origins";
import { send, type World } from "./world";

// The code you'd write at work. openid-client does what fieldnotes-client.ts
// and check-id-token.ts do by hand, and jose does what check-access-token.ts
// does. Both talk to the same hand-written Accounts server, which would fail
// here if it had the protocol wrong.

// Sends a library's requests through the lab, so you can see them.
export function fetchAs(world: World, by: Party) {
  return (url: string, options: object) =>
    send(world, by, partyAt(url), new Request(url, options));
}

// Reads the discovery document. Do this once, when your server starts.
export async function configure(world: World): Promise<client.Configuration> {
  const recorded: client.CustomFetch = fetchAs(world, "Fieldnotes");
  const config = await client.discovery(
    new URL(origins.accounts),
    "fieldnotes-web",
    undefined,
    client.ClientSecretBasic(world.clientSecrets["fieldnotes-web"] ?? ""),
    {
      execute: [
        // The library refuses plain HTTP, and it's right to. This is only for
        // servers on your own machine.
        client.allowInsecureRequests,
        // Checks the ID token's signature. It's off by default: the token came
        // straight from Accounts over HTTPS, which already proves who sent it,
        // and the standard allows relying on that. Without HTTPS it doesn't.
        client.enableNonRepudiationChecks,
      ],
      [client.customFetch]: recorded,
    },
  );
  return config;
}

type StartedSignIn = {
  address: string;
  verifier: string;
  state: string;
  nonce: string;
};

// Where to send the browser. Keep the three random values in its session.
export async function beginSignIn(
  config: client.Configuration,
  scope: string,
  resource: string,
): Promise<StartedSignIn> {
  const verifier = client.randomPKCECodeVerifier();
  const state = client.randomState();
  const nonce = client.randomNonce();
  const address = client.buildAuthorizationUrl(config, {
    redirect_uri: `${origins.fieldnotes}/callback`,
    scope,
    resource,
    state,
    nonce,
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
  });
  return { address: address.href, verifier, state, nonce };
}

// One call checks the state, redeems the code with the verifier, and checks
// the ID token: signature, issuer, audience, expiry and nonce.
export function finishSignIn(
  config: client.Configuration,
  callbackAddress: string,
  started: StartedSignIn,
) {
  return client.authorizationCodeGrant(config, new URL(callbackAddress), {
    pkceCodeVerifier: started.verifier,
    expectedState: started.state,
    expectedNonce: started.nonce,
    idTokenExpected: true,
  });
}

// An API's side, and the list to review. Leave out issuer, audience or typ and
// the library skips that check without a word. It's safer about algorithms: it
// never takes an unsigned token, and it won't use a public key as a shared
// secret. Naming the one you expect keeps the choice yours all the same.
export async function verifyAccessToken(
  world: World,
  by: Party,
  audience: string,
  token: string,
) {
  const keys = createRemoteJWKSet(
    new URL(`${origins.accounts}/.well-known/jwks.json`),
    { [joseFetch]: fetchAs(world, by) },
  );
  const { payload } = await jwtVerify(token, keys, {
    issuer: origins.accounts,
    audience,
    typ: "at+jwt",
    algorithms: ["RS256"],
  });
  return payload;
}
