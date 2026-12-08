import { describe, expect, it } from "bun:test";
import { parseRating } from "./checks.mjs";
import {
  agreement,
  byRater,
  orderWithinQuadrants,
  sessionRows,
} from "./raters.mjs";

describe("byRater", () => {
  it("groups answers by rater and word, counting the ones that aren't ratings", () => {
    const exported = {
      results: {
        results: [
          {
            provider: { label: "A" },
            vars: { word: "Calm" },
            response: { output: '{"pleasantness": 7, "energy": 2}' },
          },
          {
            provider: { label: "A" },
            vars: { word: "Calm" },
            response: { output: "calm-ish" },
          },
          {
            provider: { label: "B" },
            vars: { word: "Calm" },
            response: { output: '{"pleasantness": 8, "energy": 1}' },
          },
        ],
      },
    };
    const raters = byRater(exported, parseRating);
    expect(raters.get("A")?.answers).toBe(2);
    expect(raters.get("A")?.values.get("Calm")).toEqual([
      { pleasantness: 7, energy: 2 },
    ]);
    expect(raters.get("B")?.values.get("Calm")).toEqual([
      { pleasantness: 8, energy: 1 },
    ]);
  });
});

describe("orderWithinQuadrants", () => {
  // One quadrant of 2 x 2: pleasantness rises left to right, energy falls top to bottom
  const printed = {
    red: [
      ["A", "B"],
      ["C", "D"],
    ],
    yellow: [],
    blue: [],
    green: [],
  };

  it("counts the printed pairs the ratings order as printed", () => {
    const asPrinted = new Map([
      ["A", { pleasantness: 1, energy: 9 }],
      ["B", { pleasantness: 3, energy: 8 }],
      ["C", { pleasantness: 2, energy: 6 }],
      ["D", { pleasantness: 4, energy: 5 }],
    ]);
    expect(orderWithinQuadrants(printed, asPrinted)).toEqual({
      pleasantness: 1,
      energy: 1,
    });
    const swapped = new Map([
      ...asPrinted,
      ["A", { pleasantness: 5, energy: 9 }],
    ]);
    // A now rates above B and D: two of its pairs across columns are reversed
    expect(orderWithinQuadrants(printed, swapped).pleasantness).toBe(0.5);
  });
});

describe("agreement", () => {
  it("correlates over shared words, and gives no number for fewer than three", () => {
    const a = new Map([
      ["x", 1],
      ["y", 2],
      ["z", 3],
    ]);
    expect(
      agreement(
        a,
        new Map([
          ["x", 9],
          ["y", 8],
          ["z", 7],
          ["w", 1],
        ]),
      ).rho,
    ).toBeCloseTo(-1);
    expect(Number.isNaN(agreement(a, new Map([["x", 1]])).rho)).toBe(true);
  });
});

describe("sessionRows", () => {
  it("turns a session rater's files into export rows under its label", () => {
    const rows = sessionRows("A", [
      [{ word: "Calm", pleasantness: 7, energy: 2 }],
      [{ word: "Calm", common: 6.5 }],
    ]);
    expect(rows).toEqual([
      {
        provider: { label: "A" },
        vars: { word: "Calm" },
        response: { output: '{"pleasantness":7,"energy":2}' },
      },
      {
        provider: { label: "A" },
        vars: { word: "Calm" },
        response: { output: '{"common":6.5}' },
      },
    ]);
    expect(
      byRater({ results: { results: rows } }, parseRating)
        .get("A")
        ?.values.get("Calm"),
    ).toEqual([{ pleasantness: 7, energy: 2 }]);
  });
});
