// Builds the pool of feeling words from the cached copies of the published lists (README.md):
//   bun experiments/mood-check-in/feeling-words/build-pool.mjs
// It writes pool.json, committed: each of the meter's words and candidates with the lists that
// include it. And, not committed: .cache/pool-full.json, every word of every list, with Clore,
// Ortony and Foss's classes, for the review; and .cache/human-ratings.json, people's ratings of
// the meter's words from the NRC VAD Lexicon and Warriner et al., for the raters' test 7.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractText, getDocumentProxy } from "unpdf";
import { readNrcVad, readWarriner } from "./human-ratings.mjs";
import {
  readCloreClasses,
  readCloreWords,
  readCowenKeltner,
  readFeelingWheel,
  readNvc,
  readParrott,
  SOURCES,
} from "./sources.mjs";
import { findIn, normalize } from "./words.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, ".cache");

/** @param {string} file */
async function cachedText(file) {
  const path = join(CACHE, file);
  if (!file.endsWith(".pdf")) return readFile(path, "utf8");
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(path)));
  return (await extractText(pdf, { mergePages: true })).text;
}

/** @typedef {{ printed: Record<string, string[][]>, candidates: { word: string }[] }} Words */

/** The meter's 100 printed words and the candidates, from the word-placement experiment. */
async function meterWords() {
  /** @type {Words} */
  const words = JSON.parse(
    await readFile(join(HERE, "../word-placement/tests/words.json"), "utf8"),
  );
  const plain = (/** @type {string} */ word) => word.replaceAll("·", "");
  return [
    ...Object.values(words.printed)
      .flat(2)
      .map((word) => ({ word: plain(word), on: "printed" })),
    ...words.candidates.map(({ word }) => ({
      word: plain(word),
      on: "candidate",
    })),
  ];
}

/** @type {Record<string, (text: string) => string[]>} */
const READERS = {
  nvc: readNvc,
  "feeling-wheel": readFeelingWheel,
  "shaver-parrott": readParrott,
  "clore-ortony-foss": readCloreWords,
  "cowen-keltner": readCowenKeltner,
};

const texts = Object.fromEntries(
  await Promise.all(
    SOURCES.map(async (source) => [source.id, await cachedText(source.file)]),
  ),
);
/** @type {Record<string, string[]>} */
const lists = Object.fromEntries(
  SOURCES.map((source) => [
    source.id,
    [...new Set(READERS[source.id](texts[source.id]))],
  ]),
);
const cloreClasses = readCloreClasses(texts["clore-ortony-foss"]);

// The counts each source states, so a changed copy or a misread page stops the build
const cloreByClass = Object.groupBy(
  [...cloreClasses.values()],
  (classes) => classes.rational,
);
const expected = {
  "Feeling Wheel words": [lists["feeling-wheel"].length, 78],
  "Appendix A words": [readCloreWords(texts["clore-ortony-foss"]).length, 585],
  "Appendix B words": [cloreClasses.size, 564],
  "Appendix B Affective Conditions": [
    cloreByClass["Affective Conditions"]?.length,
    307,
  ],
  "Appendix B Cognitive Conditions": [
    cloreByClass["Cognitive Conditions"]?.length,
    134,
  ],
  "Appendix B Physical and Bodily States": [
    cloreByClass["Physical and Bodily States"]?.length,
    37,
  ],
  "Appendix B External Conditions": [
    cloreByClass["External Conditions"]?.length,
    86,
  ],
  "Cowen and Keltner's categories": [lists["cowen-keltner"].length, 34],
};
for (const [what, [got, want]] of Object.entries(expected)) {
  if (got !== want)
    throw new Error(`${what}: read ${got}, the source has ${want}`);
}
const meter = await meterWords();

