// Jev, OpenCode Zen's "System One" model (the feeling-words plan's D5: a cheap floor for the
// other raters). Jev doesn't write text: it answers typed questions about a state, a yes or no
// ("noul"), a choice among named options, or a score over 2 to 10 ordered levels, each with a
// probability (https://opencode.ai/docs/zen/, https://docs.typesafe.ai/). An experiment calls it
// through promptfoo's HTTP provider, with its questions in the request body and the test's word
// as the state, and this file's jevOutput as the response transform. promptfoo's JavaScript
// provider would need a default export, which the shared Biome config refuses:
//   - id: https://opencode.ai/inference/systemone/v1/systemone
//     label: G
//     config:
//       method: POST
//       headers: { Authorization: "Bearer {{ env.OPENCODE_API_KEY }}", Content-Type: application/json }
//       body: { model: jev-1.14, state: "{{ word }}", questions: { ... } }
//       transformResponse: file://../../../providers/jev.mjs:jevOutput

// Dollars per input token; output is free (Zen's price list, 2026-12-08)
const INPUT_PRICE = 0.042 / 1e6;

/**
 * @typedef {{ type: "noul", noul: number }
 *   | { type: "choice", choice: string, confidence: number, probabilities: Record<string, number> }
 *   | { type: "score", score: number, confidence: number, probabilities: Record<string, number> }} Answer
 * @typedef {{ answers?: Record<string, Answer>, usage?: { input_tokens?: number, output_tokens?: number } }} JevResponse
 */

/**
 * Each answer's value, keyed as the questions are: a yes or no's probability of yes, a choice's
 * likeliest option, or a score's probability-weighted level, plus 1. A score's levels count from
 * 0, and both experiments' scores have 9 levels that mean 1 to 9.
 * @param {Record<string, Answer>} answers
 */
export function valuesOf(answers) {
  return Object.fromEntries(
    Object.entries(answers).map(([id, answer]) => {
      if (answer.type === "noul") return [id, answer.noul];
      if (answer.type === "choice") return [id, answer.choice];
      return [id, Math.round((answer.score + 1) * 100) / 100];
    }),
  );
}

/**
 * The HTTP provider's response transform: the answers as one JSON object, which the
 * experiments' checks read as they read a chat model's, with Jev's token use and cost.
 * @param {JevResponse} json
 */
export function jevOutput(json) {
  if (!json?.answers)
    return {
      error: `Jev sent no answers: ${JSON.stringify(json).slice(0, 200)}`,
    };
  const input = json.usage?.input_tokens ?? 0;
  const output = json.usage?.output_tokens ?? 0;
  return {
    output: JSON.stringify(valuesOf(json.answers)),
    tokenUsage: { prompt: input, completion: output, total: input + output },
    cost: input * INPUT_PRICE,
  };
}
