// Placement by anchors (apps/mood-check-in/docs/feeling-words-plan.md, D1), for every size from
// 4 x 4 to 8 x 8 per quadrant. Every word gets a point in a quadrant, as fractions of the
// quadrant's width and height: a printed word the center of its printed cell, any other word
// the point its ratings map to through the printed words of that quadrant. Each size puts the
// words in the cells nearest their points by one assignment over the whole meter, and takes its
// words from the next larger size's, so a word on one size is on every larger one. A candidate
// rated within half a point of a quadrant line may go either side of it, wherever it fits best.
//   bun anchors.mjs --ratings <export> ... --common <export> ... [--session-ratings <file> ...]
//     [--session-common <file> ...] [--common-without G] [--freeze]
// It reads excluded.json for words that stay off the meter, writes results/anchors-report.md, and
// with --freeze writes layouts.json and ratings-averaged.json, which are committed.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parseCommon, parseRating } from "./checks.mjs";
import {
  assign,
  COMMON_WEIGHT,
  KEEP,
  quadrantOf,
  ranks,
  summarize,
} from "./place.mjs";
import { byRater, sessionRows } from "./raters.mjs";
import { plain, readWords } from "./tests/load-words.mjs";

/** @typedef {import("./tests/load-words.mjs").Quadrant} Quadrant */
/** @typedef {{ pleasantness: number, energy: number, common?: number }} Rated */
/**
 * @typedef {{ word: string, home: Quadrant, printed: { row: number, column: number } | null,
 *   at: Partial<Record<Quadrant, { x: number, y: number }>>, common: number }} Point
 *   `home` is the quadrant the ratings fall in (a printed word's printed one); `at` has the
 *   word's point in each quadrant it may be placed in
 * @typedef {{ quadrant: Quadrant, row: number, column: number }} Cell
 * @typedef {Map<number, Map<string, Cell>>} Layouts each size's cell for each of its words
 * @typedef {{ give: number, fourByFour: "nearest" | "common" }} Options
 */

const HERE = dirname(fileURLToPath(import.meta.url));
/** @type {readonly Quadrant[]} */
const QUADRANTS = ["red", "yellow", "blue", "green"];
export const SIZES = [8, 7, 6, 5, 4];
const PRINTED = 5;
// A cell a word may not take
const OUTSIDE = 1e9;
// A candidate rated within this of a quadrant line may be placed either side of it
export const LINE = 0.5;
// What a cell across the line costs such a word, in squared cells: it crosses only for a clearly
// better fit
const ACROSS = 1;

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
 * The quadrants a rating may be placed in: the one it falls in, and any across a line it sits
 * within LINE of.
 * @param {Rated} rating
 * @returns {Quadrant[]}
 */
export function quadrantsNear({ pleasantness, energy }) {
  const sides = (/** @type {number} */ value) =>
    Math.abs(value - 5) < LINE ? [true, false] : [value >= 5];
  return sides(energy).flatMap((high) =>
    sides(pleasantness).map((pleasant) =>
      high ? (pleasant ? "yellow" : "red") : pleasant ? "green" : "blue",
    ),
  );
}

/**
 * Every rated word's point. Within a quadrant, pleasantness maps to the column fraction and
 * energy to the row fraction through the isotonic fit of its printed words' printed places on
 * their ratings, so a word rated like a printed word sits near it. A printed word keeps its
 * printed quadrant and cell; a candidate gets a point in each quadrant its ratings are near.
 * @param {import("./tests/load-words.mjs").Words} words
 * @param {Map<string, Rated>} ratings keyed by the word without syllable marks
 * @param {Set<string>} [excluded] candidates kept off the meter
 * @returns {Point[]}
 */
