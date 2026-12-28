import { describe, expect, test } from "bun:test";
import { viewLesson } from "../lab/api";
import { lessons } from "../lab/lessons/all";
import { createTestLab, runFlow } from "./_lab";

// Every flow, run start to finish. Each step's text tells the reader what
// happened, so these hold the text to it.

const lab = await createTestLab();
const statuses = async (lessonId: string, flowId: string) =>
  (await runFlow(lab, lessonId, flowId)).map((step) => step.statuses);

describe("lesson 1: who you are, and what you may do", () => {
  test("tells 401 from 403", async () => {
    expect(await statuses("who-you-are", "flow")).toEqual([
      [], // stored a hash
      [401], // nobody
      [401], // wrong password
      [200], // Maya, the owner
      [403], // Priya, an outsider
      [200], // Leo reads
      [403], // Leo deletes
    ]);
  });

  test("fast, unsalted hashes match for equal passwords and fall at once", async () => {
    const [table, cracked] = await runFlow(lab, "who-you-are", "fast-hash");
    const hashes = detailOf(table)
      .split("\n")
      .map((row) => row.split(/\s+/)[1]);
    expect(hashes[1]).toBe(hashes[2]);
    expect(detailOf(cracked)).toBe(
      "maya   not on the list\nleo    sunshine1\npriya  sunshine1",
    );
  });

  test("salted hashes differ for equal passwords, and a weak one still falls", async () => {
    const [table, cracked] = await runFlow(lab, "who-you-are", "slow-hash");
    const hashes = detailOf(table)
      .split("\n")
      .map((row) => row.split(/\s+/)[1]);
    expect(hashes[1]).not.toBe(hashes[2]);
    expect(hashes[1]).toStartWith("$argon2id$v=19$m=19456,t=2,p=1$");
    expect(detailOf(cracked)).toContain("leo    sunshine1");
  });

  test("a missing permission check lets a signed-in outsider read", async () => {
    expect(await statuses("who-you-are", "missing-check")).toEqual([
      [200],
      [403],
    ]);
  });
});

describe("lesson 2: sessions and cookies", () => {
  test("signs in, stays signed in and signs out", async () => {
    expect(await statuses("sessions", "flow")).toEqual([
      [200],
      [200],
      [200],
      [201],
      [200],
      [401],
    ]);
    expect(lab.world.sessions.size).toBe(0);
    expect(lab.world.browsers.maya.cookies).toEqual([]);
  });

  test("a copied cookie works until the session ends on the server", async () => {
    expect(await statuses("sessions", "copied-cookie")).toEqual([
      [200],
      [200],
      [401],
    ]);
  });

  test("SameSite=Lax and the Origin check each stop a forged request", async () => {
    const [, forged, lax, origin] = await runFlow(
      lab,
      "sessions",
      "forged-request",
    );
    expect(forged?.statuses).toEqual([200]);
    expect(lax?.statuses).toEqual([200, 401]);
    expect(lax?.refusals).toEqual([
      "Did the request bring a password or a session cookie?",
    ]);
    expect(origin?.statuses).toEqual([200, 403]);
    expect(origin?.refusals).toEqual([
      "Did our own page send this? Origin is http://127.0.0.1:4105",
    ]);
  });

  test("a planted session works only if the ID survives sign-in", async () => {
    const ran = await statuses("sessions", "planted-session");
    expect(ran[2]).toEqual([200]);
    expect(ran[3]?.at(-1)).toBe(401);
  });
});

describe("lesson 3: signed tokens", () => {
  test("signs and checks, and keys can change", async () => {
    const ran = await runFlow(lab, "signed-tokens", "flow");
    expect(ran.map((step) => step.statuses)).toEqual([
      [200],
      [200],
      [],
      [200],
      [200],
      [200],
      [200, 200],
      [200],
    ]);
    // The API asks Accounts for keys only when it meets a new key ID.
    const fetchedKeys = ran.map(({ events }) =>
      events.some(
        (event) => event.type === "request" && event.from === "Notes API",
      ),
    );
    expect(fetchedKeys).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  const signature = "Did Accounts sign exactly this text?";
  test.each([
    ["edited-claim", [[], [401]], signature],
    ["alg-none", [[200], [401]], signature],
    ["swapped-algorithm", [[200], [200], [401]], signature],
    [
      "wrong-audience",
      [[200], [200], [401]],
      "Is it meant for this API? aud is http://localhost:4104",
    ],
    ["expired", [[200], [401]], "Is it still valid?"],
  ])("%s is stopped by the right check", async (flowId, expected, refusal) => {
    const ran = await runFlow(lab, "signed-tokens", flowId);
    expect(ran.map((step) => step.statuses)).toEqual(expected);
    expect(ran.at(-1)?.refusals).toHaveLength(1);
    expect(ran.at(-1)?.refusals[0]).toStartWith(refusal);
  });

  test("the shared secret lets whoever checks tokens sign them", async () => {
    expect(await statuses("signed-tokens", "shared-secret")).toEqual([[200]]);
  });
});

test("every step's code can be shown, whole", async () => {
  for (const lesson of lessons) {
    const { flows } = await viewLesson(lesson);
    for (const { code } of flows.flatMap(({ steps }) => steps)) {
      if (code) expect(code.text.trimEnd()).toEndWith("}");
    }
  }
});

test("a step can't run out of order or for an older run", async () => {
  const old = await lab.start("sessions", "flow");
  expect(await lab.runStep(old.runId, 1)).toBeNull();
  const current = await lab.start("sessions", "flow");
  expect(await lab.runStep(old.runId, 0)).toBeNull();
  expect(await lab.runStep(current.runId, 0)).not.toBeNull();
});

function detailOf(step: { events: { type: string }[] } | undefined): string {
  const event = step?.events[0];
  return event && "detail" in event ? String(event.detail) : "";
}
