// The kind test's automatic check, one promptfoo assertion (promptfooconfig.yaml names it): the
// answer is the JSON object prompt kind-v1 asks for, with one of its seven kinds. score.mjs reads
// the same answers with parseKind.

/** @typedef {{ pass: boolean, score: number, reason: string }} GradingResult */

// The feeling-words plan's F2, with energy and body states apart so the counselor's call on
// body symptoms (the plan's H4) can be applied. The first three name the person's own state
// (the plan's D2, first part).
export const KINDS = [
  "feeling",
  "mood",
  "energy",
  "body-state",
  "verdict",
  "claim-about-others",
  "trait-or-behavior",
];
export const STATES = new Set(["feeling", "mood", "energy"]);

/**
 * The kind in a model's answer, or null when it isn't one. A code fence around the JSON is
 * allowed; anything else around it isn't.
 * @param {string} output
 * @returns {string | null}
 */
export function parseKind(output) {
  const json = output
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let value;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  const kind = value?.kind;
  return typeof kind === "string" && KINDS.includes(kind) ? kind : null;
}

/**
 * @param {string} output
 * @returns {GradingResult}
 */
export function kindShape(output) {
  return parseKind(output) === null
    ? {
        pass: false,
        score: 0,
        reason: `Not a {"kind"} object with one of the seven kinds: ${output.slice(0, 80)}`,
      }
    : { pass: true, score: 1, reason: "One of the seven kinds" };
}