export function pointsFor(words, ratings, excluded = new Set()) {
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
        home: quadrant,
        printed: { row, column },
        at: {
          [quadrant]: { x: (column + 0.5) / PRINTED, y: (row + 0.5) / PRINTED },
        },
        common: ratings.get(word)?.common ?? 5,
      });
    }
  }
  for (const { word: marked } of words.candidates) {
    const word = plain(marked);
    const rating = ratings.get(word);
    if (!rating || excluded.has(word)) continue;
    /** @type {Point["at"]} */
    const at = {};
    for (const quadrant of quadrantsNear(rating)) {
      const fit = /** @type {NonNullable<(typeof fits)[Quadrant]>} */ (
        fits[quadrant]
      );
      at[quadrant] = {
        x: interpolate(fit.columns, rating.pleasantness),
        y: interpolate(fit.rows, -rating.energy),
      };
    }
    points.push({
      word,
      home: quadrantOf(rating),
      printed: null,
      at,
      common: rating.common ?? 5,
    });
  }
  return points;
}

/**
 * Whether a cell of an n x n grid is within `give` cells of a point, beyond the cells the point
 * touches.
 * @param {{ x: number, y: number }} point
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
 * One size's cells, by one assignment over the whole meter: the least squared distance from each
 * word's point to its cell, a candidate's cost lowered by how common it is. A word takes a cell
 * only in a quadrant it has a point in. From 5 x 5 up, every printed word is kept and stays
 * within `give` cells of its point; a 4 x 4 holds printed words only, the nearest ones, or with
 * `fourByFour: "common"` the more common ones on a close call.
 * @param {Point[]} points the words this size may use
 * @param {number} n
 * @param {Options} options
 * @returns {Map<string, Cell>}
 */
export function placeSize(points, n, options) {
  const pool = points.filter((point) => n >= PRINTED || point.printed);
  if (pool.length < 4 * n * n) {
    throw new Error(
      `${pool.length} words for ${4 * n * n} cells at ${n} x ${n}`,
    );
  }
  /** @type {Cell[]} */
  const cells = QUADRANTS.flatMap((quadrant) =>
    Array.from({ length: n * n }, (_, cell) => ({
      quadrant,
      row: Math.floor(cell / n),
      column: cell % n,
    })),
  );
  const cost = cells.map(({ quadrant, row, column }) =>
    pool.map((point) => {
      const at = point.at[quadrant];
      if (!at) return OUTSIDE;
      const distance =
        (column + 0.5 - at.x * n) ** 2 +
        (row + 0.5 - at.y * n) ** 2 +
        (quadrant === point.home ? 0 : ACROSS);
      const commonness = COMMON_WEIGHT * (point.common - 5);
      if (!point.printed) return distance - commonness;
      if (!within(at, n, row, column, options.give)) return OUTSIDE;
      if (n < PRINTED)
        return options.fourByFour === "common"
          ? distance - commonness
          : distance;
      return distance - KEEP;
    }),
  );
  const wordOfCell = assign(cost);
  /** @type {Map<string, Cell>} */
  const placed = new Map();
  wordOfCell.forEach((w, c) => {
    if (cost[c][w] >= OUTSIDE / 2) {
      throw new Error(
        `No word fits ${cells[c].quadrant} at ${n} x ${n}: too few words rated in or near it`,
      );
    }
    placed.set(pool[w].word, cells[c]);
  });
  return placed;
}

/**
 * Every size, the largest first, each taking its words from the one before, in the quadrant the
 * size before put them in.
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
    pool = pool.flatMap((point) => {
      const cell = cells.get(point.word);
      return cell
        ? [{ ...point, at: { [cell.quadrant]: point.at[cell.quadrant] } }]
        : [];
    });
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
 * The tests that can fail, on one set of layouts (the plan's tests 11 to 14, and two added on
 * 2026-12-08 after a review): how far words sit from their own points, how often a word sits the
 * wrong side of another against the raw ratings, and how sizes compare. That printed words keep
 * their cells, that sizes nest and that grids are full hold by construction, so they're asserted
 * in the tests, not scored here.
 * @param {Layouts} layouts
 * @param {Point[]} points
 * @param {Map<string, Rated>} ratings
 */
