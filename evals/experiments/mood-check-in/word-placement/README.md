# Word placement: where each feeling goes on the 8 × 8 meter

**Question.** Where on the mood meter does each feeling word belong, by how pleasant it is and how much energy it carries? The answer fills the mood check-in's "Need more feelings?" view: each quadrant grows from the printed meter's 5 × 5 to 8 × 8, so 256 words where the printed meter has 100. (The plan first had 7 × 7, 196 words; Hector asked for 8 × 8 after seeing it, so words near a line could get in.) The method is the round-two plan's D10 as revised on 2026-12-07 (`apps/mood-check-in/docs/round-two-plan.md`): one model, Claude Opus 5.5, rates every word; no human ratings and no embeddings.

**Words.** `tests/words.json` holds 346, and since 2026-12-08 45 more candidates from the feeling-words experiment's published lists (`"from": "pool"`): the adjectives two or more lists have that the meter had in no form. `WORDS=new` in the environment runs a config for those alone. The 346:

- The printed meter's 100, with their rows and columns, copied from `apps/mood-check-in/src/model/feelings.ts`. Opus rates them too: they're how its ratings are checked, and the fuller view places every word by rating (Hector, 2026-12-07).
- 246 candidates for 156 places: 168 written first, for the 7 × 7, and 78 added for the 8 × 8, weighted to green, which had too few, and to the everyday words people say (great, better, upset, mad, confused). They're chosen for accuracy, not to sound current (D8). They fill what the printed meter leaves out: fear (scared, terrified), shame and guilt, hurt and grief, belonging (left out, appreciated, supported), body states (hangry, achy, sick), rest and relief (rested, relieved, settled), and the everyday answers people give (fine, okay, meh). Each one's `aim` is the quadrant it was written for; where it lands comes from its ratings.

A word longer than about eight letters carries the app's syllable marks ("Over·whelmed"); the prompt gets it without them.

**What counts as good**, set before the first run:

- Every answer is a `{"pleasantness", "energy"}` object on 1 to 9 (`checks.mjs`).
- Against the printed meter, which was laid out by people:
  - at least 95 of the 100 printed words rated into their printed quadrant;
  - Spearman's rank correlation of at least 0.8 across the meter, between pleasantness and the printed column and between energy and the printed row;
  - a positive correlation on both axes within every quadrant.

  The printed columns and rows are coarse, five steps with many ties, so a perfect score isn't expected. If Opus falls short, the next prompt is a new file (`prompts/v2.json`); the bar doesn't move.
- The layout keeps every printed word and fills each quadrant's cells, and Hector reviews the layout and the flagged words.

**Model.** Claude Opus 5.5 (label A), Hector's choice. Each word three times; `place.mjs` averages the three and flags a word whose runs spread more than 2 on an axis.

**Six raters, since 2026-12-08.** The feeling-words plan (`apps/mood-check-in/docs/feeling-words-plan.md`, D5) adds four of Hector's picks and Jev 1.14 as a cheap floor beside Opus, each by a letter so the viewer doesn't name it. Opus (A) isn't in the paid runs: its ratings and how-common scores are run 2's three session passes, which `raters.mjs` reads as A, so only the other five go through Zen (Hector, 2026-12-08, to save about $8). The session passes each rated the whole list in one go, where the runs ask one word per request. `promptfooconfig.yaml` asks for pleasantness and energy with prompt v1, `promptfooconfig-common.yaml` for how common with prompt common-v1, each word three times. Jev doesn't take a prompt: it answers typed questions, so its scores restate each prompt's scale in nine levels, and `../../../providers/jev.mjs` turns its answers into the same JSON. The chat models get 4,096 tokens, room for a model's thinking as well as the short answer. Gemini 4 Neon (D) was a fifth pick, dropped before the full run for its cost (Hector, 2026-12-08): in the three-word checks it thought for about 430 tokens an answer, which would have made it about $23 of the three runs' $37. The other letters stay as they were. GPT-6.1 Sol keeps its default reasoning effort: Zen's docs don't say it passes a lower setting on.

