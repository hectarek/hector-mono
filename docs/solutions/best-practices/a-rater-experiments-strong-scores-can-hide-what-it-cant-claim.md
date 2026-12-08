---
title: "A model-rater experiment's strong scores can hide what it can't claim"
date: 2026-12-08
category: best-practices
module: "evals, any experiment where models rate or classify items and a layout or a cut is built from the answers"
problem_type: best_practice
component: testing_framework
severity: medium
applies_when:
  - "Scoring model ratings against people's ratings with one correlation over all the items"
  - "Writing tests for an algorithm's output, where the algorithm itself guarantees some of them"
  - "Writing a classification prompt with definitions and example items"
  - "About to pay for a run, or to decide something from one"
related_components: [development_workflow]
tags: [evals, llm-raters, validity, spearman, bimodal, prompt-bias, independent-review, promptfoo]
---

# A model-rater experiment's strong scores can hide what it can't claim

## Context

On 2026-12-08 the mood check-in's word experiments (`evals/experiments/mood-check-in/word-placement` and `feeling-words`) rated 346 feeling words for pleasantness and energy with six raters, placed 256 of them on a meter of four quadrants, and sorted them into kinds of word. The scorecard looked strong and the plan was about to drop words and call each word's cell settled. Hector asked for an independent review. A reviewer given the files, not the authors' conclusions, and a recomputation inside quadrants, found the claims too precise. Nothing had to be rerun, but the tests, one prompt and the stated claims changed.

## Guidance

**Score agreement inside the region the decision depends on, and find people's own ceiling first.**

- The raters agreed with people's published ratings at 0.89 for pleasantness across all the words (Spearman). The words fall into a pleasant half and an unpleasant half, so nearly any rater scores high there.
- Placement happens inside a quadrant. There the same agreement was about 0.55, and the two human sets agreed with each other at about 0.6. So the raters were near the ceiling, and no source could settle an exact cell.
- People's ratings ordered the printed meter's own pairs within a quadrant the printed way 54 to 62% of the time, where chance is 50%. The "ground truth" was a design, not a measured scale.

**For each test, name the input that would make it fail.**

- Four of the placement tests held by construction: a cost that forbade moving an anchor, a pool filter that forced nesting, a throw when a grid was short. They move to unit asserts; a report that scores them reads as evidence and isn't.
- One test compared cells with points derived by the same fit and passed at 99%. Against the raw ratings, 11% of the same pairs were the wrong way round. Score against the raw inputs.
- A stability test worth having: build the result from half the raters and from the other half. Here most new words moved by a cell, which set the claim: quadrant, neighborhood and order, not a cell.

**A classification prompt's definitions and examples can decide its answers.**

- Prompt `kind-v1` defined a verdict as a judgment "without saying what the person feels", gave "so-so" as its example, and gave only unpleasant examples of one class. All five raters then called "meh" a verdict, against the one human label there was, and flagged pleasant words in the class that had only unpleasant examples.
- A published operational test with its own answer key did better: Clore, Ortony and Foss's (1987) ratings of "feeling ___" and "being ___", with no example words. It separated the paper's classes at an area under the curve of 0.94, so it was validated before it removed anything.
- Even then its natural pass line failed 22 of the printed meter's 100 words. A validated score ranks; where to cut is a separate decision.

**Repeats of one model aren't samples, and the larger models may buy nothing.**

- A rater's three repeats differed by a standard deviation of 0.05 on a 9-point scale. One answer per item is enough; a second model or a second wording says more.
- Haiku, GPT-6 Luna and the System One model Jev matched Opus and Sonnet on the ratings. Run the three-item check first and price the full run from its token counts: one model's thinking was two thirds of the first estimate.

**Have a reviewer without the session's context read the materials before paying for a run or concluding from one.** Give it the files and the questions, not the conclusions. Then write what the result can and can't claim into the experiment's README, as `evals/experiments/mood-check-in/word-placement/README.md` does under "What the placement can claim".

## Why This Matters

The first plan would have removed words on a test that steered its own answers, and presented a layout as exact where swapping raters moved most of its new words. Each number in the scorecard was computed correctly; what was wrong was what each was taken to show.

## When to Apply

- Before the first paid run of an experiment whose answers will be turned into a ranking, a layout or a cut.
- When a score against people looks strong and the items cluster into groups.
- When every test passes.

## Related

- `evals/experiments/mood-check-in/word-placement/README.md`, and `anchors.mjs`'s `scoreSizes` for the tests that can fail
- `evals/experiments/mood-check-in/feeling-words/README.md` and `feel-be.mjs`
- `apps/mood-check-in/docs/feeling-words-plan.md`, the session log's 2026-12-08 entries