export function scoreSizes(layouts, points, ratings) {
  const byWord = new Map(points.map((point) => [point.word, point]));
  const at = (/** @type {number} */ n) =>
    /** @type {Map<string, Cell>} */ (layouts.get(n));
  const sizes = [...layouts.keys()].sort((a, b) => a - b);
  const pairs = sizes.flatMap((n, i) =>
    sizes.slice(i + 1).map((m) => ({ n, m, ...between(at(n), n, at(m), m) })),
  );
  const perSize = sizes
    .filter((n) => n >= PRINTED)
    .map((n) => {
      const placed = [...at(n)].flatMap(([word, cell]) => {
        const point = byWord.get(word);
        const rating = ratings.get(word);
        return point && rating ? [{ word, cell, point, rating }] : [];
      });
      // How far each new word's cell is from its own point, in cells
      const off = placed
        .filter(({ point }) => !point.printed)
        .map(({ cell, point }) => {
          const p = point.at[cell.quadrant] ?? { x: 0.5, y: 0.5 };
          return Math.hypot(
            cell.column + 0.5 - p.x * n,
            cell.row + 0.5 - p.y * n,
          );
        });
      // Pairs in one quadrant whose ratings differ by half a point or more on an axis, and that
      // sit the other way round on it: a new word against a printed one, and two new words
      const tally = { printed: [0, 0], fresh: [0, 0] };
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const [a, b] = [placed[i], placed[j]];
          if (
            a.cell.quadrant !== b.cell.quadrant ||
            (a.point.printed && b.point.printed)
          )
            continue;
          const kind =
            a.point.printed || b.point.printed ? tally.printed : tally.fresh;
          for (const [axis, key, sign] of /** @type {const} */ ([
            ["column", "pleasantness", 1],
            ["row", "energy", -1],
          ])) {
            const gap = a.rating[key] - b.rating[key];
            if (Math.abs(gap) < 0.5) continue;
            kind[1]++;
            if (
              Math.sign(a.cell[axis] - b.cell[axis]) ===
              -sign * Math.sign(gap)
            )
              kind[0]++;
          }
        }
      }
      const share = (/** @type {number[]} */ [bad, all]) =>
        all ? bad / all : 0;
      return {
        n,
        fresh: off.length,
        medianOff: median(off),
        overOne: off.length ? off.filter((d) => d > 1).length / off.length : 0,
        overTwo: off.length ? off.filter((d) => d > 2).length / off.length : 0,
        reversedAgainstPrinted: share(tally.printed),
        reversedAmongNew: share(tally.fresh),
        acrossALine: placed
          .filter(({ cell, point }) => cell.quadrant !== point.home)
          .map(({ word }) => word),
      };
    });
  const largest = sizes[sizes.length - 1];
  const droppedCommon = points
    .filter((point) => !point.printed && !at(largest).has(point.word))
    .sort((a, b) => b.common - a.common)
    .slice(0, 8)
    .map((point) => `${point.word} (${point.common.toFixed(1)})`);
  return { pairs, perSize, droppedCommon };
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
  return [
    `## ${title}`,
    `- New words' distance from their own points, in cells: ${score.perSize
      .filter((s) => s.fresh > 0)
      .map(
        (s) =>
          `${s.n}x${s.n} median ${s.medianOff.toFixed(2)}, ${percent(s.overOne)} over one, ${percent(s.overTwo)} over two`,
      )
      .join("; ")}`,
    `- Wrong way round against the raw ratings (pairs half a point or more apart): ${score.perSize
      .filter((s) => s.fresh > 0)
      .map(
        (s) =>
          `${s.n}x${s.n} ${percent(s.reversedAgainstPrinted)} new against printed, ${percent(s.reversedAmongNew)} new against new`,
      )
      .join("; ")}`,
    `- Distance between sizes (test 11): ${score.pairs.map(({ n, m, withinHalfCell, medianMove, maxMove }) => `${n}->${m} ${percent(withinHalfCell)} within half a cell, median ${medianMove.toFixed(2)}, max ${maxMove.toFixed(2)}`).join("; ")}`,
    `- Order between sizes (test 12): ${score.pairs.map(({ n, m, orderKept }) => `${n}->${m} ${percent(orderKept)}`).join("; ")}`,
    `- Placed across a quadrant line from their ratings: ${score.perSize.at(-1)?.acrossALine.join(", ") || "none"}`,
    `- Most common left out: ${score.droppedCommon.join(", ")}`,
    "",
  ];
}

