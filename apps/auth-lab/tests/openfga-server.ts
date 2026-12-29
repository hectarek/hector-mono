import { afterAll, beforeAll, expect, test } from "bun:test";
import { origins } from "../lab/origins";
import { startOpenFga } from "../scripts/openfga";
import { allowRequestsTo, createTestLab, runFlow } from "./_lab";

// Lesson 10 against the real server. It needs OpenFGA installed, so it isn't
// named *.test.ts and CI doesn't run it: `bun run test:openfga`. Stop the lab
// first, since both use the same port.

const server = startOpenFga();
if (!server) throw new Error("Install OpenFGA first: brew install openfga");

beforeAll(async () => {
  allowRequestsTo(origins.openfga);
  for (let tries = 0; tries < 50; tries++) {
    const ready = await fetch(`${origins.openfga}/healthz`).catch(() => null);
    if (ready?.ok) return;
    await Bun.sleep(100);
  }
  throw new Error("OpenFGA didn't start");
});
afterAll(() => server.kill());

const lab = await createTestLab();

async function answers(flowId: string): Promise<boolean[][]> {
  const ran = await runFlow(lab, "openfga", flowId);
  return ran.map(({ events }) =>
    events.flatMap((event) => (event.type === "check" ? [event.passed] : [])),
  );
}

test("the real server and the small checker agree", async () => {
  const ran = await runFlow(lab, "openfga", "real-server");
  const notes = ran.flatMap(({ events }) =>
    events.flatMap((event) => (event.type === "work" ? [event.text] : [])),
  );
  expect(notes).toEqual(Array(4).fill("The small checker says the same"));
  const listed = ran[3]?.events.find((event) => event.type === "response");
  expect(JSON.stringify(listed)).toContain("notebook:tide-pools");
  expect(await answers("real-server")).toEqual([
    [],
    [],
    [true, true, false, false],
    [],
  ]);
});

test("a cached answer outlives the tuple, and HIGHER_CONSISTENCY doesn't use it", async () => {
  expect(await answers("stale-answer")).toEqual([[true], [true], [false]]);
});

test("the whole request works with permissions from OpenFGA", async () => {
  const ran = await runFlow(lab, "whole-request", "flow");
  expect(ran[1]?.statuses).toEqual([200]);
  expect(
    ran[1]?.events.some(
      (event) => event.type === "request" && event.to === "OpenFGA",
    ),
  ).toBe(true);
});

test("removing the tuple on the real server ends access at once", async () => {
  const ran = await runFlow(lab, "whole-request", "take-it-away");
  expect(ran.map((step) => step.statuses.at(-1))).toEqual([
    403, 200, 401, 200, 401,
  ]);
});
