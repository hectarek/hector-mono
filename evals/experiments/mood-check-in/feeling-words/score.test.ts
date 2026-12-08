import { describe, expect, it } from "bun:test";
import { feelBeShape, kindShape, parseFeelBe, parseKind } from "./checks.mjs";
import { classOf, confidences, readFeelBe, separation } from "./feel-be.mjs";
import { centerMargin, disputes, judge, settled } from "./score.mjs";

describe("parseKind and kindShape", () => {
  it("reads one of the seven kinds and refuses anything else", () => {
    expect(parseKind('{"kind": "mood"}')).toBe("mood");
    expect(parseKind('```json\n{"kind": "body-state"}\n```')).toBe(
      "body-state",
    );
    expect(parseKind('{"kind": "emotion"}')).toBeNull();
    expect(parseKind("mood")).toBeNull();
    expect(kindShape('{"kind": "verdict"}').pass).toBe(true);
    expect(kindShape('{"kind": "Verdict"}').pass).toBe(false);
  });
});

describe("centerMargin", () => {
  it("is the distance from 5 on the axis farther from it", () => {
    expect(centerMargin({ pleasantness: 5.9, energy: 4.5 })).toBeCloseTo(0.9);
    expect(centerMargin({ pleasantness: 4.4, energy: 2.8 })).toBeCloseTo(2.2);
  });
});

describe("settled", () => {
  it("is a rater's most frequent kind, and none on a tie", () => {
    expect(settled(["mood", "feeling", "mood"])).toBe("mood");
    expect(settled(["mood", "feeling"])).toBeNull();
    expect(settled([])).toBeNull();
  });
});

describe("judge and disputes", () => {
  it("passes Meh and fails Fine, as the counselor's two examples go", () => {
    const meh = judge(["mood", "mood", "mood", "feeling"], 2.2, 1);
    expect(meh).toMatchObject({
      kind: "mood",
      namesAState: true,
      awayFromCenter: true,
    });
    const fine = judge(["verdict", "verdict", "verdict", "mood"], 0.9, 1);
    expect(fine).toMatchObject({
      kind: "verdict",
      namesAState: false,
      awayFromCenter: false,
    });
  });

  it("sends a word to the counselor when the raters split or disagree with the lists", () => {
    expect(disputes(judge(["mood", "verdict", "feeling"], 2, 1), 2)).toEqual([
      "the raters split",
    ]);
    expect(disputes(judge(["verdict", "verdict", "verdict"], 2, 1), 2)).toEqual(
      ["the raters say verdict, but 2 published list(s) have it"],
    );
    expect(disputes(judge(["mood", "mood", "mood"], 2, 1), 0)).toEqual([
      "the raters say it names a state, but no published list has it",
    ]);
    expect(
      disputes(judge(["body-state", "body-state", "body-state"], 2, 1), 1),
    ).toEqual(["a body state"]);
    expect(disputes(judge(["feeling", "feeling", "feeling"], 3, 1), 3)).toEqual(
      [],
    );
  });
});

describe("the feel/be test", () => {
  it("reads two confidences on 1 to 4 and refuses anything else", () => {
    expect(parseFeelBe('{"feeling": 4, "being": 2}')).toEqual({
      feeling: 4,
      being: 2,
    });
    expect(parseFeelBe('{"feeling": 4.5, "being": 2}')).toBeNull();
    expect(parseFeelBe('{"feeling": 4}')).toBeNull();
    expect(feelBeShape('{"feeling": 1, "being": 1}').pass).toBe(true);
  });

  it("calls a word a state only when both phrases refer to an emotion or mood", () => {
    expect(classOf({ feeling: 4, being: 3.5 })).toBe("state");
    expect(classOf({ feeling: 3.6, being: 1.4 })).toBe("feeling-only");
    expect(classOf({ feeling: 1.5, being: 1.2 })).toBe("neither");
  });

  it("measures how well a score separates two groups", () => {
    expect(separation([3, 4], [1, 2])).toBe(1);
    expect(separation([1, 2], [1, 2])).toBe(0.5);
    expect(Number.isNaN(separation([], [1]))).toBe(true);
  });

  it("averages each rater's answers, then the raters", () => {
    const raters = new Map([
      [
        "B",
        {
          answers: 2,
          values: new Map([
            [
              "Calm",
              [
                { feeling: 4, being: 4 },
                { feeling: 4, being: 2 },
              ],
            ],
          ]),
        },
      ],
      [
        "G",
        { answers: 1, values: new Map([["Calm", [{ feeling: 2, being: 1 }]]]) },
      ],
    ]);
    expect(confidences(raters, ["B", "G"]).get("Calm")).toEqual({
      feeling: 3,
      being: 2,
      raters: 2,
    });
  });

  it("recovers the answer a rater gives after reasoning aloud", () => {
    expect(
      readFeelBe(
        '"Feeling loved" is an emotion.\n\n{"feeling": 4, "being": 2}',
      ),
    ).toEqual({ feeling: 4, being: 2 });
    expect(readFeelBe('{"feeling": 3, "being": 3}')).toEqual({
      feeling: 3,
      being: 3,
    });
    expect(readFeelBe("It is an emotion.")).toBeNull();
  });
});
