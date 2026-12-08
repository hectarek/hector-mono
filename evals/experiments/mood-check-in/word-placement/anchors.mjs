// Placement by anchors (apps/mood-check-in/docs/feeling-words-plan.md, D1), for every size from
// 4 x 4 to 8 x 8 per quadrant. Every word gets one point in its quadrant, as fractions of the
// quadrant's width and height: a printed word the center of its printed cell, any other word
// the point its ratings map to through the printed words of its quadrant. Each size puts the
// words in the cells nearest their points by one assignment per quadrant, and takes its words
// from the next larger size's, so a word on one size is on every larger one.
//   bun experiments/mood-check-in/word-placement/anchors.mjs [ratings files...]
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assign,
  COMMON_WEIGHT,
  KEEP,
  quadrantOf,
  ratingsFrom,
  summarize,
} from "./place.mjs";
import { plain, readWords } from "./tests/load-words.mjs";

/** @typedef {import("./tests/load-words.mjs").Quadrant} Quadrant */
/** @typedef {{ pleasantness: number, energy: number, common?: number }} Rated */
/**
 * @typedef {{ word: string, quadrant: Quadrant, printed: { row: number, column: number } | null,
 *   x: number, y: number, common: number }} Point
 * @typedef {{ quadrant: Quadrant, row: number, column: number }} Cell
 * @typedef {Map<number, Map<string, Cell>>} Layouts each size's cell for each of its words
 * @typedef {{ give: number, fourByFour: "nearest" | "common" }} Options
 */

const HERE = dirname(fileURLToPath(import.meta.url));
/** @type {readonly Quadrant[]} */
const QUADRANTS = ["red", "yellow", "blue", "green"];
export const SIZES = [8, 7, 6, 5, 4];
const PRINTED = 5;
// A cell an anchor may not take
const OUTSIDE = 1e9;

/**
 * The isotonic fit of ys on xs (pool-adjacent-violators): the closest non-decreasing values,
 * one knot per distinct x.
 * @param {number[]} xs
 * @param {number[]} ys
 * @returns {{ x: number, y: number }[]}
 */
export function isotonic(xs, ys) {
  /** @type {Map<number, { sum: number, count: number }>} */
  const byX = new Map();
  xs.forEach((x, i) => {
    const entry = byX.get(x) ?? { sum: 0, count: 0 };
    byX.set(x, { sum: entry.sum + ys[i], count: entry.count + 1 });
  });
  /** @type {{ xs: number[], y: number, weight: number }[]} */
  const blocks = [];
  for (const [x, { sum, count }] of [...byX].sort((a, b) => a[0] - b[0])) {
    blocks.push({ xs: [x], y: sum / count, weight: count });
    while (
      blocks.length > 1 &&
      blocks[blocks.length - 2].y > blocks[blocks.length - 1].y
    ) {
      const last = /** @type {(typeof blocks)[number]} */ (blocks.pop());
      const before = /** @type {(typeof blocks)[number]} */ (blocks.pop());
      const weight = before.weight + last.weight;
      blocks.push({
        xs: [...before.xs, ...last.xs],
        y: (before.y * before.weight + last.y * last.weight) / weight,
        weight,
      });
    }
  }
  return blocks.flatMap((block) => block.xs.map((x) => ({ x, y: block.y })));
}

/**
 * The fit's value at x, linear between knots and flat past the ends.
 * @param {{ x: number, y: number }[]} knots sorted by x
 * @param {number} x
 */
export function interpolate(knots, x) {
  if (x <= knots[0].x) return knots[0].y;
  const last = knots[knots.length - 1];
  if (x >= last.x) return last.y;
  const i = knots.findIndex((knot) => knot.x > x);
  const [a, b] = [knots[i - 1], knots[i]];
  return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
}

/**
 * Every rated word's point. Within a quadrant, pleasantness maps to the column fraction and
 * energy to the row fraction through the isotonic fit of its printed words' printed places on
 * their ratings, so a word rated like a printed word sits near it. A printed word keeps its
 * printed quadrant; a candidate goes to the one its ratings fall in.
 * @param {import("./tests/load-words.mjs").Words} words
 * @param {Map<string, Rated>} ratings keyed by the word without syllable marks
 * @returns {Point[]}
 */
