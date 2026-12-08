import { describe, expect, it } from "bun:test";
import { jevOutput, valuesOf } from "./jev.mjs";

describe("valuesOf", () => {
  it("gives a yes or no's probability, a choice's option, and a score on 1 to 9", () => {
    expect(
      valuesOf({
        urgent: { type: "noul", noul: 0.98 },
        kind: {
          type: "choice",
          choice: "mood",
          confidence: 0.7,
          probabilities: { mood: 0.7, verdict: 0.3 },
        },
        pleasantness: {
          type: "score",
          score: 6.456,
          confidence: 0.3,
          probabilities: {},
        },
      }),
    ).toEqual({ urgent: 0.98, kind: "mood", pleasantness: 7.46 });
  });
});

describe("jevOutput", () => {
  it("returns the answers as one JSON object with the token use and cost", () => {
    const result = jevOutput({
      answers: {
        energy: {
          type: "score",
          score: 0,
          confidence: 1,
          probabilities: { "0": 1 },
        },
      },
      usage: { input_tokens: 1000, output_tokens: 20 },
    });
    expect(result).toMatchObject({
      output: '{"energy":1}',
      tokenUsage: { prompt: 1000, completion: 20, total: 1020 },
    });
    expect(result.cost).toBeCloseTo(0.000042, 9);
  });

  it("reports a response with no answers as an error", () => {
    expect(jevOutput({ usage: {} })).toHaveProperty("error");
  });
});
