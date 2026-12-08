// Scores each rater, and the raters' average, on the feeling-words plan's tests 1 to 8
// (apps/mood-check-in/docs/feeling-words-plan.md) from a run's promptfoo exports, and a session
// rater's files under its own label (rater A, Opus, is run 2's three session passes):
//   bun experiments/mood-check-in/word-placement/raters.mjs <ratings export> [<common export>]
//     [--session-ratings <file> ...] [--session-common <file> ...] [--session-label A]
// People's ratings for test 7 come from the feeling-words experiment's .cache/human-ratings.json,
// which its build-pool.mjs writes. The scorecard goes to results/raters-report.md.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parseCommon, parseRating } from "./checks.mjs";
import { SPREAD_LIMIT, scorePrinted, spearman, summarize } from "./place.mjs";
import { plain, readWords } from "./tests/load-words.mjs";

/** @typedef {import("./tests/load-words.mjs").Quadrant} Quadrant */
/** @typedef {import("./place.mjs").Summary} Summary */
/** @typedef {{ results?: { results?: { provider?: { label?: string, id?: string }, vars?: { word?: string }, response?: { output?: unknown } }[] } }} Export */

const HERE = dirname(fileURLToPath(import.meta.url));

// The bars, set before the first run with seven raters (2026-12-08); README.md explains them.
export const BARS = {
  shape: 1,
  repeatable: 0.95,
  sameQuadrant: 0.95,
  meter: 0.8,
  withinQuadrant: 0.75,
  betweenRaters: 0.8,
  peoplePleasantness: 0.8,
  peopleEnergy: 0.6,
  common: 0.7,
};

/**
 * Each rater's answers, by its label, then by word: the parsed values and how many answers
 * there were in all.
 * @template T
 * @param {Export} exported
 * @param {(output: string) => T | null} parse
 */
export function byRater(exported, parse) {
  /** @type {Map<string, { values: Map<string, T[]>, answers: number }>} */
  const raters = new Map();
  for (const row of exported.results?.results ?? []) {
    const label = row.provider?.label ?? row.provider?.id ?? "?";
    const word = row.vars?.word;
    if (!word) continue;
    const rater = raters.get(label) ?? { values: new Map(), answers: 0 };
    rater.answers++;
    const value = parse(String(row.response?.output ?? ""));
    if (value !== null)
      rater.values.set(word, [...(rater.values.get(word) ?? []), value]);
    raters.set(label, rater);
  }
  return raters;
}

/**
 * Test 5: the share of printed pairs in one quadrant that differ in column (row) and that the
 * ratings order the same way, pleasantness rising with the column and energy falling with the
 * row. Pairs the ratings tie are left out.
 * @param {Record<Quadrant, string[][]>} printed
 * @param {Map<string, { pleasantness: number, energy: number }>} ratings
 */
export function orderWithinQuadrants(printed, ratings) {
  const tally = { pleasantness: [0, 0], energy: [0, 0] };
  for (const rows of Object.values(printed)) {
    const placed = rows.flatMap((cells, row) =>
      cells.map((marked, column) => ({
        row,
        column,
        rating: ratings.get(plain(marked)),
      })),
    );
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const [a, b] = [placed[i], placed[j]];
        if (!a.rating || !b.rating) continue;
        const dp = a.rating.pleasantness - b.rating.pleasantness;
        const de = a.rating.energy - b.rating.energy;
        if (a.column !== b.column && dp !== 0) {
          tally.pleasantness[1]++;
          if (Math.sign(a.column - b.column) === Math.sign(dp))
            tally.pleasantness[0]++;
        }
        if (a.row !== b.row && de !== 0) {
          tally.energy[1]++;
          if (Math.sign(a.row - b.row) === -Math.sign(de)) tally.energy[0]++;
        }
      }
    }
  }
  const share = (/** @type {number[]} */ [kept, all]) =>
    all ? kept / all : Number.NaN;
  return {
    pleasantness: share(tally.pleasantness),
    energy: share(tally.energy),
  };
}

/**
 * Spearman's correlation between two sets of values over the words both have.
 * @param {Map<string, number>} a
 * @param {Map<string, number>} b
 */
export function agreement(a, b) {
  const shared = [...a.keys()].filter((word) => b.has(word));
  if (shared.length < 3) return { words: shared.length, rho: Number.NaN };
  return {
    words: shared.length,
    rho: spearman(
      shared.map((word) => /** @type {number} */ (a.get(word))),
      shared.map((word) => /** @type {number} */ (b.get(word))),
    ),
  };
}

