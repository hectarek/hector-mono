import { describe, expect, it } from "bun:test";
import { PAGES } from "@/src/content/pages";
import { PARTS, STEPS, wordMarks } from "@/src/content/steps";
import { TOPICS } from "@/src/content/topics";
import { WORDS } from "@/src/content/words";

describe("the walkthrough's steps", () => {
  it("gives every step its own link name, never reused", () => {
    const slugs = STEPS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    // A link that starts with a digit, "100-dollars-for-two-years", answered 404 under next
    // start though it was prerendered with a 200 (docs/solutions, 2026-11-29).
    for (const slug of slugs)
      expect(slug).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
  });

  it("keeps every step to a title and at most three things on screen: its picture and two blocks of words", () => {
    for (const step of STEPS) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.blocks.length).toBeGreaterThan(0);
      expect(step.blocks.length).toBeLessThanOrEqual(2);
    }
  });

  it("follows the deck: a step a slide, the title and the list of parts first, then the four parts in order", () => {
    expect(STEPS).toHaveLength(22);
    expect(PARTS).toHaveLength(4);
    expect(STEPS.slice(0, 2).map((step) => step.part)).toEqual([null, null]);
    const parts = STEPS.slice(2).map((step) => step.part ?? 0);
    expect(parts[0]).toBe(1);
    expect(parts.at(-1)).toBe(4);
    parts.forEach((part, index) => {
      expect(part).toBeGreaterThanOrEqual(parts[index - 1] ?? 1);
    });
  });

  it("keeps every link people may have been sent before the walkthrough followed the deck", () => {
    const slugs = new Set(STEPS.map((step) => step.slug));
    for (const slug of [
      "why-money-matters",
      "start-with-goals",
      "what-you-own-and-owe",
      "where-money-goes",
      "the-work-and-spend-loop",
      "think-like-an-investor",
      "the-lazy-way-out",
      "a-hundred-dollars-for-two-years",
      "starting-at-35",
      "start-early-then-stop",
      "a-little-every-month",
      "the-way-out",
      "what-puts-money-in-your-pocket",
      "where-to-begin",
      "know-where-it-goes",
      "pay-yourself-first",
      "where-to-next",
    ])
      expect(slugs.has(slug)).toBe(true);
  });

  it("marks only words the glossary defines, each once per step", () => {
    for (const step of STEPS) {
      const marked = step.blocks.flatMap((block) =>
        block.kind === "text" || block.kind === "reveal"
          ? wordMarks(block.text)
          : [],
      );
      for (const slug of marked) expect(slug in WORDS).toBe(true);
      expect(new Set(marked).size).toBe(marked.length);
    }
  });

  it("links only to pages and topics that exist", () => {
    const targets = new Set([
      ...PAGES.map((p) => p.slug),
      ...TOPICS.map((t) => t.slug),
    ]);
    for (const step of STEPS) {
      for (const block of step.blocks) {
        if (block.kind === "link") expect(targets.has(block.slug)).toBe(true);
      }
    }
  });
});

describe("wordMarks", () => {
  it("finds the glossary slugs marked in a step's text", () => {
    expect(
      wordMarks(
        "Track your [[net worth|net-worth]] and your [[budget|budget]].",
      ),
    ).toEqual(["net-worth", "budget"]);
    expect(wordMarks("No marks here.")).toEqual([]);
  });
});

describe("textParts", () => {
  it("splits a step's text into plain runs and marked words", async () => {
    const { textParts } = await import("@/src/content/steps");
    expect(textParts("Own minus owe is your [[net worth|net-worth]].")).toEqual(
      [
        { text: "Own minus owe is your " },
        { text: "net worth", word: "net-worth" },
        { text: "." },
      ],
    );
  });
});

describe("the tab title on the walkthrough", () => {
  it("names the step that's showing, and the first step at /start", async () => {
    const { pageNameFor } = await import("@/src/content/pages");
    expect(pageNameFor("/start/start-early-then-stop")).toBe(
      "Start early, then stop",
    );
    expect(pageNameFor("/start")).toBe(STEPS[0]?.title ?? "");
  });

  it("names nothing for a mistyped or outdated link, so its not-found page isn't titled as a page", async () => {
    const { pageNameFor } = await import("@/src/content/pages");
    expect(pageNameFor("/start/no-such-step")).toBeNull();
    expect(pageNameFor("/start/start-early-then-stop/extra")).toBeNull();
    expect(pageNameFor("/basics/x")).toBeNull();
    expect(pageNameFor("/compound-growth/x")).toBeNull();
  });
});
