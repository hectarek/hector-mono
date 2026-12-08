// Scores the feel/be test (promptfooconfig.yaml, prompt feel-be-v1) from its promptfoo exports:
//   bun experiments/mood-check-in/feeling-words/feel-be.mjs <export> [<export> ...]
// For each word, the raters' mean confidence that "feeling ___" and "being ___" refer to an
// emotion or mood, and the class that gives it. It checks the test against Clore, Ortony and
// Foss's own classes for the words they studied (.cache/pool-full.json), and lists the words that
// aren't states for the counselor. The report goes to results/feel-be-report.md, which git
// ignores: it shows the paper's classes word by word.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { byRater } from "../word-placement/raters.mjs";
import { parseFeelBe } from "./checks.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
// A phrase refers to an emotion or mood when the mean confidence is past the scale's middle
export const MIDDLE = 2.5;

/**
 * The two confidences in an answer, for scoring: the answer as the prompt asks for it, or the
 * JSON object an answer ends with when a rater reasons aloud first (Sonnet did on 242 of 391
 * words on 2026-12-08). The run's shape check still counts those as not in the asked-for shape.
 * @param {string} output
 */
export function readFeelBe(output) {
  const strict = parseFeelBe(output);
  if (strict) return strict;
  const last = /\{[^{}]*\}\s*(?:```)?\s*$/.exec(output);
  return last ? parseFeelBe(last[0].replace(/```/g, "")) : null;
}

/**
 * The class two confidences give a word, after Clore, Ortony and Foss's predictions: a state when
 * both phrases refer to an emotion or mood; "feeling only" when "feeling ___" does and "being ___"
 * doesn't (their external conditions: feeling ignored, being ignored); otherwise neither.
 * @param {{ feeling: number, being: number }} confidence
 * @returns {"state" | "feeling-only" | "neither"}
 */
export function classOf({ feeling, being }) {
  if (being >= MIDDLE && feeling >= MIDDLE) return "state";
  return feeling >= MIDDLE ? "feeling-only" : "neither";
}

/**
 * The chance that a value drawn from `high` is above one drawn from `low` (the area under the ROC
 * curve), ties counting half: 1 when the score separates the groups, 0.5 when it tells nothing.
 * @param {number[]} high
 * @param {number[]} low
 */
export function separation(high, low) {
  if (high.length === 0 || low.length === 0) return Number.NaN;
  let wins = 0;
  for (const h of high)
    for (const l of low) wins += h > l ? 1 : h === l ? 0.5 : 0;
  return wins / (high.length * low.length);
}

/**
 * Each word's mean confidences: per rater over its answers, then over the raters given.
 * @param {ReturnType<typeof byRater<{ feeling: number, being: number }>>} raters
 * @param {string[]} labels
 * @returns {Map<string, { feeling: number, being: number, raters: number }>}
 */