// A word's entry: the meter's word, where it is, and for each list that has it, the list's own
// spelling, prefixed "~" when the list has another form of it ("~amusement" for Amused).
const words = meter.map(({ word, on }) => {
  /** @type {Record<string, string>} */
  const found = {};
  for (const [id, list] of Object.entries(lists)) {
    const match = findIn(word, list);
    if (match) found[id] = match.same ? match.form : `~${match.form}`;
  }
  return { word, on, lists: found };
});

const pool = {
  note: "Each of the meter's words and candidates, with the published lists that include it: the list's own spelling, or '~' and the form it has. README.md names the lists.",
  sources: SOURCES.map(({ id, name, cite, url }) => ({
    id,
    name,
    cite,
    url,
    words: lists[id].length,
  })),
  words,
};
await writeFile(join(HERE, "pool.json"), `${JSON.stringify(pool, null, 2)}\n`);

// Every word of every list, for the review: which lists have it, and Clore, Ortony and Foss's
// classes where they rated it.
/** @type {Map<string, { word: string, lists: string[], meter?: string, clore?: { sense: string, rational: string, empirical: string }[] }>} */
const full = new Map();
for (const [id, list] of Object.entries(lists)) {
  for (const word of list) {
    const key = normalize(word);
    const entry = full.get(key) ?? { word: key, lists: [] };
    if (!entry.lists.includes(id)) entry.lists.push(id);
    full.set(key, entry);
  }
}
for (const { word, on } of meter) {
  const key = normalize(word);
  full.set(key, { ...(full.get(key) ?? { word: key, lists: [] }), meter: on });
}
for (const [word, classes] of cloreClasses) {
  const entry = full.get(normalize(word));
  // A word they rated in two senses ("relaxed (physically)", "relaxed (psychologically)") keeps both
  if (entry)
    entry.clore = [...(entry.clore ?? []), { sense: word, ...classes }];
}
await writeFile(
  join(CACHE, "pool-full.json"),
  `${JSON.stringify(
    [...full.values()].sort((a, b) => a.word.localeCompare(b.word)),
    null,
    2,
  )}\n`,
);

const inNone = words.filter((entry) => Object.keys(entry.lists).length === 0);
console.log(
  "Lists:",
  SOURCES.map(({ id }) => `${id} ${lists[id].length}`).join(", "),
);
for (const on of ["printed", "candidate"]) {
  const group = words.filter((entry) => entry.on === on);
  const counts = SOURCES.map(
    ({ id }) => `${id} ${group.filter((entry) => entry.lists[id]).length}`,
  ).join(", ");
  const none = group.filter(
    (entry) => Object.keys(entry.lists).length === 0,
  ).length;
  console.log(`${on} (${group.length}): ${counts}; in no list ${none}`);
}
console.log(
  `In no list (${inNone.length}):`,
  inNone.map((entry) => entry.word).join(", "),
);
console.log("Every word of every list:", full.size, "in .cache/pool-full.json");

// People's ratings of the meter's words, where the two sets have them
const nrc = readNrcVad(
  await cachedText("nrc-vad/NRC-VAD-Lexicon-v2.1/NRC-VAD-Lexicon-v2.1.txt"),
);
const warriner = readWarriner(await cachedText("warriner/BRM-emot-submit.csv"));
const human = meter.map(({ word, on }) => ({
  word,
  on,
  nrc: nrc.get(normalize(word)) ?? null,
  warriner: warriner.get(normalize(word)) ?? null,
}));
await writeFile(
  join(CACHE, "human-ratings.json"),
  `${JSON.stringify(human, null, 2)}\n`,
);
for (const on of ["printed", "candidate"]) {
  const group = human.filter((entry) => entry.on === on);
  const count = (/** @type {"nrc" | "warriner"} */ set) =>
    group.filter((entry) => entry[set]).length;
  const neither = group.filter((entry) => !entry.nrc && !entry.warriner);
  console.log(
    `People's ratings, ${on} (${group.length}): NRC VAD ${count("nrc")}, Warriner ${count("warriner")}; neither ${neither.length}: ${neither.map((entry) => entry.word).join(", ")}`,
  );
}
