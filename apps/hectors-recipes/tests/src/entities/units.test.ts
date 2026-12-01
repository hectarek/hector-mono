import { describe, expect, it } from "bun:test";
import {
  amountIn,
  convert,
  dimensionOf,
  largestMeasure,
  sumInto,
} from "@/src/entities/units";

const close = (value: number | null, expected: number) =>
  expect(value ?? Number.NaN).toBeCloseTo(expected, 6);

// D108: code does every conversion and sum, from fixed factors and an ingredient's own facts.
describe("convert", () => {
  it("converts within volume and within weight", () => {
    close(convert(16, "tbsp", "cup"), 1);
    close(convert(3, "tsp", "tbsp"), 1);
    close(convert(2, "cup", "pint"), 1);
    close(convert(1, "l", "ml"), 1000);
    close(convert(16, "oz", "lb"), 1);
    close(convert(1, "kg", "g"), 1000);
    close(convert(1, "lb", "g"), 453.59237);
  });

  it("goes back to where it started", () => {
    close(convert(convert(3, "cup", "ml") ?? 0, "ml", "cup"), 3);
    close(convert(convert(2.5, "lb", "kg") ?? 0, "kg", "lb"), 2.5);
  });

  it("won't cross from volume to weight, or convert a count or a package", () => {
    expect(convert(1, "cup", "g")).toBeNull();
    expect(convert(1, "fl-oz", "oz")).toBeNull();
    expect(convert(2, "each", "cup")).toBeNull();
    expect(convert(1, "clove", "tsp")).toBeNull();
    expect(convert(4, "clove", "clove")).toBe(4);
  });

  it("knows each measure's dimension", () => {
    expect(dimensionOf("tbsp")).toBe("volume");
    expect(dimensionOf("kg")).toBe("weight");
    expect(dimensionOf("bunch")).toBeNull();
    expect(dimensionOf("each")).toBeNull();
  });
});

describe("amountIn and sumInto", () => {
  // Garlic bought by the head: a clove is a tenth of one, and a teaspoon minced a twentieth.
  const garlic = { clove: 0.1, tsp: 0.05 };

  it("uses the ingredient's conversion for its own unit, or one it converts to", () => {
    close(amountIn({ quantity: 4, unit: "clove" }, "head", garlic), 0.4);
    close(amountIn({ quantity: 1, unit: "tbsp" }, "head", garlic), 0.15);
    expect(amountIn({ quantity: 1, unit: "cup" }, "head", {})).toBeNull();
  });

  it("adds a list's amounts into one unit", () => {
    close(
      sumInto(
        [
          { quantity: 1, unit: "cup" },
          { quantity: 4, unit: "tbsp" },
          { quantity: 60, unit: "ml" },
        ],
        "cup",
      ),
      1 + 0.25 + 60 / 236.5882365,
    );
    close(
      sumInto(
        [
          { quantity: 6, unit: "clove" },
          { quantity: 1, unit: "head" },
          { quantity: 2, unit: "tsp" },
        ],
        "head",
        garlic,
      ),
      0.6 + 1 + 0.1,
    );
  });

  it("adds up nothing when any amount can't be converted", () => {
    expect(
      sumInto(
        [
          { quantity: 1, unit: "cup" },
          { quantity: 2, unit: "each" },
        ],
        "cup",
      ),
    ).toBeNull();
  });
});

describe("largestMeasure", () => {
  it("picks the largest of one kind of measure, and nothing for a mix", () => {
    expect(largestMeasure(["tsp", "cup", "tbsp"])).toBe("cup");
    expect(largestMeasure(["oz", "g", "lb"])).toBe("lb");
    expect(largestMeasure(["tsp", "g"])).toBeNull();
    expect(largestMeasure(["tbsp", "each"])).toBeNull();
    expect(largestMeasure(["clove"])).toBeNull();
  });
});
