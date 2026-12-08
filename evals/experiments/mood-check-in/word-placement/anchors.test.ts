import { describe, expect, it } from "bun:test";
import {
  between,
  interpolate,
  isotonic,
  placeAllSizes,
  pointsFor,
  raterSwap,
  SIZES,
  scoreSizes,
  within,
} from "./anchors.mjs";

const QUADRANTS = ["red", "yellow", "blue", "green"] as const;
type Quadrant = (typeof QUADRANTS)[number];

// A made-up meter: each quadrant's 25 printed words rated exactly as they're printed, and 39
// candidates rated in between, so every size from 4 x 4 to 8 x 8 can be filled.
function madeUp() {
  const ratings = new Map<
    string,
    { pleasantness: number; energy: number; common: number }
  >();
  const printed = {} as Record<Quadrant, string[][]>;
  const candidates: { word: string; aim: Quadrant }[] = [];
  QUADRANTS.forEach((quadrant, q) => {
    const pleasant = q % 2 === 1;
    const high = q < 2;
    // Pleasantness rises left to right within a quadrant, energy falls top to bottom
    const rate = (x: number, y: number) => ({
      pleasantness: pleasant ? 5 + 4 * x : 1 + 4 * x,
      energy: high ? 9 - 4 * y : 5 - 4 * y,
    });
    printed[quadrant] = Array.from({ length: 5 }, (_, row) =>
      Array.from({ length: 5 }, (_, column) => {
        const word = `${quadrant}-p${row}${column}`;
        ratings.set(word, {
          ...rate((column + 0.5) / 5, (row + 0.5) / 5),
          common: 5,
        });
        return word;
      }),
    );
    for (let i = 0; i < 39; i++) {
      const word = `${quadrant}-c${i}`;
      const x = ((i * 7) % 39) / 39 + 0.01;
      const y = ((i * 11) % 39) / 39 + 0.01;
      ratings.set(word, { ...rate(x, y), common: 5 + (i % 3) });
      candidates.push({ word, aim: quadrant });
    }
  });
  return { words: { printed, candidates }, ratings };
}

describe("isotonic and interpolate", () => {
  it("pools values that fall out of order, so the fit never decreases", () => {
    expect(isotonic([1, 2, 3, 4], [1, 3, 2, 4])).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 2.5 },
      { x: 3, y: 2.5 },
      { x: 4, y: 4 },
    ]);
  });

  it("averages values at the same x first", () => {
    expect(isotonic([2, 1, 2], [0.4, 0.1, 0.6])).toEqual([
      { x: 1, y: 0.1 },
      { x: 2, y: 0.5 },
    ]);
  });

  it("is linear between knots and flat past the ends", () => {
    const knots = [
      { x: 1, y: 0.1 },
      { x: 3, y: 0.5 },
    ];
    expect(interpolate(knots, 2)).toBeCloseTo(0.3);
    expect(interpolate(knots, 0)).toBe(0.1);
    expect(interpolate(knots, 9)).toBe(0.5);
  });
});

describe("within", () => {
  const point = {
    word: "w",
    quadrant: "red" as const,
    printed: null,
    x: 0.5,
    y: 0.1,
    common: 5,
  };

  it("takes both cells a point on a line between them touches", () => {
    // At 8 x 8, x = 0.5 is the line between columns 3 and 4
    expect(within(point, 8, 0, 3, 0)).toBe(true);
    expect(within(point, 8, 0, 4, 0)).toBe(true);
    expect(within(point, 8, 0, 5, 0)).toBe(false);
    expect(within(point, 8, 0, 5, 1)).toBe(true);
  });
});

describe("placeAllSizes", () => {
  const { words, ratings } = madeUp();
  const points = pointsFor(words, ratings);
  const layouts = placeAllSizes(points, { give: 0, fourByFour: "nearest" });

  it("puts a printed word's point at its printed cell, and a candidate's in its rated quadrant", () => {
    const printed = points.find((point) => point.word === "blue-p13");
    expect(printed).toMatchObject({ quadrant: "blue", x: 0.7, y: 0.3 });
    expect(
      points
        .filter((point) => !point.printed)
        .every((point) => point.word.startsWith(point.quadrant)),
    ).toBe(true);
  });

  it("fills every size, keeps the printed meter as 5 x 5 and nests each size in the next", () => {
    const score = scoreSizes(layouts, points);
    expect(
      score.fill.map(({ words: placed, cells }) => placed === cells),
    ).toEqual(SIZES.map(() => true));
    expect(
      score.anchors.every(
        ({ printed, exact }) => printed === 100 && exact === 100,
      ),
    ).toBe(true);
    expect(score.nesting.every(({ missing }) => missing.length === 0)).toBe(
      true,
    );
    const five = layouts.get(5);
    expect(five?.get("green-p24")).toEqual({
      quadrant: "green",
      row: 2,
      column: 4,
    });
    expect(
      [...(layouts.get(4)?.keys() ?? [])].every((word) => word.includes("-p")),
    ).toBe(true);
  });

  it("keeps the printed words' order from the 5 x 5 to the 8 x 8", () => {
    const [five, eight] = [layouts.get(5), layouts.get(8)];
    if (!five || !eight) throw new Error("missing a size");
    expect(between(five, 5, eight, 8).orderKept).toBe(1);
  });

  it("moves nothing when the same rater's layouts are compared", () => {
    expect(
      raterSwap(layouts, layouts).every(
        ({ moved, onlyOne }) => moved === 0 && onlyOne === 0,
      ),
    ).toBe(true);
  });
});
