import { expect, test } from "bun:test";
import { createLocalJWKSet, exportSPKI, jwtVerify, SignJWT } from "jose";
import { createSigningKey, toPem, toPublicJwk } from "../lab/auth/keys";
import { browse } from "../lab/browser";
import { origins } from "../lab/origins";
import { demoPasswords } from "../lab/world";
import { createTestWorld } from "./_lab";

// The tokens and keys are hand-written code, so a library that wasn't written
// here has to agree with them, in both directions.

async function getToken(world: Awaited<ReturnType<typeof createTestWorld>>) {
  const response = await browse(world, world.browsers.maya, {
    url: `${origins.accounts}/token-for-password`,
    form: { username: "maya", password: demoPasswords.maya },
  });
  const { access_token }: { access_token: string } = await response.json();
  return access_token;
}

const readNotes = (
  world: Awaited<ReturnType<typeof createTestWorld>>,
  token: string,
) =>
  browse(world, world.browsers.maya, {
    url: `${origins.notesApi}/notebooks/tide-pools/notes`,
    headers: { authorization: `Bearer ${token}` },
  });

const expected = {
  issuer: origins.accounts,
  audience: origins.notesApi,
  typ: "at+jwt",
};

test("jose accepts a token signed with the key pair", async () => {
  const world = await createTestWorld();
  const key = await createSigningKey("key-1");
  world.signingKeys = [key];
  const { payload } = await jwtVerify(
    await getToken(world),
    createLocalJWKSet({ keys: [await toPublicJwk(key)] }),
    { ...expected, algorithms: ["RS256"] },
  );
  expect(payload.sub).toBe("maya");
});

test("jose accepts a token signed with the shared secret", async () => {
  const world = await createTestWorld();
  world.sharedSecret = "a-secret-that-is-long-enough-for-hs256";
  const { payload } = await jwtVerify(
    await getToken(world),
    new TextEncoder().encode(world.sharedSecret),
    { ...expected, algorithms: ["HS256"] },
  );
  expect(payload.sub).toBe("maya");
});

test("the Notes API accepts jose's token, and refuses one of another type", async () => {
  const world = await createTestWorld();
  const key = await createSigningKey("key-1");
  world.signingKeys = [key];
  const sign = (typ: string) =>
    new SignJWT({ client_id: "test", scope: "notes:read" })
      .setProtectedHeader({ alg: "RS256", typ, kid: "key-1" })
      .setIssuer(origins.accounts)
      .setAudience(origins.notesApi)
      .setSubject("maya")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(key.privateKey);
  expect((await readNotes(world, await sign("at+jwt"))).status).toBe(200);
  expect((await readNotes(world, await sign("JWT"))).status).toBe(401);
});

test("the public key text matches jose's", async () => {
  const { publicKey } = await createSigningKey("key-1");
  expect(await toPem(publicKey)).toBe((await exportSPKI(publicKey)).trim());
});

test.each(["", "a.b", "a.b.c", "not a token", "e30.e30.%%%"])(
  "refuses %p without falling over",
  async (text) => {
    const world = await createTestWorld();
    world.signingKeys = [await createSigningKey("key-1")];
    expect((await readNotes(world, text)).status).toBe(401);
  },
);
