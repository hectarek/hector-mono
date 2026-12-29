import { describe, expect, test } from "bun:test";
import { viewLesson } from "../lab/api";
import { rolesNeededFor } from "../lab/auth/three-models";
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

  test("the header's algorithm gets a token in twice, and then not at all", async () => {
    const ran = await runFlow(lab, "signed-tokens", "chosen-algorithm");
    expect(ran.map((step) => step.statuses)).toEqual([
      [200],
      [200],
      [200],
      [401, 401],
    ]);
    expect(ran.at(-1)?.refusals).toEqual([signature, signature]);
  });

  test("the shared secret lets whoever checks tokens sign them", async () => {
    expect(await statuses("signed-tokens", "shared-secret")).toEqual([[200]]);
  });
});

// Lessons 4 to 8. Statuses are the answers a person or the attacker got, step
// by step, and the refusals are every question a server answered with a no.
type Expected = [flowId: string, statuses: number[][], refusals: string[]];

function describeFlows(title: string, lessonId: string, flows: Expected[]) {
  describe(title, () => {
    test.each(flows)("%s", async (flowId, expected, refusals) => {
      const ran = await runFlow(lab, lessonId, flowId);
      expect(ran.map((step) => step.statuses)).toEqual(expected);
      const actual = ran.flatMap((step) => step.refusals);
      expect(actual).toHaveLength(refusals.length);
      for (const [index, refusal] of refusals.entries()) {
        expect(actual[index]).toStartWith(refusal);
      }
    });
  });
}

const signInStatuses = [303, 200, 303, 200];
// Accounts knows the browser, and answers with a code and no page.
const skippedPage = [303, 303, 200];
const usedBefore = "Is this the first time it's used?";
const noAccessToken = "Is the access token I have still valid?";

describeFlows("lesson 4: OAuth", "oauth", [
  [
    "flow",
    [
      [303],
      [200],
      [303],
      [200],
      [200],
      [403],
      [...signInStatuses, 403],
      [303, 200, 303, 403],
    ],
    ["Was the app given notes:write?", "May leo delete notes"],
  ],
  ["replayed-code", [[303, 400], [200]], [usedBefore]],
  [
    "stolen-code",
    [
      [303, 200, 303],
      [303, 200, 200],
      [303, 200, 303, 303, 400],
    ],
    ["Does the verifier hash to the challenge"],
  ],
  [
    "changed-redirect",
    [[], [200, 303, 200], [200, 200], [400]],
    ["Did Fieldnotes app register this redirect address?"],
  ],
  [
    "dropped-state",
    [
      [303, 200, 303],
      [200, 403],
      [303, 200, 303, 403],
    ],
    ["May priya read notes", "Does the state match"],
  ],
]);

describeFlows("lesson 5: OpenID Connect", "openid-connect", [
  ["flow", [[], [303], [200, 303], [200], [200]], []],
  [
    "single-sign-on",
    [
      signInStatuses,
      [200, 303, 200],
      [200, 303, 303, 200],
      [303, 303, 200, 303, 200],
    ],
    ["Maya is signed in here. May I skip the page for Tide Quiz?"],
  ],
  [
    "wrong-token",
    [[401], [401]],
    ["Is it an access token? typ is JWT", "Is it meant for this API?"],
  ],
  [
    "replayed-sign-in",
    [
      [303, 200, 303],
      [303, 200],
      [303, 200, 303, 303, 403],
    ],
    ["Does it carry the nonce"],
  ],
  [
    "access-token-sign-in",
    [[200, 303, 200], [200], [401, 401]],
    ["Did it send an ID token?", "Was it issued to this app? aud is tide-quiz"],
  ],
]);

describeFlows("lesson 6: refresh tokens", "refresh-tokens", [
  [
    "flow",
    [signInStatuses, [200], [200], [401]],
    [noAccessToken, noAccessToken, "Is there a live session with tokens"],
  ],
  [
    "stolen-token",
    [[200, 200], [200, 200], [400], [400, 200]],
    [usedBefore, "Does the grant behind it still stand?"],
  ],
  [
    "injected-script",
    [[200, 200], [200], [401]],
    [noAccessToken, "Is there a live session with tokens"],
  ],
]);

describeFlows("lesson 7: revocation", "revocation", [
  [
    "flow",
    [[200], [200], [200, 200], [200, 401], [401]],
    ["Does Accounts say it's active?", "Is it still valid?"],
  ],
  [
    "cached-answer",
    [[200], [200, 200], [401]],
    [
      "Do I have a recent answer",
      "Do I have a recent answer",
      "Does Accounts say it's active?",
    ],
  ],
  [
    "local-sign-out",
    [[], [200, 200], [200, 303, 200, 200, 400]],
    ["Does the grant behind it still stand?"],
  ],
]);

describeFlows("lesson 8: delegation", "delegation", [
  ["flow", [[403], [200], [200]], ["May summary-service read notes"]],
  [
    "passed-along",
    [[200], [200], [200, 303, 200, 401, 200, 403]],
    ["Is it meant for this API?", "Was the app given notes:write?"],
  ],
  [
    "refused-exchanges",
    [[400], [400], [400], [400], [200, 200]],
    [
      "Did the person and the policy both allow",
      "May Summary service get",
      "Was that token meant for Summary service?",
      "May Notes API use",
    ],
  ],
]);

describe("lesson 9: models", () => {
  test("only one role per person, relationships by the clock, and attributes for nested teams go wrong", async () => {
    const wrong: Record<string, number[]> = {};
    for (const flowId of ["flow", "time-of-day", "nested-team"]) {
      const ran = await runFlow(lab, "models", flowId);
      wrong[flowId] = ran.map(
        ({ events }) =>
          events.filter(
            (event) => event.type === "check" && event.text.includes("Wrong:"),
          ).length,
      );
    }
    expect(wrong).toEqual({
      flow: [2, 0, 0, 0],
      "time-of-day": [0, 1, 0],
      "nested-team": [1, 0, 0],
    });
  });

  test("three conditions turn two roles into sixteen", () => {
    const names = rolesNeededFor(["archived", "confidential", "trial"]);
    expect(new Set(names).size).toBe(16);
  });
});

describeFlows("lesson 10: OpenFGA", "openfga", [
  [
    "flow",
    [[], [], [], [], [], [200, 403], [403]],
    [
      "user:leo can_delete notebook:tide-pools?",
      "May leo delete notes",
      "May leo read notes",
    ],
  ],
  ["forgotten-write", [[], [200], [403]], ["May leo read notes"]],
]);

describeFlows("lesson 11: the whole request", "whole-request", [
  ["flow", [signInStatuses, [200], [401]], ["Is it meant for this API?"]],
  ["libraries", [[200, 303], []], ["Does jose accept it? unexpected"]],
  [
    "take-it-away",
    [
      [403],
      [200, 401, ...skippedPage, 200],
      [401],
      [...skippedPage, 200, 401, 200],
      [200, 401, 303, 200, 401],
    ],
    [
      "May leo read notes",
      noAccessToken,
      "Does the grant behind it still stand?",
      "Is there a live session with tokens",
      "Did Accounts sign exactly this text?",
      noAccessToken,
      noAccessToken,
      "Does the grant behind it still stand?",
      "Is Leo's account still open?",
    ],
  ],
]);

test("every step's code can be shown, whole", async () => {
  for (const lesson of lessons) {
    const { flows } = await viewLesson(lesson);
    for (const { code } of flows.flatMap(({ steps }) => steps)) {
      if (code) expect(code.text).toMatch(/\n[}\]];?$/);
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
