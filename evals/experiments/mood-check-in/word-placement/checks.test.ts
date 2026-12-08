import { describe, expect, it } from "bun:test";
import { parseRating, ratingShape } from "./checks.mjs";

describe("parseRating", () => {
  it("reads the JSON object the prompt asks for", () => {
    expect(parseRating('{"pleasantness": 2.5, "energy": 8}')).toEqual({
      pleasantness: 2.5,
      energy: 8,
    });
  });

  it("allows a code fence around it", () => {
    expect(
      parseRating('```json\n{"pleasantness": 7, "energy": 3.1}\n```'),
    ).toEqual({ pleasantness: 7, energy: 3.1 });
  });

  it("refuses numbers off the 1 to 9 scale, text around the object, and a missing axis", () => {
    expect(parseRating('{"pleasantness": 0, "energy": 5}')).toBeNull();
    expect(parseRating('{"pleasantness": 5, "energy": 9.5}')).toBeNull();
    expect(parseRating('Sure: {"pleasantness": 5, "energy": 5}')).toBeNull();
    expect(parseRating('{"pleasantness": 5}')).toBeNull();
    expect(parseRating('{"pleasantness": "5", "energy": 5}')).toBeNull();
  });
});

describe("ratingShape", () => {
  it("passes a rating and fails anything else", () => {
    expect(ratingShape('{"pleasantness": 1, "energy": 9}').pass).toBe(true);
    expect(ratingShape("I'd say it's pleasant.").pass).toBe(false);
  });
});