/**
 * Every word's ratings from the raters' answers: pleasantness and energy as the mean of each
 * rater's mean, and how common as the mean of each rater's rank among its own scores, spread over
 * 1 to 9, so a rater who scores everything high or low counts the same as the others.
 * @param {ReturnType<typeof byRater<import("./checks.mjs").Rating>>} ratings
 * @param {ReturnType<typeof byRater<number>>} commons
 * @returns {Map<string, Required<Rated> & { raters: number }>}
 */
export function averageRatings(ratings, commons) {
  const mean = (/** @type {number[]} */ xs) =>
    xs.reduce((sum, x) => sum + x, 0) / xs.length;
  /** @type {Map<string, number[]>} */
  const ranked = new Map();
  for (const { values } of commons.values()) {
    const scored = [...values].map(([word, scores]) => ({
      word,
      score: mean(scores),
    }));
    const rank = ranks(scored.map(({ score }) => score));
    scored.forEach(({ word }, i) => {
      const onScale =
        scored.length > 1 ? 1 + (8 * (rank[i] - 1)) / (scored.length - 1) : 5;
      ranked.set(plain(word), [...(ranked.get(plain(word)) ?? []), onScale]);
    });
  }
  /** @type {Map<string, { pleasantness: number[], energy: number[] }>} */
  const pooled = new Map();
  for (const { values } of ratings.values()) {
    for (const [word, list] of values) {
      const summary = summarize(list);
      const entry = pooled.get(plain(word)) ?? { pleasantness: [], energy: [] };
      entry.pleasantness.push(summary.pleasantness);
      entry.energy.push(summary.energy);
      pooled.set(plain(word), entry);
    }
  }
  return new Map(
    [...pooled].map(([word, { pleasantness, energy }]) => [
      word,
      {
        pleasantness: mean(pleasantness),
        energy: mean(energy),
        common: mean(ranked.get(word) ?? [5]),
        raters: pleasantness.length,
      },
    ]),
  );
}

