// Turns a run's ratings into the 8 x 8 meter (the round-two plan's D7 and D10, as revised):
//   bun experiments/mood-check-in/word-placement/place.mjs <results file>...
// A results file is a promptfoo export, a session rater's list of
// {"word", "pleasantness", "energy"} objects, or a list of {"word", "common"} objects from the
// pass that rates how often people use each word (README, "Run it"); give as many as there are.
// It scores Opus against the printed meter, fills each quadrant's 64 cells with its 25 printed
// words and the candidates that fit best, and writes layout.json, ratings.json and report.md
// beside this file.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseRating } from "./checks.mjs";
import { plain, readWords } from "./tests/load-words.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
// Each quadrant's rows and columns: 8 x 8 (Hector, 2026-12-07; the plan first had 7 x 7).
export const SIZE = 8;
/** @type {readonly Quadrant[]} */
const QUADRANTS = ["red", "yellow", "blue", "green"];
const TOP = new Set(["red", "yellow"]);
const LEFT = new Set(["red", "blue"]);
// A word's ratings disagree when one axis spreads more than this across the runs.
export const SPREAD_LIMIT = 2;
// A placed candidate is close to a line when an axis is within this of the middle, 5.
const LINE_MARGIN = 0.5;
// Subtracted from a printed word's costs, so every assignment keeps it.
export const KEEP = 1e6;
// A candidate one point more common on the 1 to 9 scale outweighs fitting half a squared cell
// worse, so a common word wins a close call (Hector, 2026-12-07).
export const COMMON_WEIGHT = 0.5;

/** @typedef {import("./tests/load-words.mjs").Quadrant} Quadrant */
/** @typedef {import("./checks.mjs").Rating} Rating */
/** @typedef {{ pleasantness: number, energy: number, spread: number, runs: number, common?: number }} Summary */
/** @typedef {{ marked: string, printed: boolean } & Summary} Entry */

/**
 * Every word's ratings in results files, keyed by the word as the rater got it. A file is a
 * promptfoo export, or a session rater's list of {"word", "pleasantness", "energy"} objects.
 * Answers that aren't a rating are left out.
 * @param {unknown[]} files
 */
export function ratingsFrom(files) {
  /** @type {Map<string, Rating[]>} */
  const byWord = new Map();
  const add = (/** @type {unknown} */ word, /** @type {string} */ answer) => {
    const rating = parseRating(answer);
    if (typeof word === "string" && word && rating)
      byWord.set(word, [...(byWord.get(word) ?? []), rating]);
  };
  for (const file of files) {
    if (Array.isArray(file)) {
      for (const { word, pleasantness, energy } of file)
        add(word, JSON.stringify({ pleasantness, energy }));
    } else {
      /** @type {{ results?: { results?: { vars?: { word?: string }, response?: { output?: unknown } }[] } }} */
      const exported = /** @type {never} */ (file);
      for (const row of exported.results?.results ?? [])
        add(row.vars?.word, String(row.response?.output ?? ""));
    }
  }
  return byWord;
}

/**
 * Every word's mean "how common" score in results files: lists of {"word", "common"} objects,
 * each on 1 to 9. Other files and entries are left out.
 * @param {unknown[]} files
 */
export function commonFrom(files) {
  /** @type {Map<string, number[]>} */
  const byWord = new Map();
  for (const file of files) {
    if (!Array.isArray(file)) continue;
    for (const { word, common } of file) {
      if (typeof word !== "string" || typeof common !== "number") continue;
      if (common < 1 || common > 9) continue;
      byWord.set(word, [...(byWord.get(word) ?? []), common]);
    }
  }
  return new Map(
    [...byWord].map(([word, scores]) => [
      word,
      scores.reduce((sum, score) => sum + score, 0) / scores.length,
    ]),
  );
}

/**
 * The mean of a word's ratings, and how far apart they were on the axis that spread most.
 * @param {Rating[]} ratings
 * @returns {Summary}
 */
export function summarize(ratings) {
  const pleasantness = ratings.map((rating) => rating.pleasantness);
  const energy = ratings.map((rating) => rating.energy);
  const mean = (/** @type {number[]} */ xs) =>
    xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const range = (/** @type {number[]} */ xs) =>
    Math.max(...xs) - Math.min(...xs);
  return {
    pleasantness: mean(pleasantness),
    energy: mean(energy),
    spread: Math.max(range(pleasantness), range(energy)),
    runs: ratings.length,
  };
}