export function pointsFor(words, ratings) {
  /** @type {Point[]} */
  const points = [];
  /** @type {Partial<Record<Quadrant, { columns: { x: number, y: number }[], rows: { x: number, y: number }[] }>>} */
  const fits = {};
  for (const quadrant of QUADRANTS) {
    const placed = words.printed[quadrant].flatMap((cells, row) =>
      cells.map((marked, column) => ({ word: plain(marked), row, column })),
    );
    const rated = placed.filter(({ word }) => ratings.has(word));
    const of = (/** @type {string} */ word) =>
      /** @type {Rated} */ (ratings.get(word));
    fits[quadrant] = {
      columns: isotonic(
        rated.map(({ word }) => of(word).pleasantness),
        rated.map(({ column }) => (column + 0.5) / PRINTED),
      ),
      rows: isotonic(
        rated.map(({ word }) => -of(word).energy),
        rated.map(({ row }) => (row + 0.5) / PRINTED),
      ),
    };
    for (const { word, row, column } of placed) {
      points.push({
        word,
        quadrant,
        printed: { row, column },
        x: (column + 0.5) / PRINTED,
        y: (row + 0.5) / PRINTED,
        common: ratings.get(word)?.common ?? 5,
      });
    }
  }
  for (const { word: marked } of words.candidates) {
    const word = plain(marked);
    const rating = ratings.get(word);
    if (!rating) continue;
    const quadrant = quadrantOf(rating);
    const fit = /** @type {NonNullable<(typeof fits)[Quadrant]>} */ (
      fits[quadrant]
    );
    points.push({
      word,
      quadrant,
      printed: null,
      x: interpolate(fit.columns, rating.pleasantness),
      y: interpolate(fit.rows, -rating.energy),
      common: rating.common ?? 5,
    });
  }
  return points;
}

/**
 * Whether a cell of an n x n grid is within `give` cells of a point, beyond the cells the point
 * touches.
 * @param {Point} point
 * @param {number} n
 * @param {number} row
 * @param {number} column
 * @param {number} give
 */
export function within(point, n, row, column, give) {
  const reach = 0.5 + give + 1e-9;
  return (
    Math.abs(column + 0.5 - point.x * n) <= reach &&
    Math.abs(row + 0.5 - point.y * n) <= reach
  );
}

/**
 * One size's cells, quadrant by quadrant: the assignment with the least squared distance from
 * each word's point to its cell, a candidate's cost lowered by how common it is. From 5 x 5 up,
 * every printed word is kept and stays within `give` cells of its point; a 4 x 4 holds printed
 * words only, the nearest ones, or with `fourByFour: "common"` the more common ones on a close
 * call.
 * @param {Point[]} points the words this size may use
 * @param {number} n
 * @param {Options} options
 * @returns {Map<string, Cell>}
 */
export function placeSize(points, n, options) {
  /** @type {Map<string, Cell>} */
  const cells = new Map();
  for (const quadrant of QUADRANTS) {
    const pool = points.filter(
      (point) => point.quadrant === quadrant && (n >= PRINTED || point.printed),
    );
    if (pool.length < n * n) {
      throw new Error(
        `${quadrant} has ${pool.length} words for ${n * n} cells at ${n} x ${n}`,
      );
    }
    /** @type {number[][]} */
    const cost = [];
    for (let cell = 0; cell < n * n; cell++) {
      const row = Math.floor(cell / n);
      const column = cell % n;
      cost.push(
        pool.map((point) => {
          const distance =
            (column + 0.5 - point.x * n) ** 2 + (row + 0.5 - point.y * n) ** 2;
          const commonness = COMMON_WEIGHT * (point.common - 5);
          if (!point.printed) return distance - commonness;
          if (!within(point, n, row, column, options.give)) return OUTSIDE;
          if (n < PRINTED)
            return options.fourByFour === "common"
              ? distance - commonness
              : distance;
          return distance - KEEP;
        }),
      );
    }
    assign(cost).forEach((w, cell) => {
      cells.set(pool[w].word, {
        quadrant,
        row: Math.floor(cell / n),
        column: cell % n,
      });
    });
  }
  return cells;
}

/**
 * Every size, the largest first, each taking its words from the one before.
 * @param {Point[]} points
 * @param {Options} options
 * @returns {Layouts}
 */
