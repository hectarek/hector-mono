// Puts the feeling-words plan's three signals side by side for each of the meter's words
// (apps/mood-check-in/docs/feeling-words-plan.md): F1, how many published lists include it
// (pool.json); F2, the kind the raters sort it into (a promptfoo export of promptfooconfig.yaml);
// F3, how far its averaged ratings sit from the meter's center. It applies D2 at a margin, lists
// the words for the counselor (the answer key, F4), and scores each rater against the key once
// answer-key.json exists:
//   bun experiments/mood-check-in/feeling-words/score.mjs <kind export> [--margin 1] [--ratings <word-placement export>]
// Without --ratings, F3 uses the word-placement experiment's ratings.json. The report goes to
// results/feelings-report.md, which git ignores: it shows Clore, Ortony and Foss's classes from
// .cache/.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parseRating } from "../word-placement/checks.mjs";
import { summarize } from "../word-placement/place.mjs";
import { byRater } from "../word-placement/raters.mjs";
import { parseKind, STATES } from "./checks.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * F3: how far a rating sits from the center, 5, on the axis where it sits farthest.
 * @param {{ pleasantness: number, energy: number }} rating
 */
export function centerMargin({ pleasantness, energy }) {
  return Math.max(Math.abs(pleasantness - 5), Math.abs(energy - 5));
}

/**
 * The kind a rater gave a word most often, or null on a tie.
 * @param {string[]} kinds
 */
export function settled(kinds) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  if (
    ranked.length === 0 ||
    (ranked.length > 1 && ranked[0][1] === ranked[1][1])
  )
    return null;
  return ranked[0][0];
}

/**
 * D2 for one word: the raters' kind (each rater's settled kind, then the one most raters give),
 * how many of them give it, and whether the word passes each part at the margin.
 * @param {(string | null)[]} raterKinds each rater's settled kind
 * @param {number | null} margin the word's F3, or null when it has no ratings
 * @param {number} bar D2's margin
 */
export function judge(raterKinds, margin, bar) {
  const kinds = raterKinds.filter((kind) => kind !== null);
  const kind = settled(kinds);
  const votes = kinds.filter((k) => k === kind).length;
  return {
    kind,
    votes,
    raters: kinds.length,
    namesAState: kind !== null && STATES.has(kind),
    awayFromCenter: margin !== null && margin >= bar,
  };
}

/**
 * Why a word goes to the counselor, or an empty list: the raters split (the kind most give has
 * under two thirds of them), they call it something other than a state though a published list
 * has it, or a state though no list has it, or they call it a body state, which D2 leaves to the
 * counselor.
 * @param {ReturnType<typeof judge>} judged
 * @param {number} lists how many published lists include the word, the printed meter included
 */