<details>
<summary>Which rater is which</summary>

| Label | Rater                                   | Zen id                                        |
| ----- | --------------------------------------- | --------------------------------------------- |
| A     | Claude Opus 5.5, run 2's session passes | `claude-opus-5-5`, not in the paid runs       |
| B     | Claude Haiku 5.5                        | `claude-haiku-5-5`                            |
| C     | GPT-6 Luna                              | `gpt-6-luna`                                  |
| D     | Gemini 4 Neon, dropped for its cost     | `gemini-4-neon`                               |
| E     | Claude Sonnet 5.5                       | `claude-sonnet-5-5`                           |
| F     | GPT-6.1 Sol                             | `gpt-6.1-sol`                                 |
| G     | Jev 1.14                                | `jev-1.14`, through Zen's System One endpoint |

</details>

**What counts as good for each rater**, set on 2026-12-08 before the run with several raters (the plan's tests 1 to 8; `raters.mjs` scores them):

1. Every answer is a rating on the scale.
2. At least 95% of words have their three ratings within 2 points.
3. At least 95 of the 100 printed words rated into their printed quadrant, as above.
4. Spearman's 0.8 or more across the meter, both axes, as above.
5. At least 75% of the printed pairs within a quadrant in the printed order, both axes. Opus scored 81% and 75%.
6. A median Spearman's of 0.8 or more with the other raters, both axes.
7. Spearman's 0.8 or more with people's ratings for pleasantness and 0.6 for energy, with each set (the feeling-words experiment's NRC VAD Lexicon and Warriner et al.). People agree less on energy than on pleasantness, which is why its bar is lower. Opus's run 2 scores 0.87 to 0.89 and 0.76.
8. A median Spearman's of 0.7 or more with the other raters on how common a word is.

Hector asked for the ratings to come from Opus in the Claude Code session rather than through Zen (2026-12-07), so run 1 was made there: three Opus 5.5 subagents, each starting fresh, rated all 268 words with prompt v1's rules. Each saw only those rules and the words, without syllable marks and in its own shuffled order. None saw which words are printed, where they sit, or which quadrant a candidate was written for, so the check against the printed meter stays blind. Their three passes stand in for promptfoo's three repeats. The one difference from `promptfooconfig.yaml` is that a subagent rates the whole list in one go, where promptfoo sends one word per request. The config stays for a later run through Zen, with Opus or other models; promptfoo keys each repeat's cache entry separately (`:repeat1`, `:repeat2`), so its three repeats are three answers.

## From ratings to the meter

`place.mjs` reads a run's export and, per D10:

1. Averages each word's three ratings.
2. Scores the printed words against the printed meter (the criteria above).
3. Puts each candidate in the quadrant its ratings fall in (exactly 5 counts as pleasant, or high energy). A printed word stays in its printed quadrant even when its ratings cross a line, and the report names it.
4. In each quadrant, spreads the words' pleasantness over the 8 columns and their energy over the 8 rows, by rank, and fills the 64 cells with one optimal assignment (the Hungarian method). Its 25 printed words always get a cell; the candidates compete for the other 39, and the ones left over are dropped. A candidate's cost falls by 0.5 for each point it scores above 5 on "how common" (and rises below), so of two words that fit about equally well, the one people use more wins (Hector, 2026-12-07, after run 1 dropped Overwhelmed, Scared and Confident on fit alone).
5. Writes `layout.json` (the 8 × 8 grids, which `apps/mood-check-in/src/model/more-feelings.ts` copies), `ratings.json` (every word's averaged ratings and spread) and `report.md` (the scores, the grids, and the words to review: wide spreads, new words near a line, the dropped candidates).

## Placement by anchors, at every size

Since 2026-12-08 the method under test is the feeling-words plan's D1 (`apps/mood-check-in/docs/feeling-words-plan.md`): the printed words keep their printed cells at every size, and the other words go between them. `place.mjs` stays for comparison. `anchors.mjs`:

1. Averages the raters: pleasantness and energy as the mean of each rater's mean, and how common as the mean of each rater's rank among its own scores, so a rater who scores everything high counts like the others. Jev is left out of how common (`--common-without G`), where it agrees least with the rest.
2. Gives every word a point in a quadrant, as fractions of its width and height. A printed word's point is the center of its printed cell. Any other word's comes from its ratings, through the isotonic fit of that quadrant's printed words' places on their ratings. A candidate rated within half a point of a quadrant line gets a point on both sides, and crosses only for a clearly better fit.
3. Places 8 × 8, then 7 × 7, 6 × 6, 5 × 5 and 4 × 4, each by one assignment over the whole meter (the Hungarian method) that puts words in the cells nearest their points, a more common candidate winning a close call. Each size takes its words from the size before it. From 5 × 5 up every printed word stays in the cell its point touches, so the 5 × 5 is the printed meter; the 4 × 4 holds the 16 printed words nearest its cells. Words in `excluded.json` stay off.
4. Scores the layouts with the tests that can fail, and today's layout the same way, into `results/anchors-report.md`. With `--freeze` it writes `layouts.json` and `ratings-averaged.json`, which are committed, so the layout is built once and not derived again by each reader.

```bash
cd experiments/mood-check-in/word-placement
bun anchors.mjs --ratings results/2026-12-08-ratings.json --common results/2026-12-08-common.json \
  --session-ratings results/2026-12-07-run2-ratings-1.json --session-ratings results/2026-12-07-run2-ratings-2.json --session-ratings results/2026-12-07-run2-ratings-3.json \
  --session-common results/2026-12-07-run2-common-1.json --session-common results/2026-12-07-run2-common-2.json --session-common results/2026-12-07-run2-common-3.json \
  --common-without G
```

A later run's exports go on the same flags (`--ratings` and `--common` repeat).

**What the placement can claim** (six raters' average, 2026-12-08, after an independent review):

|                                                                                  | Today's layout            | By anchors                    |
| -------------------------------------------------------------------------------- | ------------------------- | ----------------------------- |
| Printed words' move from the 5 × 5 to the 8 × 8, in cells of the 5 × 5           | median 1.42               | median 0.27, every order kept |
| A new word's distance from its own point on the 8 × 8, in cells                  | median 1.57, 28% over two | median 1.19, 15% over two     |
| A new word the wrong side of a printed one, against the raw ratings              | 1%                        | 11%                           |
| Two new words the wrong way round, against the raw ratings                       | 1%                        | 2%                            |
| New words in the same cell when half the raters place them and the other half do |                           | 35 of 135; 54 one cell away   |

- A new word's quadrant, neighborhood and order among the new words hold. Its exact cell doesn't: it depends on which raters are averaged, by about a cell.
- Keeping the printed cells costs agreement with the ratings: 11% of new-against-printed pairs sit the wrong way round, because the printed order itself differs from the ratings'. Today's layout avoids that only by moving the printed words. People's ratings order the printed pairs within a quadrant the printed way just 54 to 62% of the time (chance is 50%), so the printed meter is kept as a design, not as a measured scale.
- Across the whole meter the raters' agreement with people (0.89 and 0.76) is inflated by the words falling into pleasant and unpleasant halves. Within a quadrant it's about 0.55, and the two human sets agree with each other at about 0.6: no source of ratings, people's or models', settles a word's cell.
- That printed words keep their cells, that sizes nest and that every grid is full hold by construction. The tests assert them; the report no longer scores them.

## Run it

### In a Claude Code session (run 1)

1. Write every word without syllable marks, three times, each in its own shuffled order (Python's `random.Random(seed).shuffle`: seeds 101, 202 and 303 for run 1's 268 words, 404, 505 and 606 for run 2's 346), to `words-1.txt`, `words-2.txt` and `words-3.txt`.
2. Start three Opus 5.5 subagents at once. Give each prompt v1's rules, one list, and an output path, and tell it to read nothing else and to rate each word on its own. Each writes a JSON array of `{"word", "pleasantness", "energy"}` objects, one per word, and checks it has every word on the 1 to 9 scale.
3. The "how common" pass: three more fresh Opus 5.5 subagents, each with `prompts/common-v1.json`'s rules and one of the same lists, write `{"word", "common"}` objects the same way.
4. Copy the six files into `results/` (git-ignored) and lay out the meter from them:

```bash
bun experiments/mood-check-in/word-placement/place.mjs experiments/mood-check-in/word-placement/results/2026-12-07-session-1.json experiments/mood-check-in/word-placement/results/2026-12-07-session-2.json experiments/mood-check-in/word-placement/results/2026-12-07-session-3.json experiments/mood-check-in/word-placement/results/2026-12-07-common-1.json experiments/mood-check-in/word-placement/results/2026-12-07-common-2.json experiments/mood-check-in/word-placement/results/2026-12-07-common-3.json
```

### Through OpenCode Zen

From `evals/`, with `OPENCODE_API_KEY` in `evals/.env`. First three words, three times each, to see every rater answer in the right shape for a few cents:

```bash
bun run eval -c experiments/mood-check-in/word-placement/promptfooconfig.yaml -n 3
bun run eval -c experiments/mood-check-in/word-placement/promptfooconfig-common.yaml -n 3
```

Then every word, saved for the record: 346 words, three times, five raters, for each config. Scaled up from the three-word checks at Zen's prices of 2026-12-08, that's about $1.80 for the ratings, $1.60 for how common and $2.10 for the feeling-words experiment's kind test, about $5.50 in all, most of it Sonnet's and Sol's. Jev's part is well under a cent. promptfoo caches every answer, so a run that stops partway picks up where it left off without paying again.

```bash
bun run eval -c experiments/mood-check-in/word-placement/promptfooconfig.yaml -o experiments/mood-check-in/word-placement/results/$(date +%F)-ratings.json
bun run eval -c experiments/mood-check-in/word-placement/promptfooconfig-common.yaml -o experiments/mood-check-in/word-placement/results/$(date +%F)-common.json
```

Then the raters' scorecard, after the feeling-words experiment's `build-pool.mjs` has written people's ratings, with run 2's session passes as rater A:

```bash
cd experiments/mood-check-in/word-placement
bun raters.mjs results/$(date +%F)-ratings.json results/$(date +%F)-common.json \
  --session-ratings results/2026-12-07-run2-ratings-1.json --session-ratings results/2026-12-07-run2-ratings-2.json --session-ratings results/2026-12-07-run2-ratings-3.json \
  --session-common results/2026-12-07-run2-common-1.json --session-common results/2026-12-07-run2-common-2.json --session-common results/2026-12-07-run2-common-3.json
```

`results/` is git-ignored. `layout.json`, `ratings.json` and `report.md` are committed once Hector has reviewed them.

## Runs

| Date       | Commit  | Prompt                                                                    | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------- | ------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-07 | 9242ccc | v1, three session raters                                                  | Every rating on the scale; no word's three runs spread more than 2. Printed words in their printed quadrant: 94 of 100, one short of the bar (Pleasant and Blissful rated green, Disgusted red, Loving and Carefree yellow, Sleepy blue). Spearman across the meter: 0.92 pleasantness, 0.89 energy (bar 0.8); within quadrants 0.45 to 0.82, all positive. The layout drops common words such as Overwhelmed, Scared and Confident, since it chooses candidates by fit alone. Hector accepted 94 of 100 and asked for a "how common" pass.                                                                                                                                                                                                                                                                                                                            |
| 2026-12-07 | 8eef371 | v1 and common-v1, three session raters each                               | Run 1's ratings with the "how common" pass, whose three raters never differed by more than 1.4 on a word. 27 of the 96 new words changed: in came Overwhelmed (7.9), Scared, Sick, Good, Confident, Thankful, Safe and Jealous; out went words people rarely use about themselves, such as Expectant and Jubilant (1.5). The most common words still left out score 5.5 or less (Freaked out, Terrified, Hyped, Afraid, Left out); the least common placed are Still (1.7) and Snug (2.0), which fill cells no commoner candidate fits. Hector asked for 8 × 8.                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | 27a9574 | v1 and common-v1, six session raters                                      | Run 2, for the 8 × 8: all 346 words rated again in one run, three raters for pleasantness and energy and three for how common. The same scores as run 1: 94 of 100 in their printed quadrant, Spearman 0.92 and 0.89, the same six printed words across a line, no word's runs more than 2 apart. The 8 × 8 takes 156 of 246 candidates, the edge words Freaked out, Hyped, Afraid, Left out and Hangry among them; the most common left out is Terrified (6.0), beside Scared and Frightened. Its layout is in the app.                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-08 | a6d72e2 | v1 and common-v1, five raters through Zen, Opus as run 2's session passes | Ratings and how common, each 5,190 answers with none unreadable or lost; about $2.04 and $1.66 at Zen's prices. Every rater agrees with people at 0.88 to 0.90 on pleasantness and 0.71 to 0.78 on energy (bars 0.8 and 0.6), Jev included, and with the others at 0.97 to 0.99. Haiku (91%) and Luna (93%) put fewer printed words in their printed quadrant than the 95% bar; Haiku keeps 74% of energy orders within a quadrant (bar 75%). On how common the chat raters agree at 0.88 to 0.92 and Jev at 0.77. Placed by anchors from the six raters' average, every printed word stays in place at every size and keeps every order, 5 × 5 to 8 × 8; new words keep 95% of orders from 7 × 7 to 8 × 8. Three raters' layout against the other three's moves most new words by a cell or more, with 88% of orders kept: a new word's cell is good to about a cell. |
| 2026-12-08 | 36d9218 | v1 and common-v1, five raters, the 45 words from the published lists      | 675 answers each, none lost, about $0.50 together. With them, and with every rater's average, the 8 × 8 takes 10 of the 45 when only the four center words are kept off, 14 when the 68 clearest non-states by the feel/be test are off too; every quadrant still fills 8 × 8 then. A new word sits a median 1.15 cells from its own point. `results/review.html` shows the five sizes both ways.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Verdict

**Frozen 2026-12-08:** `layouts.json` holds the five sizes, 4 × 4 to 8 × 8, placed by anchors from six raters' average (`ratings-averaged.json`), Hector's pick after reviewing them side by side. `excluded.json` lists the 72 candidates kept off and why: the four rated at the meter's center, and 68 the feel/be test calls clear non-states. The 5 × 5 is the printed meter; the 8 × 8 has it in place, with 156 words around it. What it claims is each new word's quadrant, neighborhood and rough order, not its exact cell. The app still shows run 2's `layout.json` until the feeling-words plan's P4.3 copies the new one in. The earlier verdict, for run 2:

Opus 5.5's ratings place the fuller meter: run 2's `layout.json`, 8 × 8 per quadrant, is in the app since 2026-12-07. They keep the printed meter's order (Spearman 0.92 for pleasantness, 0.89 for energy, against a bar of 0.8) and put 94 of the 100 printed words in their printed quadrant, one short of the bar of 95. Hector accepted that: the six are words the printed meter itself puts beside a line, and a prompt tuned to agree with it would have bent the new words too. Run 2 repeated run 1's scores exactly, so the ratings are stable from one run to the next. Hector's review of the words happens in the app.