/**
 * A session rater's files as export rows under one label, so the scorecard puts them beside a
 * promptfoo run: lists of {"word", "pleasantness", "energy"} or {"word", "common"} objects, each
 * word as the rater got it.
 * @param {string} label
 * @param {{ word: unknown }[][]} files
 */
export function sessionRows(label, files) {
  return files.flatMap((file) =>
    file.map(({ word, ...answer }) => ({
      provider: { label },
      vars: { word: String(word) },
      response: { output: JSON.stringify(answer) },
    })),
  );
}

/** @param {number[]} xs */
const median = (xs) => {
  const sorted = xs.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : Number.NaN;
};
/** @param {Map<string, number[]>} values */
const means = (values) =>
  new Map(
    [...values].map(([word, list]) => [
      word,
      list.reduce((sum, x) => sum + x, 0) / list.length,
    ]),
  );

/**
 * The scorecard: tests 1 to 8 for each rater and for the average of their mean ratings.
 * @param {{ printed: Record<Quadrant, string[][]> }} words
 * @param {Export} ratingsExport
 * @param {Export | null} commonExport
 * @param {{ word: string, nrc: { pleasantness: number, energy: number } | null, warriner: { pleasantness: number, energy: number } | null }[]} people
 */
export function scorecard(words, ratingsExport, commonExport, people) {
  const ratings = byRater(ratingsExport, parseRating);
  const commons = commonExport ? byRater(commonExport, parseCommon) : new Map();
  const labels = [...ratings.keys()].sort();
  /** @type {Map<string, Map<string, Summary>>} */
  const summaries = new Map(
    labels.map((label) => [
      label,
      new Map(
        [...(ratings.get(label)?.values ?? [])].map(([word, list]) => [
          word,
          summarize(list),
        ]),
      ),
    ]),
  );
  // The average rater: each word's mean over the raters that rated it
  /** @type {Map<string, { pleasantness: number[], energy: number[] }>} */
  const pooled = new Map();
  for (const label of labels) {
    for (const [word, { pleasantness, energy }] of summaries.get(label) ?? []) {
      const entry = pooled.get(word) ?? { pleasantness: [], energy: [] };
      entry.pleasantness.push(pleasantness);
      entry.energy.push(energy);
      pooled.set(word, entry);
    }
  }
  const mean = (/** @type {number[]} */ xs) =>
    xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const average = new Map(
    [...pooled].map(([word, { pleasantness, energy }]) => [
      word,
      {
        pleasantness: mean(pleasantness),
        energy: mean(energy),
        spread: 0,
        runs: pleasantness.length,
      },
    ]),
  );
  const axis = (
    /** @type {Map<string, { pleasantness: number, energy: number }>} */ map,
    /** @type {"pleasantness" | "energy"} */ key,
  ) => new Map([...map].map(([word, rating]) => [plain(word), rating[key]]));
  const human = (
    /** @type {"nrc" | "warriner"} */ set,
    /** @type {"pleasantness" | "energy"} */ key,
  ) =>
    new Map(
      people.flatMap((entry) =>
        entry[set] ? [[entry.word, entry[set][key]]] : [],
      ),
    );

  const columns = [...labels, "average"];
  /** @type {Record<string, Record<string, string>>} */
  const rows = {};
  const put = (
    /** @type {string} */ test,
    /** @type {string} */ column,
    /** @type {string} */ value,
  ) => {
    rows[test] = { ...(rows[test] ?? {}), [column]: value };
  };
  const pct = (/** @type {number} */ share) =>
    Number.isNaN(share) ? "–" : `${Math.round(share * 100)}%`;
  const two = (/** @type {number} */ x) =>
    Number.isNaN(x) ? "–" : x.toFixed(2);

  for (const column of columns) {
    const rated =
      column === "average"
        ? average
        : /** @type {Map<string, Summary>} */ (summaries.get(column));
    if (column !== "average") {
      const rater = ratings.get(column);
      const answered = [...(rater?.values.values() ?? [])].reduce(
        (sum, list) => sum + list.length,
        0,
      );
      put("1 Shape", column, pct(answered / (rater?.answers || 1)));
      put(
        "2 Repeatable",
        column,
        pct(
          [...rated.values()].filter((s) => s.spread <= SPREAD_LIMIT).length /
            (rated.size || 1),
        ),
      );
    }
    const printed = scorePrinted(words.printed, rated);
    put("3 Same quadrant", column, pct(printed.sameQuadrant));
    put(
      "4 Whole meter",
      column,
      `${two(printed.meter.pleasantness)} / ${two(printed.meter.energy)}`,
    );
    const within = orderWithinQuadrants(words.printed, rated);
    put(
      "5 Within a quadrant",
      column,
      `${pct(within.pleasantness)} / ${pct(within.energy)}`,
    );
    const others = labels.filter((label) => label !== column);
    const withOthers = (/** @type {"pleasantness" | "energy"} */ key) =>
      median(
        others.map(
          (other) =>
            agreement(
              axis(rated, key),
              axis(
                /** @type {Map<string, Summary>} */ (summaries.get(other)),
                key,
              ),
            ).rho,
        ),
      );
    if (column !== "average")
      put(
        "6 With the other raters",
        column,
        `${two(withOthers("pleasantness"))} / ${two(withOthers("energy"))}`,
      );
    for (const set of /** @type {const} */ (["nrc", "warriner"])) {
      const p = agreement(
        axis(rated, "pleasantness"),
        human(set, "pleasantness"),
      );
      const e = agreement(axis(rated, "energy"), human(set, "energy"));
      put(
        `7 With people (${set === "nrc" ? "NRC VAD" : "Warriner"})`,
        column,
        `${two(p.rho)} / ${two(e.rho)}`,
      );
    }
    if (commons.size > 0 && column !== "average") {
      const mine = means(commons.get(column)?.values ?? new Map());
      put(
        "8 How common, with the other raters",
        column,
        two(
          median(
            others.map(
              (other) =>
                agreement(mine, means(commons.get(other)?.values ?? new Map()))
                  .rho,
            ),
          ),
        ),
      );
    }
  }
  const bars = {
    "1 Shape": pct(BARS.shape),
    "2 Repeatable": `${pct(BARS.repeatable)} of words`,
    "3 Same quadrant": pct(BARS.sameQuadrant),
    "4 Whole meter": `${BARS.meter} both`,
    "5 Within a quadrant": `${pct(BARS.withinQuadrant)} both`,
    "6 With the other raters": `median ${BARS.betweenRaters} both`,
    "7 With people (NRC VAD)": `${BARS.peoplePleasantness} / ${BARS.peopleEnergy}`,
    "7 With people (Warriner)": `${BARS.peoplePleasantness} / ${BARS.peopleEnergy}`,
    "8 How common, with the other raters": `median ${BARS.common}`,
  };
  const header = `| Test | Bar | ${columns.join(" | ")} |`;
  const rule = `| --- | --- | ${columns.map(() => "---").join(" | ")} |`;
  const body = Object.entries(rows).map(
    ([test, values]) =>
      `| ${test} | ${bars[/** @type {keyof typeof bars} */ (test)] ?? ""} | ${columns.map((column) => values[column] ?? "").join(" | ")} |`,
  );
  return [header, rule, ...body].join("\n");
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "session-ratings": { type: "string", multiple: true, default: [] },
      "session-common": { type: "string", multiple: true, default: [] },
      "session-label": { type: "string", default: "A" },
    },
  });
  const [ratingsPath, commonPath] = positionals;
  if (!ratingsPath)
    throw new Error(
      "Give a ratings export, and a common export if there is one",
    );
  const label = values["session-label"];
  const read = async (/** @type {string} */ path) =>
    JSON.parse(await readFile(path, "utf8"));
  /**
   * The export with the session rater's rows added
   * @param {Export | null} exported
   * @param {string[]} files
   * @returns {Promise<Export | null>}
   */
  const withSession = async (exported, files) => {
    if (files.length === 0) return exported;
    const rows = sessionRows(label, await Promise.all(files.map(read)));
    return {
      results: { results: [...(exported?.results?.results ?? []), ...rows] },
    };
  };
  const words = await readWords();
  const peoplePath = join(HERE, "../feeling-words/.cache/human-ratings.json");
  const people = existsSync(peoplePath) ? await read(peoplePath) : [];
  const table = scorecard(
    words,
    /** @type {Export} */ (
      await withSession(await read(ratingsPath), values["session-ratings"])
    ),
    await withSession(
      commonPath ? await read(commonPath) : null,
      values["session-common"],
    ),
    people,
  );
  const session = values["session-ratings"].length
    ? `${label} is a session rater's ${values["session-ratings"].length} passes, each over the whole list, not one word per request. `
    : "";
  const report = `# Raters' scorecard\n\nPleasantness / energy where a test has both. ${session}${people.length ? "" : "No people's ratings: run the feeling-words build-pool.mjs first. "}Each rater's key is in README.md.\n\n${table}\n`;
  await writeFile(join(HERE, "results/raters-report.md"), report);
  console.log(report);
}