/**
 * The quadrant a rating falls in; exactly 5 counts as pleasant, or high energy.
 * @param {{ pleasantness: number, energy: number }} rating
 * @returns {Quadrant}
 */
export function quadrantOf({ pleasantness, energy }) {
  if (energy >= 5) return pleasantness >= 5 ? "yellow" : "red";
  return pleasantness >= 5 ? "green" : "blue";
}

/**
 * Each value's rank from 1, ties sharing the mean of their ranks.
 * @param {number[]} values
 */
export function ranks(values) {
  const order = values.map((value, index) => ({ value, index }));
  order.sort((a, b) => a.value - b.value);
  /** @type {number[]} */
  const result = new Array(values.length);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (
      end + 1 < order.length &&
      order[end + 1].value === order[start].value
    )
      end++;
    for (let k = start; k <= end; k++)
      result[order[k].index] = (start + end) / 2 + 1;
    start = end + 1;
  }
  return result;
}

/**
 * Spearman's rank correlation: Pearson's correlation of the ranks.
 * @param {number[]} xs
 * @param {number[]} ys
 */
export function spearman(xs, ys) {
  const rx = ranks(xs);
  const ry = ranks(ys);
  const mean = (rx.length + 1) / 2;
  let top = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < rx.length; i++) {
    top += (rx[i] - mean) * (ry[i] - mean);
    sx += (rx[i] - mean) ** 2;
    sy += (ry[i] - mean) ** 2;
  }
  return sx === 0 || sy === 0 ? 0 : top / Math.sqrt(sx * sy);
}

/**
 * How well the ratings keep the printed meter: the share of printed words rated into their
 * printed quadrant, and Spearman's correlation of pleasantness with the printed column and of
 * energy with the printed row (top first), across the meter and within each quadrant.
 * @param {Record<Quadrant, string[][]>} printed
 * @param {Map<string, Summary>} summaries
 */
export function scorePrinted(printed, summaries) {
  /** @type {{ word: string, quadrant: Quadrant, row: number, column: number, rating: Summary }[]} */
  const placed = [];
  for (const quadrant of QUADRANTS) {
    printed[quadrant].forEach((row, r) => {
      row.forEach((marked, c) => {
        const rating = summaries.get(plain(marked));
        if (!rating) return;
        placed.push({
          word: plain(marked),
          quadrant,
          row: TOP.has(quadrant) ? r : 5 + r,
          column: LEFT.has(quadrant) ? c : 5 + c,
          rating,
        });
      });
    });
  }
  const crossed = placed
    .filter((word) => quadrantOf(word.rating) !== word.quadrant)
    .map((word) => ({
      word: word.word,
      printed: word.quadrant,
      rated: quadrantOf(word.rating),
    }));
  const correlate = (/** @type {typeof placed} */ words) => ({
    pleasantness: spearman(
      words.map((word) => word.rating.pleasantness),
      words.map((word) => word.column),
    ),
    energy: spearman(
      words.map((word) => word.rating.energy),
      words.map((word) => -word.row),
    ),
  });
  return {
    rated: placed.length,
    sameQuadrant: (placed.length - crossed.length) / placed.length,
    crossed,
    meter: correlate(placed),
    byQuadrant: Object.fromEntries(
      QUADRANTS.map((quadrant) => [
        quadrant,
        correlate(placed.filter((word) => word.quadrant === quadrant)),
      ]),
    ),
  };
}

/**
 * The Hungarian method for a rectangular cost matrix with no more rows than columns: the column
 * for each row, each column used at most once, with the least total cost.
 * @param {number[][]} cost
 */
export function assign(cost) {
  const n = cost.length;
  const m = cost[0]?.length ?? 0;
  if (n > m) throw new Error(`${n} rows need at least ${n} columns, not ${m}`);
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0);
  const way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Number.POSITIVE_INFINITY;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const reduced = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (reduced < minv[j]) {
          minv[j] = reduced;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }
  /** @type {number[]} */
  const columnOfRow = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j] !== 0) columnOfRow[p[j] - 1] = j - 1;
  return columnOfRow;
}

/**
 * Values spread evenly over the grid's 0 to SIZE - 1 by their rank.
 * @param {number[]} values
 */