export function placeAllSizes(points, options) {
  /** @type {Layouts} */
  const layouts = new Map();
  let pool = points;
  for (const n of SIZES) {
    const cells = placeSize(pool, n, options);
    layouts.set(n, cells);
    pool = pool.filter((point) => cells.has(point.word));
  }
  return layouts;
}

/** @param {number[]} xs */
const median = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : Number.NaN;
};
/** @param {Cell} cell @param {number} n */
const fraction = (cell, n) => ({
  x: (cell.column + 0.5) / n,
  y: (cell.row + 0.5) / n,
});

/**
 * How far words move between two sizes, in cells of the smaller one, and how many pairs keep
 * their order (plan, tests 11 and 12). A pair keeps an order when it differs on the smaller
 * size and goes the same way on the larger.
 * @param {Map<string, Cell>} small
 * @param {number} n
 * @param {Map<string, Cell>} large
 * @param {number} m
 */
export function between(small, n, large, m) {
  const shared = [...small.keys()].filter((word) => large.has(word));
  const moves = shared.map((word) => {
    const a = fraction(/** @type {Cell} */ (small.get(word)), n);
    const b = fraction(/** @type {Cell} */ (large.get(word)), m);
    return Math.hypot(b.x - a.x, b.y - a.y) * n;
  });
  let kept = 0;
  let pairs = 0;
  for (let i = 0; i < shared.length; i++) {
    for (let j = i + 1; j < shared.length; j++) {
      const [a, b] = [shared[i], shared[j]].map(
        (word) => /** @type {Cell} */ (small.get(word)),
      );
      const [c, d] = [shared[i], shared[j]].map(
        (word) => /** @type {Cell} */ (large.get(word)),
      );
      if (a.quadrant !== b.quadrant) continue;
      for (const axis of /** @type {const} */ (["column", "row"])) {
        if (a[axis] === b[axis]) continue;
        pairs++;
        if (Math.sign(a[axis] - b[axis]) === Math.sign(c[axis] - d[axis]))
          kept++;
      }
    }
  }
  return {
    words: shared.length,
    withinHalfCell: shared.length
      ? moves.filter((move) => move <= 0.5 + 1e-9).length / shared.length
      : 1,
    medianMove: median(moves),
    maxMove: Math.max(0, ...moves),
    orderKept: pairs ? kept / pairs : 1,
  };
}

/**
 * The plan's tests 9 to 15 on one set of layouts.
 * @param {Layouts} layouts
 * @param {Point[]} points
 */
export function scoreSizes(layouts, points) {
  const byWord = new Map(points.map((point) => [point.word, point]));
  const at = (/** @type {number} */ n) =>
    /** @type {Map<string, Cell>} */ (layouts.get(n));
  const sizes = [...layouts.keys()].sort((a, b) => a - b);
  const anchors = sizes
    .filter((n) => n >= PRINTED)
    .map((n) => {
      const printed = [...at(n)].filter(([word]) => byWord.get(word)?.printed);
      const inPlace = (/** @type {number} */ give) =>
        printed.filter(([word, cell]) =>
          within(
            /** @type {Point} */ (byWord.get(word)),
            n,
            cell.row,
            cell.column,
            give,
          ),
        ).length;
      return {
        n,
        printed: printed.length,
        exact: inPlace(0),
        withinOne: inPlace(1),
      };
    });
  const nesting = sizes.slice(0, -1).map((n, i) => ({
    n,
    m: sizes[i + 1],
    missing: [...at(n).keys()].filter((word) => !at(sizes[i + 1]).has(word)),
  }));
  const pairs = sizes.flatMap((n, i) =>
    sizes.slice(i + 1).map((m) => ({ n, m, ...between(at(n), n, at(m), m) })),
  );
  // Test 13: a candidate and a printed word whose points are a cell or more apart on an axis
  // shouldn't sit the other way round
  const betweenAnchors = sizes
    .filter((n) => n >= PRINTED)
    .map((n) => {
      const placed = [...at(n)].map(([word, cell]) => ({
        cell,
        point: /** @type {Point} */ (byWord.get(word)),
      }));
      let reversed = 0;
      let pairs = 0;
      for (const w of placed.filter(({ point }) => !point.printed)) {
        for (const a of placed.filter(
          ({ point }) => point.printed && point.quadrant === w.point.quadrant,
        )) {
          for (const [axis, by] of /** @type {const} */ ([
            ["column", "x"],
            ["row", "y"],
          ])) {
            if (Math.abs(w.point[by] - a.point[by]) * n < 1) continue;
            pairs++;
            if (
              Math.sign(w.cell[axis] - a.cell[axis]) ===
              -Math.sign(w.point[by] - a.point[by])
            )
              reversed++;
          }
        }
      }
      return { n, pairs, notReversed: pairs ? 1 - reversed / pairs : 1 };
    });
  const quadrantMismatches = sizes.flatMap((n) =>
    [...at(n)]
      .filter(([word, cell]) => byWord.get(word)?.quadrant !== cell.quadrant)
      .map(([word]) => `${word} at ${n}`),
  );
  const largest = sizes[sizes.length - 1];
  const fill = sizes.map((n) => ({ n, words: at(n).size, cells: 4 * n * n }));
  const droppedCommon = points
    .filter((point) => !point.printed && !at(largest).has(point.word))
    .sort((a, b) => b.common - a.common)
    .slice(0, 8)
    .map((point) => `${point.word} (${point.common.toFixed(1)})`);
  return {
    anchors,
    nesting,
    pairs,
    betweenAnchors,
    quadrantMismatches,
    fill,
    droppedCommon,
  };
}

