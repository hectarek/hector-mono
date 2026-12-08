// The experiment's test cases: every word in words.json, the printed meter's 100 and the
// candidates, one case each. The prompt gets the word without its syllable marks ("·"), which
// only tell the app's tiles where a long word may break.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** @typedef {"red" | "yellow" | "blue" | "green"} Quadrant */
/**
 * A candidate has the quadrant it was written for ("aim"), or "from": "pool" when it came from the
 * feeling-words experiment's published lists (2026-12-08).
 * @typedef {{ printed: Record<Quadrant, string[][]>, candidates: { word: string, aim?: Quadrant, from?: string }[] }} Words
 */

/** @param {string} marked */
export function plain(marked) {
  return marked.replaceAll("·", "");
}

/** @returns {Promise<Words>} */
export async function readWords() {
  return JSON.parse(await readFile(join(HERE, "words.json"), "utf8"));
}

// With WORDS=new in the environment, only the candidates added from the pool: the rest were
// rated on 2026-12-08, and a run for the new ones alone can't pay for those again.
export async function loadWords() {
  const words = await readWords();
  const onlyNew = process.env.WORDS === "new";
  const printed = onlyNew ? [] : Object.values(words.printed).flat(2);
  const candidates = words.candidates
    .filter((candidate) => !onlyNew || candidate.from === "pool")
    .map((candidate) => candidate.word);
  return [...printed, ...candidates].map((marked) => ({
    description: plain(marked),
    vars: { word: plain(marked) },
  }));
}