export function spreadOver(values) {
  if (values.length < 2) return values.map(() => (SIZE - 1) / 2);
  return ranks(values).map(
    (rank) => ((rank - 1) / (values.length - 1)) * (SIZE - 1),
  );
}

/**
 * One quadrant's SIZE x SIZE cells, by one assignment over its words: pleasantness runs left to right
 * and energy top to bottom, as on the whole meter, each spread by rank. Printed words always get
 * a cell; candidates compete for the rest, a more common one winning a close call, and the ones
 * left over are dropped. A candidate with no "how common" score counts as 5.
 * @param {Entry[]} pool
 */
export function placeQuadrant(pool) {
  const cells = SIZE * SIZE;
  const printed = pool.filter((entry) => entry.printed).length;
  if (pool.length < cells || printed > cells) {
    throw new Error(
      `A quadrant needs ${cells} words with at most ${cells} printed; it has ${pool.length} with ${printed} printed`,
    );
  }
  const columns = spreadOver(pool.map((entry) => entry.pleasantness));
  const rows = spreadOver(pool.map((entry) => -entry.energy));
  /** @type {number[][]} */
  const cost = [];
  for (let cell = 0; cell < cells; cell++) {
    const row = Math.floor(cell / SIZE);
    const column = cell % SIZE;
    cost.push(
      pool.map(
        (entry, w) =>
          (columns[w] - column) ** 2 +
          (rows[w] - row) ** 2 -
          (entry.printed ? KEEP : COMMON_WEIGHT * ((entry.common ?? 5) - 5)),
      ),
    );
  }
  const wordOfCell = assign(cost);
  /** @type {Entry[][]} */
  const grid = Array.from({ length: SIZE }, (_, row) =>
    wordOfCell.slice(row * SIZE, row * SIZE + SIZE).map((w) => pool[w]),
  );
  const kept = new Set(wordOfCell);
  return { grid, dropped: pool.filter((_, w) => !kept.has(w)) };
}

/**
 * The whole meter from every word's summary. A printed word stays in its printed quadrant
 * (D10); a candidate goes where its ratings put it.
 * @param {import("./tests/load-words.mjs").Words} words
 * @param {Map<string, Summary>} summaries
 */
export function layout(words, summaries) {
  /** @type {Record<Quadrant, Entry[]>} */
  const pools = { red: [], yellow: [], blue: [], green: [] };
  /** @type {string[]} */
  const unrated = [];
  for (const quadrant of QUADRANTS) {
    for (const marked of words.printed[quadrant].flat()) {
      const summary = summaries.get(plain(marked));
      if (summary) pools[quadrant].push({ marked, printed: true, ...summary });
      else unrated.push(plain(marked));
    }
  }
  for (const { word: marked } of words.candidates) {
    const summary = summaries.get(plain(marked));
    if (summary)
      pools[quadrantOf(summary)].push({ marked, printed: false, ...summary });
    else unrated.push(plain(marked));
  }
  if (unrated.length > 0)
    throw new Error(`No rating for: ${unrated.join(", ")}`);
  const placed = Object.fromEntries(
    QUADRANTS.map((quadrant) => [quadrant, placeQuadrant(pools[quadrant])]),
  );
  const chosen = QUADRANTS.flatMap((quadrant) => placed[quadrant].grid.flat());
  const nearLine = (/** @type {Entry} */ entry) =>
    Math.abs(entry.pleasantness - 5) < LINE_MARGIN ||
    Math.abs(entry.energy - 5) < LINE_MARGIN;
  return {
    grids: /** @type {Record<Quadrant, Entry[][]>} */ (
      Object.fromEntries(
        QUADRANTS.map((quadrant) => [quadrant, placed[quadrant].grid]),
      )
    ),
    dropped: QUADRANTS.flatMap((quadrant) =>
      placed[quadrant].dropped.map((entry) => ({ ...entry, quadrant })),
    ),
    spread: chosen.filter((entry) => entry.spread > SPREAD_LIMIT),
    nearLine: chosen.filter((entry) => !entry.printed && nearLine(entry)),
  };
}

const fixed = (/** @type {number} */ n) => n.toFixed(2);
const rated = (/** @type {Entry} */ entry) =>
  `${plain(entry.marked)} (${entry.pleasantness.toFixed(1)}, ${entry.energy.toFixed(1)}${entry.common === undefined ? "" : `; common ${entry.common.toFixed(1)}`})`;

