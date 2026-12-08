import { describe, expect, it } from "bun:test";
import { findIn, normalize, stem } from "./words.mjs";

describe("normalize", () => {
  it("drops syllable marks, qualifiers in brackets and case, and reads hyphens as spaces", () => {
    expect(normalize("Frus·trat·ed")).toBe("frustrated");
    expect(normalize("relaxed (physically)")).toBe("relaxed");
    expect(normalize("Fed-up")).toBe("fed up");
    expect(normalize("open‐hearted")).toBe("open hearted");
  });

  it("gives one spelling where lists differ", () => {
    expect(normalize("burnt out")).toBe("burned out");
  });
});

describe("stem", () => {
  it("matches Porter's own examples", () => {
    const examples = {
      caresses: "caress",
      ponies: "poni",
      agreed: "agre",
      plastered: "plaster",
      motoring: "motor",
      hopping: "hop",
      filing: "file",
      relational: "relat",
      hopeful: "hope",
      goodness: "good",
      revival: "reviv",
      adjustment: "adjust",
      adoption: "adopt",
      generalizations: "gener",
    };
    for (const [word, expected] of Object.entries(examples)) {
      expect(stem(word)).toBe(expected);
    }
  });

  it("gives a feeling's forms one stem", () => {
    expect(stem("amused")).toBe(stem("amusement"));
    expect(stem("happy")).toBe(stem("happiness"));
    expect(stem("excited")).toBe(stem("excitement"));
    expect(stem("content")).not.toBe(stem("contempt"));
  });
});

describe("findIn", () => {
  it("prefers the same word, then a form of it", () => {
    expect(findIn("Amused", ["amusement", "amused"])).toEqual({
      form: "amused",
      same: true,
    });
    expect(findIn("Amused", ["amusement"])).toEqual({
      form: "amusement",
      same: false,
    });
  });

  it("counts a phrase with a closing particle as a form of the word", () => {
    expect(findIn("Stressed", ["stressed out"])).toEqual({
      form: "stressed out",
      same: false,
    });
    expect(findIn("Burned out", ["burnt out"])).toEqual({
      form: "burnt out",
      same: true,
    });
  });

  it("finds nothing for a word the list lacks, its opposite included", () => {
    expect(findIn("Meh", ["indifferent", "apathetic"])).toBeNull();
    expect(findIn("Settled", ["unsettled"])).toBeNull();
  });
});

describe("findIn, passive against active", () => {
  it("doesn't take an active form for a passive word", () => {
    expect(findIn("Loved", ["loving"])).toBeNull();
    expect(findIn("Protected", ["protective"])).toBeNull();
    expect(findIn("Comforted", ["comfortable"])).toBeNull();
    expect(findIn("Excited", ["excitement"])).toEqual({
      form: "excitement",
      same: false,
    });
  });
});