if (import.meta.main) {
  const list = /** @type {const} */ ({
    type: "string",
    multiple: true,
    default: [],
  });
  const { values } = parseArgs({
    options: {
      ratings: list,
      common: list,
      "session-ratings": list,
      "session-common": list,
      "session-label": { type: "string", default: "A" },
      "common-without": list,
      freeze: { type: "boolean", default: false },
    },
  });
  if (values.ratings.length === 0)
    throw new Error("Give at least one --ratings export");
  const read = async (/** @type {string} */ path) =>
    JSON.parse(await readFile(path, "utf8"));
  const rows = async (
    /** @type {string[]} */ exports,
    /** @type {string[]} */ session,
  ) => ({
    results: {
      results: [
        ...(await Promise.all(exports.map(read))).flatMap(
          (exported) => exported.results?.results ?? [],
        ),
        ...sessionRows(
          values["session-label"],
          await Promise.all(session.map(read)),
        ),
      ],
    },
  });
  const raters = byRater(
    await rows(values.ratings, values["session-ratings"]),
    parseRating,
  );
  const commons = byRater(
    await rows(values.common, values["session-common"]),
    parseCommon,
  );
  for (const label of values["common-without"]) commons.delete(label);
  const ratings = averageRatings(raters, commons);
  const words = await readWords();
  const excludedPath = join(HERE, "excluded.json");
  /** @type {Record<string, string>} */
  const excludedWords = existsSync(excludedPath)
    ? await read(excludedPath)
    : {};
  const excluded = new Set(Object.keys(excludedWords));
  const points = pointsFor(words, ratings, excluded);
  /** @type {Options} */
  const options = { give: 0, fourByFour: "nearest" };
  const layouts = placeAllSizes(points, options);
  const out = [
    `# Placement by anchors: the average of raters ${[...raters.keys()].sort().join(" ")}`,
    "",
    `How common: raters ${[...commons.keys()].sort().join(" ")}, each ranked. Kept off the meter: ${[...excluded].join(", ") || "none"}.`,
    "",
    ...lines("By anchors", scoreSizes(layouts, points, ratings)),
    ...lines(
      "Today's layout (the printed 5x5 and layout.json's 8x8), scored the same way",
      scoreSizes(
        todaysLayouts(words, await read(join(HERE, "layout.json"))),
        pointsFor(words, ratings),
        ratings,
      ),
    ),
  ];
  // Test 16: three raters' layout against the other raters', every way of splitting them
  const labels = [...raters.keys()].sort();
  if (labels.length >= 4) {
    const half = Math.floor(labels.length / 2);
    /** @type {string[][]} */
    const splits = [];
    const choose = (
      /** @type {number} */ from,
      /** @type {string[]} */ picked,
    ) => {
      if (picked.length === half)
        return void (picked.includes(labels[0]) && splits.push(picked));
      for (let i = from; i < labels.length; i++)
        choose(i + 1, [...picked, labels[i]]);
    };
    choose(0, []);
    const layoutOf = (/** @type {string[]} */ set) => {
      const part = averageRatings(
        new Map(
          set.map((label) => [
            label,
            /** @type {NonNullable<ReturnType<typeof raters.get>>} */ (
              raters.get(label)
            ),
          ]),
        ),
        commons,
      );
      return /** @type {Map<string, Cell>} */ (
        placeAllSizes(pointsFor(words, part, excluded), options).get(8)
      );
    };
    const results = splits.map((set) => {
      const [a, b] = [
        layoutOf(set),
        layoutOf(labels.filter((label) => !set.includes(label))),
      ];
      const shared = [...a.keys()].filter(
        (word) => b.has(word) && !points.find((p) => p.word === word)?.printed,
      );
      const steps = shared.map((word) => {
        const [p, q] = [
          /** @type {Cell} */ (a.get(word)),
          /** @type {Cell} */ (b.get(word)),
        ];
        return p.quadrant === q.quadrant
          ? Math.max(Math.abs(p.row - q.row), Math.abs(p.column - q.column))
          : 9;
      });
      return {
        shared: shared.length,
        same: steps.filter((d) => d === 0).length,
        one: steps.filter((d) => d === 1).length,
        more: steps.filter((d) => d > 1).length,
      };
    });
    const avg = (/** @type {keyof (typeof results)[number]} */ key) =>
      Math.round(results.reduce((sum, r) => sum + r[key], 0) / results.length);
    out.push(
      "## Half the raters against the other half (test 16), 8x8, new words",
      `- Over ${results.length} ways of splitting them: of about ${avg("shared")} shared new words, ${avg("same")} in the same cell, ${avg("one")} one cell away, ${avg("more")} farther`,
      "",
    );
  }
  /** @type {Record<string, Record<Quadrant, string[][]>>} */
  const grids = {};
  const marked = new Map(
    [
      ...Object.values(words.printed).flat(2),
      ...words.candidates.map((candidate) => candidate.word),
    ].map((word) => [plain(word), word]),
  );
  for (const [n, cells] of layouts) {
    const grid = Object.fromEntries(
      QUADRANTS.map((quadrant) => [
        quadrant,
        Array.from({ length: n }, () => Array(n).fill("")),
      ]),
    );
    for (const [word, { quadrant, row, column }] of cells)
      grid[quadrant][row][column] = marked.get(word) ?? word;
    grids[`${n}x${n}`] = /** @type {Record<Quadrant, string[][]>} */ (grid);
  }
  await writeFile(join(HERE, "results/anchors-report.md"), out.join("\n"));
  if (values.freeze) {
    const round = (/** @type {number} */ x) => Math.round(x * 100) / 100;
    await writeFile(
      join(HERE, "layouts.json"),
      `${JSON.stringify(grids, null, 2)}\n`,
    );
    await writeFile(
      join(HERE, "ratings-averaged.json"),
      `${JSON.stringify(Object.fromEntries([...ratings].sort().map(([word, r]) => [word, { pleasantness: round(r.pleasantness), energy: round(r.energy), common: round(r.common), raters: r.raters }])), null, 2)}\n`,
    );
  } else {
    await writeFile(
      join(HERE, "results/anchors-layouts.json"),
      `${JSON.stringify(grids, null, 2)}\n`,
    );
  }
  console.log(out.join("\n"));
}
