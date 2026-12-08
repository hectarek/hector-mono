// The experiment's test cases: every word in words.json, the printed meter's 100 and the
// candidates, one case each. The prompt gets the word without its syllable marks ("·"), which
// only tell the app's tiles where a long word may break.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** @typedef {"red" | "yellow" | "blue" | "green"} Quadrant */
/** @typedef {{ printed: Record<Quadrant, string[][]>, candidates: { word: string, aim: Quadrant }[] }} Words */

/** @param {string} marked */
export function plain(marked) {
  return marked.replaceAll("·", "");
}

/** @returns {Promise<Words>} */
export async function readWords() {
  return JSON.parse(await readFile(join(HERE, "words.json"), "utf8"));
}

export async function loadWords() {
  const words = await readWords();
  const printed = Object.values(words.printed).flat(2);
  const candidates = words.candidates.map((candidate) => candidate.word);
  return [...printed, ...candidates].map((marked) => ({
    description: plain(marked),
    vars: { word: plain(marked) },
  }));
}