/**
 * The report a person reads before the layout goes into the app.
 * @param {ReturnType<typeof scorePrinted>} score
 * @param {ReturnType<typeof layout>} result
 */
export function report(score, result) {
  const lines = [
    "# Word placement: report",
    "",
    'Ratings are (pleasantness, energy), each the mean of the runs, on 1 to 9; "common" is the mean of the pass that rates how often people use the word for their own feelings, also on 1 to 9.',
    "",
    "## Against the printed meter",
    "",
    `- Printed words rated into their printed quadrant: ${Math.round(score.sameQuadrant * 100)}% of ${score.rated}.`,
    `- Spearman's correlation across the meter: pleasantness with the column ${fixed(score.meter.pleasantness)}, energy with the row ${fixed(score.meter.energy)}.`,
    "",
    "| Quadrant | Pleasantness | Energy |",
    "| -------- | ------------ | ------ |",
    ...QUADRANTS.map(
      (quadrant) =>
        `| ${quadrant} | ${fixed(score.byQuadrant[quadrant].pleasantness)} | ${fixed(score.byQuadrant[quadrant].energy)} |`,
    ),
    "",
  ];
  if (score.crossed.length > 0) {
    lines.push(
      "Printed words rated across a line (they stay in their printed quadrant):",
      "",
      ...score.crossed.map(
        (word) =>
          `- ${word.word}: printed ${word.printed}, rated ${word.rated}`,
      ),
      "",
    );
  }
  for (const quadrant of QUADRANTS) {
    lines.push(
      `## ${quadrant[0].toUpperCase()}${quadrant.slice(1)}`,
      "",
      "New words are in bold. Top row is the most energy; left column the least pleasant.",
      "",
      "| | | | | | | |",
      "| - | - | - | - | - | - | - |",
      ...result.grids[quadrant].map(
        (row) =>
          `| ${row.map((entry) => (entry.printed ? plain(entry.marked) : `**${plain(entry.marked)}**`)).join(" | ")} |`,
      ),
      "",
    );
  }
  const list = (/** @type {Entry[]} */ entries) =>
    entries.length > 0
      ? entries.map((entry) => `- ${rated(entry)}`)
      : ["- None"];
  lines.push(
    `## For review`,
    "",
    `Words whose runs spread more than ${SPREAD_LIMIT} on an axis:`,
    "",
    ...list(result.spread),
    "",
    `New words within ${LINE_MARGIN} of a line:`,
    "",
    ...list(result.nearLine),
    "",
    "Candidates left out:",
    "",
    ...(result.dropped.length > 0
      ? result.dropped.map((entry) => `- ${rated(entry)}, ${entry.quadrant}`)
      : ["- None"]),
    "",
  );
  return lines.join("\n");
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (paths.length === 0)
    throw new Error(
      "Give the run's results: place.mjs results/<file>.json ...",
    );
  const words = await readWords();
  const files = await Promise.all(
    paths.map(async (path) => JSON.parse(await readFile(path, "utf8"))),
  );
  const common = commonFrom(files);
  const summaries = new Map(
    [...ratingsFrom(files)].map(([word, list]) => {
      const summary = summarize(list);
      const score = common.get(word);
      return [
        word,
        score === undefined ? summary : { ...summary, common: score },
      ];
    }),
  );
  const score = scorePrinted(words.printed, summaries);
  const result = layout(words, summaries);
  const grids = Object.fromEntries(
    QUADRANTS.map((quadrant) => [
      quadrant,
      result.grids[quadrant].map((row) => row.map((entry) => entry.marked)),
    ]),
  );
  await writeFile(
    join(HERE, "layout.json"),
    `${JSON.stringify(grids, null, 2)}\n`,
  );
  await writeFile(
    join(HERE, "ratings.json"),
    `${JSON.stringify(Object.fromEntries([...summaries].sort()), null, 2)}\n`,
  );
  await writeFile(join(HERE, "report.md"), report(score, result));
  console.log(
    `Same quadrant ${Math.round(score.sameQuadrant * 100)}%; Spearman pleasantness ${fixed(score.meter.pleasantness)}, energy ${fixed(score.meter.energy)}. Wrote layout.json, ratings.json and report.md.`,
  );
}
