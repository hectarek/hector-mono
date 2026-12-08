// The rating's automatic check, one promptfoo assertion (promptfooconfig.yaml names it): the
// answer is the JSON object the prompt asks for, with both numbers on the 1 to 9 scale.
// place.mjs reads the same answers with parseRating.

/** @typedef {{ pass: boolean, score: number, reason: string }} GradingResult */
/** @typedef {{ pleasantness: number, energy: number }} Rating */

/**
 * The rating in a model's answer, or null when it isn't one. A code fence around the JSON is
 * allowed; anything else around it isn't.
 * @param {string} output
 * @returns {Rating | null}
 */
export function parseRating(output) {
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
  const { pleasantness, energy } = value ?? {};
  const onScale = (/** @type {unknown} */ n) =>
    typeof n === "number" && n >= 1 && n <= 9;
  return onScale(pleasantness) && onScale(energy)
    ? { pleasantness, energy }
    : null;
}

/**
 * @param {string} output
 * @returns {GradingResult}
 */
export function ratingShape(output) {
  const rating = parseRating(output);
  return rating
    ? { pass: true, score: 1, reason: "A rating on the 1 to 9 scale" }
    : {
        pass: false,
        score: 0,
        reason: `Not a {"pleasantness", "energy"} object on 1 to 9: ${output.slice(0, 80)}`,
      };
}

/**
 * The "how common" score in a model's answer to prompt common-v1, or null when it isn't one.
 * @param {string} output
 * @returns {number | null}
 */
export function parseCommon(output) {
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
  const common = value?.common;
  return typeof common === "number" && common >= 1 && common <= 9
    ? common
    : null;
}

/**
 * @param {string} output
 * @returns {GradingResult}
 */
export function commonShape(output) {
  return parseCommon(output) === null
    ? {
        pass: false,
        score: 0,
        reason: `Not a {"common"} object on 1 to 9: ${output.slice(0, 80)}`,
      }
    : { pass: true, score: 1, reason: "A score on the 1 to 9 scale" };
}