/**
 * Test 16: how many words two raters' layouts put in different cells, size by size, and how
 * many are on one and not the other.
 * @param {Layouts} a
 * @param {Layouts} b
 */
export function raterSwap(a, b) {
  return [...a.keys()].map((n) => {
    const [x, y] = [a, b].map(
      (layouts) => /** @type {Map<string, Cell>} */ (layouts.get(n)),
    );
    const shared = [...x.keys()].filter((word) => y.has(word));
    const moved = shared.filter((word) => {
      const [p, q] = [x.get(word), y.get(word)];
      return (
        p?.quadrant !== q?.quadrant ||
        p?.row !== q?.row ||
        p?.column !== q?.column
      );
    });
    return {
      n,
      shared: shared.length,
      moved: moved.length,
      onlyOne: x.size - shared.length,
    };
  });
}

/**
 * Today's layouts, for comparison: the printed meter as 5 x 5 and layout.json's grids as 8 x 8.
 * @param {import("./tests/load-words.mjs").Words} words
 * @param {Record<Quadrant, string[][]>} grids
 * @returns {Layouts}
 */
export function todaysLayouts(words, grids) {
  /** @param {Record<Quadrant, string[][]>} source */
  const cells = (source) =>
    new Map(
      QUADRANTS.flatMap((quadrant) =>
        source[quadrant].flatMap((row, r) =>
          row.map(
            (marked, c) =>
              /** @type {[string, Cell]} */ ([
                plain(marked),
                { quadrant, row: r, column: c },
              ]),
          ),
        ),
      ),
    );
  return new Map([
    [5, cells(words.printed)],
    [8, cells(grids)],
  ]);
}

const percent = (/** @type {number} */ share) => `${Math.round(share * 100)}%`;

/**
 * The report's lines for one set of layouts.
 * @param {string} title
 * @param {ReturnType<typeof scoreSizes>} score
 */