export function disputes(judged, lists) {
  const reasons = [];
  if (judged.kind === null || judged.votes < (2 / 3) * judged.raters)
    reasons.push("the raters split");
  else if (!judged.namesAState && judged.kind !== "body-state" && lists > 0)
    reasons.push(
      `the raters say ${judged.kind}, but ${lists} published list(s) have it`,
    );
  else if (judged.namesAState && lists === 0)
    reasons.push(
      "the raters say it names a state, but no published list has it",
    );
  if (judged.kind === "body-state") reasons.push("a body state");
  return reasons;
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      margin: { type: "string", default: "1" },
      ratings: { type: "string" },
    },
  });
  const [kindPath] = positionals;
  if (!kindPath) throw new Error("Give a promptfoo export of the kind test");
  const bar = Number(values.margin);
  /** @type {{ words: { word: string, on: string, lists: Record<string, string> }[] }} */
  const pool = JSON.parse(await readFile(join(HERE, "pool.json"), "utf8"));
  const raters = byRater(
    JSON.parse(await readFile(kindPath, "utf8")),
    parseKind,
  );
  const labels = [...raters.keys()].sort();

  // F3 from the averaged ratings: a seven-rater export's mean over every answer, or ratings.json
  /** @type {Map<string, { pleasantness: number, energy: number }>} */
  let ratings;
  if (values.ratings) {
    const all = byRater(
      JSON.parse(await readFile(values.ratings, "utf8")),
      parseRating,
    );
    /** @type {Map<string, { pleasantness: number, energy: number }[]>} */
    const merged = new Map();
    for (const { values: byWord } of all.values()) {
      for (const [word, list] of byWord)
        merged.set(word, [...(merged.get(word) ?? []), ...list]);
    }
    ratings = new Map(
      [...merged].map(([word, list]) => [word, summarize(list)]),
    );
  } else {
    /** @type {Record<string, { pleasantness: number, energy: number }>} */
    const averaged = JSON.parse(
      await readFile(join(HERE, "../word-placement/ratings.json"), "utf8"),
    );
    ratings = new Map(Object.entries(averaged));
  }
  const keyPath = join(HERE, "answer-key.json");
  /** @type {Record<string, string>} */
  const key = existsSync(keyPath)
    ? JSON.parse(await readFile(keyPath, "utf8"))
    : {};
  const fullPath = join(HERE, ".cache/pool-full.json");
  /** @type {Map<string, { clore?: { sense: string, rational: string, empirical: string }[] }>} */
  const full = existsSync(fullPath)
    ? new Map(
        JSON.parse(await readFile(fullPath, "utf8")).map(
          (/** @type {{ word: string }} */ entry) => [entry.word, entry],
        ),
      )
    : new Map();

  const rows = pool.words.map(({ word, on, lists }) => {
    const raterKinds = labels.map((label) =>
      settled(raters.get(label)?.values.get(word) ?? []),
    );
    const rating = ratings.get(word);
    const margin = rating ? centerMargin(rating) : null;
    const listCount = Object.keys(lists).length + (on === "printed" ? 1 : 0);
    const judged = judge(raterKinds, margin, bar);
    return {
      word,
      on,
      listCount,
      raterKinds,
      margin,
      judged,
      reasons: disputes(judged, listCount),
    };
  });

  const out = [`# The kind test (F1 to F3), D2 at a margin of ${bar}`, ""];
  out.push(
    "## The raters",
    "",
    `| Rater | Settled answers | With the others' kind | With the answer key (${Object.keys(key).length} words) |`,
    "| --- | --- | --- | --- |",
  );
  labels.forEach((label, i) => {
    const mine = rows.map((row) => row.raterKinds[i]);
    const answered = mine.filter((kind) => kind !== null).length;
    // Over the words this rater settled and the others settled too
    const compared = rows
      .map((row) => ({
        mine: row.raterKinds[i],
        others: settled(
          row.raterKinds
            .filter((_, j) => j !== i)
            .filter((kind) => kind !== null),
        ),
      }))
      .filter(({ mine, others }) => mine !== null && others !== null);
    const withOthers = compared.filter(
      ({ mine, others }) => mine === others,
    ).length;
    const keyed = rows.filter((row) => key[row.word]);
    const right = keyed.filter(
      (row) => row.raterKinds[i] === key[row.word],
    ).length;
    out.push(
      `| ${label} | ${answered}/${rows.length} | ${compared.length ? `${Math.round((withOthers / compared.length) * 100)}%` : "–"} | ${keyed.length ? `${Math.round((right / keyed.length) * 100)}%` : "–"} |`,
    );
  });
  const fails = (/** @type {(row: (typeof rows)[number]) => boolean} */ test) =>
    rows.filter(test).map((row) => row.word);
  out.push(
    "",
    "## D2",
    "",
    `- Not a state by the raters' kind (part 1): ${fails((row) => !row.judged.namesAState).join(", ")}`,
    `- Within ${bar} of the center on both axes (part 2): ${fails((row) => row.margin !== null && !row.judged.awayFromCenter).join(", ")}`,
    `- Pass both: ${rows.filter((row) => row.judged.namesAState && row.judged.awayFromCenter).length} of ${rows.length}`,
    "",
    "## For the counselor",
    "",
    "| Word | On the meter | Lists | Raters' kinds | From center | Clore, Ortony and Foss | Why |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const row of rows.filter((r) => r.reasons.length > 0)) {
    const clore =
      full
        .get(row.word.toLowerCase())
        ?.clore?.map((c) => `${c.sense}: ${c.empirical}`)
        .join("; ") ?? "";
    out.push(
      `| ${row.word} | ${row.on} | ${row.listCount} | ${row.raterKinds.map((kind) => kind ?? "?").join(", ")} | ${row.margin?.toFixed(1) ?? "–"} | ${clore} | ${row.reasons.join("; ")} |`,
    );
  }
  await mkdir(join(HERE, "results"), { recursive: true });
  await writeFile(
    join(HERE, "results/feelings-report.md"),
    `${out.join("\n")}\n`,
  );
  console.log(out.slice(0, 20).join("\n"));
  console.log(
    `… the full report is results/feelings-report.md (${rows.filter((r) => r.reasons.length > 0).length} words for the counselor)`,
  );
}
