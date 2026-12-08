import { describe, expect, it } from "bun:test";
import {
  averageRatings,
  between,
  interpolate,
  isotonic,
  placeAllSizes,
  pointsFor,
  quadrantsNear,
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

describe("within and quadrantsNear", () => {
  it("takes both cells a point on a line between them touches", () => {
    // At 8 x 8, x = 0.5 is the line between columns 3 and 4
    const point = { x: 0.5, y: 0.1 };
    expect(within(point, 8, 0, 3, 0)).toBe(true);
    expect(within(point, 8, 0, 4, 0)).toBe(true);
    expect(within(point, 8, 0, 5, 0)).toBe(false);
    expect(within(point, 8, 0, 5, 1)).toBe(true);
  });

  it("lets a rating near a quadrant line go either side of it", () => {
    expect(quadrantsNear({ pleasantness: 7, energy: 7 })).toEqual(["yellow"]);
    expect(quadrantsNear({ pleasantness: 5.2, energy: 7 }).sort()).toEqual([
      "red",
      "yellow",
    ]);
    expect(quadrantsNear({ pleasantness: 4.8, energy: 5.3 }).length).toBe(4);
  });
});

describe("placeAllSizes", () => {
  const { words, ratings } = madeUp();
  const points = pointsFor(words, ratings);
  const layouts = placeAllSizes(points, { give: 0, fourByFour: "nearest" });

  it("puts a printed word's point at its printed cell, and a candidate's in its rated quadrant", () => {
    const printed = points.find((point) => point.word === "blue-p13");
    expect(printed).toMatchObject({
      home: "blue",
      at: { blue: { x: 0.7, y: 0.3 } },
    });
    expect(
      points
        .filter((point) => !point.printed)
        .every((point) => point.word.startsWith(point.home)),
    ).toBe(true);
  });

  it("fills every size, keeps the printed meter as 5 x 5 and nests each size in the next", () => {
    for (const n of SIZES) expect(layouts.get(n)?.size).toBe(4 * n * n);
    expect(layouts.get(5)?.get("green-p24")).toEqual({
      quadrant: "green",
      row: 2,
      column: 4,
    });
    for (const n of [5, 6, 7, 8]) {
      const printed = points.filter((point) => point.printed);
      expect(
        printed.every((point) => {
          const cell = layouts.get(n)?.get(point.word);
          const at = point.at[point.home];
          return (
            cell &&
            at &&
            cell.quadrant === point.home &&
            within(at, n, cell.row, cell.column, 0)
          );
        }),
      ).toBe(true);
    }
    for (const [small, large] of [
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
    ]) {
      expect(
        [...(layouts.get(small)?.keys() ?? [])].every((word) =>
          layouts.get(large)?.has(word),
        ),
      ).toBe(true);
    }
    expect(
      [...(layouts.get(4)?.keys() ?? [])].every((word) => word.includes("-p")),
    ).toBe(true);
  });

  it("keeps the printed words' order from the 5 x 5 to the 8 x 8", () => {
    const [five, eight] = [layouts.get(5), layouts.get(8)];
    if (!five || !eight) throw new Error("missing a size");
    expect(between(five, 5, eight, 8).orderKept).toBe(1);
  });

  it("scores how far new words sit from their points and how many sit the wrong way round", () => {
    const score = scoreSizes(layouts, points, ratings);
    const eight = score.perSize.find((size) => size.n === 8);
    expect(eight?.fresh).toBe(156);
    expect(eight?.medianOff).toBeGreaterThanOrEqual(0);
    expect(eight?.reversedAmongNew).toBeLessThan(0.2);
  });

  it("keeps an excluded candidate off every size", () => {
    const without = pointsFor(words, ratings, new Set(["red-c0"]));
    expect(without.some((point) => point.word === "red-c0")).toBe(false);
  });

  it("moves nothing when the same rater's layouts are compared", () => {
    expect(
      raterSwap(layouts, layouts).every(
        ({ moved, onlyOne }) => moved === 0 && onlyOne === 0,
      ),
    ).toBe(true);
  });
});

describe("averageRatings", () => {
  it("averages the raters' means, and ranks how common within each rater", () => {
    const rating = (pleasantness: number, energy: number) => [
      { pleasantness, energy },
    ];
    const raters = new Map([
      [
        "B",
        {
          answers: 2,
          values: new Map([
            ["Calm", rating(7, 2)],
            ["Mad", rating(2, 8)],
          ]),
        },
      ],
      [
        "C",
        {
          answers: 2,
          values: new Map([
            ["Calm", rating(8, 3)],
            ["Mad", rating(1, 9)],
          ]),
        },
      ],
    ]);
    // C scores everything high; ranked, both raters put Calm above Mad equally
    const commons = new Map([
      [
        "B",
        {
          answers: 2,
          values: new Map([
            ["Calm", [6]],
            ["Mad", [3]],
          ]),
        },
      ],
      [
        "C",
        {
          answers: 2,
          values: new Map([
            ["Calm", [9]],
            ["Mad", [8]],
          ]),
        },
      ],
    ]);
    const averaged = averageRatings(raters, commons);
    expect(averaged.get("Calm")).toEqual({
      pleasantness: 7.5,
      energy: 2.5,
      common: 9,
      raters: 2,
    });
    expect(averaged.get("Mad")?.common).toBe(1);
  });
});