function lines(title, score) {
  const pair = (/** @type {number} */ n, /** @type {number} */ m) =>
    score.pairs.find((p) => p.n === n && p.m === m);
  const printedVsLargest = pair(5, 8);
  return [
    `## ${title}`,
    `- Anchors (test 9): ${score.anchors.map(({ n, printed, exact, withinOne }) => `${n}x${n} ${exact}/${printed} in place, ${withinOne} within one`).join("; ")}`,
    `- Nesting (test 10): ${score.nesting.map(({ n, m, missing }) => `${n} in ${m}: ${missing.length} missing`).join("; ")}`,
    `- Distance (test 11): ${score.pairs.map(({ n, m, withinHalfCell, medianMove, maxMove }) => `${n}->${m} ${percent(withinHalfCell)} within half a cell, median ${medianMove.toFixed(2)}, max ${maxMove.toFixed(2)}`).join("; ")}`,
    `- Order (test 12): ${score.pairs.map(({ n, m, orderKept }) => `${n}->${m} ${percent(orderKept)}`).join("; ")}`,
    printedVsLargest
      ? `- Printed 5x5 to 8x8: median move ${printedVsLargest.medianMove.toFixed(2)} cells of the 5x5, ${percent(printedVsLargest.withinHalfCell)} within half a cell, ${percent(printedVsLargest.orderKept)} of orders kept`
      : "",
    `- Between anchors (test 13): ${score.betweenAnchors.map(({ n, notReversed }) => `${n}x${n} ${percent(notReversed)}`).join("; ")}`,
    `- Quadrant (test 14): ${score.quadrantMismatches.length} out of their rated quadrant`,
    `- Full grid (test 15): ${score.fill.map(({ n, words, cells }) => `${n}x${n} ${words}/${cells}`).join("; ")}; most common left out: ${score.droppedCommon.join(", ")}`,
    "",
  ].filter((line, i, all) => line !== "" || i === all.length - 1);
}

if (import.meta.main) {
  const runFiles = process.argv.slice(2);
  const words = await readWords();
  /** @type {Record<string, Rated & { spread: number }>} */
  const averaged = JSON.parse(
    await readFile(join(HERE, "ratings.json"), "utf8"),
  );
  const ratings = new Map(
    Object.entries(averaged).map(([word, rated]) => [plain(word), rated]),
  );
  const points = pointsFor(words, ratings);
  /** @type {Options} */
  const chosen = { give: 0, fourByFour: "nearest" };
  const layouts = placeAllSizes(points, chosen);
  const today = todaysLayouts(
    words,
    JSON.parse(await readFile(join(HERE, "layout.json"), "utf8")),
  );
  const out = [
    "# Placement by anchors: run 2's Opus ratings",
    "",
    ...lines(
      "Today's method (printed 5x5, layout.json's 8x8)",
      scoreSizes(today, points),
    ),
    ...lines(
      "By anchors, exact anchors, nearest 4x4",
      scoreSizes(layouts, points),
    ),
    ...lines(
      "By anchors, anchors within one cell",
      scoreSizes(placeAllSizes(points, { ...chosen, give: 1 }), points),
    ),
    ...lines(
      "By anchors, the more common 4x4",
      scoreSizes(
        placeAllSizes(points, { ...chosen, fourByFour: "common" }),
        points,
      ),
    ),
  ];
  // Test 16: each rater's run on its own, with the averaged "how common" scores
  if (runFiles.length > 1) {
    const perRun = await Promise.all(
      runFiles.map(async (file) => {
        const byWord = ratingsFrom([JSON.parse(await readFile(file, "utf8"))]);
        const run = new Map(
          [...byWord].map(([word, list]) => [
            plain(word),
            { ...summarize(list), common: ratings.get(plain(word))?.common },
          ]),
        );
        return placeAllSizes(pointsFor(words, run), chosen);
      }),
    );
    out.push("## Rater swap (test 16), one run against another");
    for (let i = 0; i < perRun.length; i++) {
      for (let j = i + 1; j < perRun.length; j++) {
        out.push(
          `- Runs ${i + 1} and ${j + 1}: ${raterSwap(perRun[i], perRun[j])
            .map(
              ({ n, moved, shared, onlyOne }) =>
                `${n}x${n} ${moved}/${shared} moved, ${onlyOne} on one only`,
            )
            .join("; ")}`,
        );
      }
    }
    out.push("");
  }
  /** @type {Record<string, Record<Quadrant, string[][]>>} */
  const grids = {};
  for (const [n, cells] of layouts) {
    const grid = Object.fromEntries(
      QUADRANTS.map((quadrant) => [
        quadrant,
        Array.from({ length: n }, () => Array(n).fill("")),
      ]),
    );
    for (const [word, { quadrant, row, column }] of cells)
      grid[quadrant][row][column] = word;
    grids[`${n}x${n}`] = /** @type {Record<Quadrant, string[][]>} */ (grid);
  }
  await writeFile(
    join(HERE, "results/anchors-layouts.json"),
    `${JSON.stringify(grids, null, 2)}\n`,
  );
  await writeFile(join(HERE, "results/anchors-report.md"), out.join("\n"));
  console.log(out.join("\n"));
}