export function confidences(raters, labels) {
  const mean = (/** @type {number[]} */ xs) =>
    xs.reduce((sum, x) => sum + x, 0) / xs.length;
  /** @type {Map<string, { feeling: number[], being: number[] }>} */
  const byWord = new Map();
  for (const label of labels) {
    for (const [word, answers] of raters.get(label)?.values ?? []) {
      const entry = byWord.get(word) ?? { feeling: [], being: [] };
      entry.feeling.push(mean(answers.map((answer) => answer.feeling)));
      entry.being.push(mean(answers.map((answer) => answer.being)));
      byWord.set(word, entry);
    }
  }
  return new Map(
    [...byWord].map(([word, { feeling, being }]) => [
      word,
      { feeling: mean(feeling), being: mean(being), raters: feeling.length },
    ]),
  );
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (paths.length === 0)
    throw new Error("Give the feel/be test's promptfoo export(s)");
  const exports = await Promise.all(
    paths.map(async (path) => JSON.parse(await readFile(path, "utf8"))),
  );
  const raters = byRater(
    {
      results: {
        results: exports.flatMap((exported) => exported.results?.results ?? []),
      },
    },
    readFeelBe,
  );
  const labels = [...raters.keys()].sort();
  const all = confidences(raters, labels);

  // Clore, Ortony and Foss's class before their study, for words they gave one sense
  const fullPath = join(HERE, ".cache/pool-full.json");
  /** @type {{ word: string, clore?: { rational: string }[] }[]} */
  const full = existsSync(fullPath)
    ? JSON.parse(await readFile(fullPath, "utf8"))
    : [];
  const paper = new Map(
    full.flatMap((entry) =>
      entry.clore?.length === 1
        ? [[entry.word, entry.clore[0].rational.split(" ")[0]]]
        : [],
    ),
  );
  const keyed = [...all].flatMap(([word, confidence]) => {
    const group = paper.get(word.toLowerCase());
    return group ? [{ word, group, ...confidence }] : [];
  });
  const of = (
    /** @type {string} */ group,
    /** @type {Map<string, { being: number }>} */ from = all,
  ) =>
    keyed
      .filter((entry) => entry.group === group)
      .map((entry) => from.get(entry.word)?.being ?? Number.NaN);
  const two = (/** @type {number} */ x) =>
    Number.isNaN(x) ? "–" : x.toFixed(2);
  const pct = (/** @type {number} */ n, /** @type {number} */ d) =>
    d ? `${Math.round((n / d) * 100)}%` : "–";

  const out = [
    "# The feel/be test",
    "",
    `${all.size} words, raters ${labels.join(" ")}.`,
    "",
  ];
  out.push(
    `## Against Clore, Ortony and Foss's classes (${keyed.length} words they studied)`,
    "",
    '"Being ___" confidence separating their affective words from the rest (1 separates fully, 0.5 not at all; the bar is 0.8 against external and bodily words together):',
    "",
    "| Raters | From external | From bodily | From external and bodily | From cognitive |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const [name, set] of /** @type {[string, string[]][]} */ ([
    ["all", labels],
    ...labels.map((label) => [label, [label]]),
  ])) {
    const from = confidences(raters, set);
    const affective = of("Affective", from);
    out.push(
      `| ${name} | ${two(separation(affective, of("External", from)))} | ${two(separation(affective, of("Physical", from)))} | ${two(separation(affective, [...of("External", from), ...of("Physical", from)]))} | ${two(separation(affective, of("Cognitive", from)))} |`,
    );
  }
  out.push(
    "",
    "| Their class | Words | State | Feeling only | Neither |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const group of ["Affective", "Cognitive", "External", "Physical"]) {
    const entries = keyed.filter((entry) => entry.group === group);
    const count = (/** @type {string} */ c) =>
      entries.filter((entry) => classOf(entry) === c).length;
    out.push(
      `| ${group} | ${entries.length} | ${pct(count("state"), entries.length)} | ${pct(count("feeling-only"), entries.length)} | ${pct(count("neither"), entries.length)} |`,
    );
  }

  const listed = [...all].map(([word, confidence]) => ({
    word,
    ...confidence,
    class: classOf(confidence),
  }));
  const tally = (/** @type {string} */ c) =>
    listed.filter((entry) => entry.class === c).length;
  out.push(
    "",
    "## The meter's words",
    "",
    `State ${tally("state")}, feeling only ${tally("feeling-only")}, neither ${tally("neither")}.`,
    "",
    "| Word | Feeling ___ | Being ___ | Class | Their class |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const entry of listed
    .filter((e) => e.class !== "state")
    .sort((a, b) => a.being - b.being)) {
    out.push(
      `| ${entry.word} | ${two(entry.feeling)} | ${two(entry.being)} | ${entry.class} | ${paper.get(entry.word.toLowerCase()) ?? ""} |`,
    );
  }
  // The words nearest the line, either side, are the counselor's to call
  const near = listed
    .filter((e) => e.class === "state" && e.being < MIDDLE + 0.5)
    .sort((a, b) => a.being - b.being);
  out.push(
    "",
    `States within half a point of the line (${near.length}): ${near.map((e) => `${e.word} ${two(e.being)}`).join(", ")}`,
  );
  await mkdir(join(HERE, "results"), { recursive: true });
  await writeFile(
    join(HERE, "results/feel-be-report.md"),
    `${out.join("\n")}\n`,
  );
  await writeFile(
    join(HERE, "results/feel-be.json"),
    `${JSON.stringify(Object.fromEntries(listed.map(({ word, ...rest }) => [word, rest])), null, 1)}\n`,
  );
  console.log(out.slice(0, 24).join("\n"));
  console.log("… the full report is results/feel-be-report.md");
}
