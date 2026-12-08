// People's ratings of how pleasant a word is and how much energy it carries, from two published
// sets, put on the meter's 1-to-9 scale. They check the models' ratings (the feeling-words
// plan's test 7) and never leave .cache/: the NRC lexicon's terms forbid redistributing it.
import { normalize } from "./words.mjs";

/** @typedef {{ pleasantness: number, energy: number }} Rating */

/**
 * The NRC VAD Lexicon v2.1 (Mohammad, 2025): a tab-separated file of term, valence, arousal
 * and dominance, each from -1 to 1, put on 1 to 9.
 * @param {string} text
 * @returns {Map<string, Rating>}
 */
export function readNrcVad(text) {
  /** @type {Map<string, Rating>} */
  const ratings = new Map();
  for (const line of text.split("\n").slice(1)) {
    const [term, valence, arousal] = line.split("\t");
    if (!term || valence === undefined || arousal === undefined) continue;
    ratings.set(normalize(term), {
      pleasantness: 5 + 4 * Number(valence),
      energy: 5 + 4 * Number(arousal),
    });
  }
  return ratings;
}

/**
 * Warriner, Kuperman and Brysbaert (2013): a CSV whose Word, V.Mean.Sum and A.Mean.Sum columns
 * hold each lemma's mean valence and arousal, already on 1 to 9.
 * @param {string} csv
 * @returns {Map<string, Rating>}
 */
export function readWarriner(csv) {
  const [header = "", ...rows] = csv.split("\n");
  const columns = header.split(",");
  const word = columns.indexOf("Word");
  const valence = columns.indexOf("V.Mean.Sum");
  const arousal = columns.indexOf("A.Mean.Sum");
  /** @type {Map<string, Rating>} */
  const ratings = new Map();
  for (const row of rows) {
    const cells = row.split(",");
    if (!cells[word]) continue;
    ratings.set(normalize(cells[word]), {
      pleasantness: Number(cells[valence]),
      energy: Number(cells[arousal]),
    });
  }
  return ratings;
}
