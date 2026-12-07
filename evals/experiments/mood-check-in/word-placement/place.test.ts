import { describe, expect, it } from "bun:test";
import {
  assign,
  commonFrom,
  layout,
  placeQuadrant,
  quadrantOf,
  ranks,
  ratingsFrom,
  report,
  SIZE,
  scorePrinted,
  spearman,
  summarize,
} from "./place.mjs";

type Quadrant = "red" | "yellow" | "blue" | "green";
type Entry = {
  marked: string;
  printed: boolean;
  pleasantness: number;
  energy: number;
  spread: number;
  runs: number;
};

const QUADRANTS: Quadrant[] = ["red", "yellow", "blue", "green"];

// A small pseudo-random sequence, so the brute-force comparison is the same on every run.
function numbers(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function bestByBruteForce(cost: number[][]): number {
  const columns = cost[0].length;
  let best = Number.POSITIVE_INFINITY;
  const walk = (row: number, used: Set<number>, total: number) => {
    if (row === cost.length) {
      best = Math.min(best, total);
      return;
    }
    for (let column = 0; column < columns; column++) {
      if (used.has(column)) continue;
      used.add(column);
      walk(row + 1, used, total + cost[row][column]);
      used.delete(column);
    }
  };
  walk(0, new Set(), 0);
  return best;
}

// Ratings that sit exactly where a printed 5 x 5 grid puts its words: pleasantness rises with
// the meter's column and energy falls with its row.
function ratingAt(quadrant: Quadrant, row: number, column: number) {
  const top = quadrant === "red" || quadrant === "yellow";
  const left = quadrant === "red" || quadrant === "blue";
  const meterColumn = left ? column : 5 + column;
  const meterRow = top ? row : 5 + row;
  return { pleasantness: 1 + meterColumn * 0.85, energy: 9 - meterRow * 0.85 };
}

function printedMeter() {
  return Object.fromEntries(
    QUADRANTS.map((quadrant) => [
      quadrant,
      Array.from({ length: 5 }, (_, row) =>
        Array.from(
          { length: 5 },
          (_, column) => `${quadrant}-${row}-${column}`,
        ),
      ),
    ]),
  ) as Record<Quadrant, string[][]>;
}

describe("ranks and spearman", () => {
  it("shares the mean rank among ties", () => {
    expect(ranks([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
  });

  it("is 1 for the same order and -1 for the reverse", () => {
    expect(spearman([1, 2, 3, 4], [10, 40, 90, 160])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
  });
});

describe("quadrantOf", () => {
  it("counts exactly 5 as pleasant and as high energy", () => {
    expect(quadrantOf({ pleasantness: 5, energy: 5 })).toBe("yellow");
    expect(quadrantOf({ pleasantness: 4.9, energy: 5 })).toBe("red");
    expect(quadrantOf({ pleasantness: 4.9, energy: 4.9 })).toBe("blue");
    expect(quadrantOf({ pleasantness: 5, energy: 4.9 })).toBe("green");
  });
});

describe("assign", () => {
  it("finds the least total cost, as trying every assignment does", () => {
    const next = numbers(7);
    for (let trial = 0; trial < 30; trial++) {
      const rows = 1 + Math.floor(next() * 4);
      const columns = rows + Math.floor(next() * 3);
      const cost = Array.from({ length: rows }, () =>
        Array.from({ length: columns }, () => Math.round(next() * 20)),
      );
      const columnOfRow = assign(cost);
      expect(new Set(columnOfRow).size).toBe(rows);
      const total = columnOfRow.reduce(
        (sum, column, row) => sum + cost[row][column],
        0,
      );
      expect(total).toBe(bestByBruteForce(cost));
    }
  });

  it("refuses more rows than columns", () => {
    expect(() => assign([[1], [2]])).toThrow();
  });
});

describe("ratingsFrom and summarize", () => {
  it("collects each word's ratings from an export and averages them", () => {
    const exported = {
      results: {
        results: [
          {
            vars: { word: "Calm" },
            response: { output: '{"pleasantness": 7, "energy": 2}' },
          },
          {
            vars: { word: "Calm" },
            response: { output: '{"pleasantness": 8, "energy": 3}' },
          },
          {
            vars: { word: "Calm" },
            response: { output: "not a rating" },
          },
        ],
      },
    };
    const ratings = ratingsFrom([exported]);
    expect(ratings.get("Calm")).toHaveLength(2);
    expect(summarize(ratings.get("Calm") ?? [])).toEqual({
      pleasantness: 7.5,
      energy: 2.5,
      spread: 1,
      runs: 2,
    });
  });

  it("reads session raters' lists alongside an export", () => {
    const ratings = ratingsFrom([
      [
        { word: "Meh", pleasantness: 4.2, energy: 3 },
        { word: "Meh", pleasantness: 12, energy: 3 },
      ],
      [{ word: "Meh", pleasantness: 3.8, energy: 3.4 }],
    ]);
    const meh = summarize(ratings.get("Meh") ?? []);
    expect(meh.runs).toBe(2);
    expect(meh.pleasantness).toBeCloseTo(4);
    expect(meh.energy).toBeCloseTo(3.2);
    expect(meh.spread).toBeCloseTo(0.4);
  });
});

describe("commonFrom", () => {
  it("averages each word's 'how common' scores and skips anything else", () => {
    const common = commonFrom([
      [
        { word: "Meh", common: 6 },
        { word: "Meh", common: 12 },
        { word: "Calm", pleasantness: 7, energy: 2 },
      ],
      [{ word: "Meh", common: 7 }],
      { results: { results: [] } },
    ]);
    expect(common.get("Meh")).toBe(6.5);
    expect(common.has("Calm")).toBe(false);
  });
});

describe("placeQuadrant", () => {
  function entry(
    marked: string,
    printed: boolean,
    pleasantness: number,
    energy: number,
  ): Entry {
    return { marked, printed, pleasantness, energy, spread: 0, runs: 3 };
  }

  it("keeps every printed word, fills every cell and drops the rest", () => {
    const next = numbers(3);
    const pool: Entry[] = [
      ...Array.from({ length: 25 }, (_, i) =>
        entry(`printed-${i}`, true, 1 + next() * 4, 5 + next() * 4),
      ),
      ...Array.from({ length: SIZE * SIZE - 25 + 6 }, (_, i) =>
        entry(`new-${i}`, false, 1 + next() * 4, 5 + next() * 4),
      ),
    ];
    const { grid, dropped } = placeQuadrant(pool);
    const placed = grid.flat();
    expect(placed).toHaveLength(SIZE * SIZE);
    expect(new Set(placed.map((e) => e.marked)).size).toBe(SIZE * SIZE);
    expect(placed.filter((e) => e.printed)).toHaveLength(25);
    expect(dropped).toHaveLength(6);
    expect(dropped.every((e) => !e.printed)).toBe(true);
  });

  it("puts the least pleasant, highest energy word top left and the opposite bottom right", () => {
    const pool: Entry[] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        pool.push(
          entry(`${row}-${column}`, row < 5 && column < 5, column, 10 - row),
        );
      }
    }
    const { grid } = placeQuadrant(pool);
    expect(grid[0][0].marked).toBe("0-0");
    expect(grid[SIZE - 1][SIZE - 1].marked).toBe(`${SIZE - 1}-${SIZE - 1}`);
    expect(grid[3][5].marked).toBe("3-5");
  });

  it("gives a contested cell to the more common of two equally good fits", () => {
    const pool: Entry[] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        if (row === 3 && column === 3) continue;
        pool.push(
          entry(`${row}-${column}`, row < 5 && column < 5, column, 10 - row),
        );
      }
    }
    pool.push(
      { ...entry("Rare", false, 3, 7), common: 2 },
      { ...entry("Common", false, 3, 7), common: 8 },
    );
    const { grid, dropped } = placeQuadrant(pool);
    expect(grid.flat().map((e) => e.marked)).toContain("Common");
    expect(dropped.map((e) => e.marked)).toEqual(["Rare"]);
  });

  it("refuses a quadrant with fewer words than cells", () => {
    expect(() => placeQuadrant([entry("one", true, 2, 8)])).toThrow();
  });
});

describe("scorePrinted, layout and report", () => {
  const printed = printedMeter();
  const summaries = new Map<
    string,
    { pleasantness: number; energy: number; spread: number; runs: number }
  >();
  for (const quadrant of QUADRANTS) {
    printed[quadrant].forEach((row, r) => {
      row.forEach((word, c) => {
        summaries.set(word, {
          ...ratingAt(quadrant, r, c),
          spread: 0,
          runs: 3,
        });
      });
    });
  }

  it("scores ratings that match the printed meter as perfect", () => {
    const score = scorePrinted(printed, summaries);
    expect(score.rated).toBe(100);
    expect(score.sameQuadrant).toBe(1);
    expect(score.crossed).toEqual([]);
    expect(score.meter.pleasantness).toBeCloseTo(1);
    expect(score.meter.energy).toBeCloseTo(1);
  });

  it("names a printed word rated across a line", () => {
    const moved = new Map(summaries);
    moved.set("red-4-4", { pleasantness: 3, energy: 4, spread: 0, runs: 3 });
    const score = scorePrinted(printed, moved);
    expect(score.crossed).toEqual([
      { word: "red-4-4", printed: "red", rated: "blue" },
    ]);
  });

  it("lays out the meter with every printed word and enough candidates, and writes a report", () => {
    const next = numbers(11);
    const candidates: { word: string; aim: Quadrant }[] = [];
    const withCandidates = new Map(summaries);
    for (const quadrant of QUADRANTS) {
      for (let i = 0; i < SIZE * SIZE - 25 + 2; i++) {
        const word = `${quadrant}-new-${i}`;
        candidates.push({ word, aim: quadrant });
        const base = ratingAt(quadrant, 2, 2);
        withCandidates.set(word, {
          pleasantness: base.pleasantness + (next() - 0.5) * 3,
          energy: base.energy + (next() - 0.5) * 3,
          spread: 0,
          runs: 3,
        });
      }
    }
    // Keep every candidate inside the quadrant it was made for.
    for (const { word, aim } of candidates) {
      const rating = withCandidates.get(word);
      if (rating && quadrantOf(rating) !== aim) {
        const centre = ratingAt(aim, 2, 2);
        withCandidates.set(word, { ...rating, ...centre });
      }
    }
    const result = layout({ printed, candidates }, withCandidates);
    for (const quadrant of QUADRANTS) {
      const placed = result.grids[quadrant].flat();
      expect(placed).toHaveLength(SIZE * SIZE);
      expect(placed.filter((e: Entry) => e.printed)).toHaveLength(25);
    }
    expect(result.dropped).toHaveLength(8);
    const text = report(scorePrinted(printed, withCandidates), result);
    expect(text).toContain("## Against the printed meter");
    expect(text).toContain("Candidates left out:");
  });

  it("refuses to lay out a word with no rating", () => {
    expect(() =>
      layout(
        { printed, candidates: [{ word: "Meh", aim: "blue" }] },
        summaries,
      ),
    ).toThrow("No rating for: Meh");
  });
});
