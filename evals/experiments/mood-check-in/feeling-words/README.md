# Feeling words: which of the meter's words are feelings

**Question.** Which of the mood check-in's words name a feeling, and which name something else: a verdict ("fine"), a claim about what someone else did ("betrayed"), a trait, or a body state? A licensed counselor told Hector on 2026-12-08 that some of the meter's words aren't feelings, "fine" among them, while "meh" is ([feedback](../../../../apps/mood-check-in/docs/feedback/2026-12-08-counselor-review.md)). The plan of record is `apps/mood-check-in/docs/feeling-words-plan.md`: its D2 is the rule a word has to pass, and D3 says the words come from published lists.

## What counts as good

Set on 2026-12-08, before the first run. The plan's D2 lets a word onto the meter when both hold: it names the person's own state, and its ratings sit away from the center. This experiment measures both, beside the published lists:

- **F1 Sources:** how many published lists include the word (the pool, below).
- **F2 Kind:** each of five raters sorts every word into one of seven kinds, three times: feeling, mood, energy, body-state, verdict, claim-about-others, or trait-or-behavior. The first three name a state (D2's first part). The plan named six kinds; energy and body states are apart here so the counselor's call on body symptoms (the plan's H4) can be applied. A rater's kind for a word is the one it gives most often, and the raters' kind is the one most of them give.
  - Every answer is one of the seven kinds (`checks.mjs`).
  - The rater chosen for the kind question matches the answer key on at least 90% of the keyed words. Jev is chosen if it gets there, being the cheapest.
- **F3 Center margin:** how far the word's averaged ratings sit from the center, 5, on the axis where they sit farthest. The plan's P4.1 sets D2's margin as the one that best separates the answer key's states from the rest.
- **F4 Answer key:** a word goes to the counselor when the raters split (their kind has under two thirds of them), when they call it something other than a state though a published list has it, when they call it a state though no list has it, or when they call it a body state. The counselor's calls go in `answer-key.json`, word to kind.

The prompt is `prompts/kind-v1.json`; its examples are words the meter doesn't use. The raters and their labels are the word-placement experiment's (`../word-placement/README.md` has the key), without Opus (A), which has no earlier run of this test to reuse. Jev answers a choice among the same seven kinds.

## Run it

From `evals/`, with `OPENCODE_API_KEY` in `evals/.env`. First three words, three times each:

```bash
bun run eval -c experiments/mood-check-in/feeling-words/promptfooconfig.yaml -n 3
```

Then every word, for the record, and the report, with F3 from the word-placement run's ratings of the same day:

```bash
bun run eval -c experiments/mood-check-in/feeling-words/promptfooconfig.yaml -o experiments/mood-check-in/feeling-words/results/$(date +%F)-kinds.json
bun experiments/mood-check-in/feeling-words/score.mjs experiments/mood-check-in/feeling-words/results/$(date +%F)-kinds.json --ratings experiments/mood-check-in/word-placement/results/$(date +%F)-ratings.json
```

`score.mjs` writes `results/feelings-report.md`: each rater's agreement with the others and with the answer key, the words that fail each part of D2 at the margin (`--margin`, 1 by default), and the table for the counselor, with Clore, Ortony and Foss's classes beside each word. `results/` is git-ignored.

## Runs

| Date | Commit | Prompt | Result |
| --- | --- | --- | --- |
| 2026-12-08 | f6fa934 | kind-v1, five raters through Zen | 5,187 kinds of 5,190; three calls failed (two "Bad Gateway", one empty answer from Jev), each leaving that rater two of three answers for the word. About $2.80 at Zen's prices. The raters agree on 235 words, 4 of 5 on 61, 3 of 5 on 42; each agrees with the others' kind on 90 to 92% of words, Jev on 84%. The center test at a margin of 1 removes Fine, Okay, Alright and Normal, the same four from 1 to 1.25. Every rater calls Meh a verdict, against the counselor's call, likely because the prompt's verdict example "so-so" is close to it, so the kind test doesn't separate verdicts from moods. They call 5 printed words something other than a state (Focused, Easygoing, Comfy, Cozy, Complacent), and among the candidates 23 claims about others, 16 traits or behaviors, 12 verdicts and 8 body states. |

## The pool

`pool.json` lists the meter's 346 words, the printed meter's 100 and the 246 candidates from the word-placement experiment (`../word-placement/tests/words.json`), each with the published lists that include it. Each list keeps its own spelling: a bare word is the same word, and `~` marks another form of it ("Amused" is `~amusement` in Parrott's tree). `build-pool.mjs` writes it from the copies in `.cache/`.

| List                | Words | Source                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nvc`               | 256   | Center for Nonviolent Communication, [Feelings Inventory](https://www.cnvc.org/store/feelings-and-needs-inventory) (2005): both halves, its group names included                                                                                                                                                                              |
| `feeling-wheel`     | 78    | Willcox, G. (1982). [The feeling wheel](https://doi.org/10.1177/036215378201200411). _Transactional Analysis Journal_, 12(4), 274–276: its 6 core feelings and the 72 around them                                                                                                                                                             |
| `shaver-parrott`    | 136   | Shaver, P., Schwartz, J., Kirson, D., & O'Connor, C. (1987). [Emotion knowledge](https://doi.org/10.1037/0022-3514.52.6.1061). _JPSP_, 52(6), 1061–1086, as Parrott (2001), _Emotions in Social Psychology_, lays out its tree. Shaver et al.'s paper isn't open, so this is Parrott's table as Wikipedia's "Emotion classification" gives it |
| `clore-ortony-foss` | 580   | Clore, G. L., Ortony, A., & Foss, M. A. (1987). [The psychological foundations of the affective lexicon](https://doi.org/10.1037/0022-3514.53.4.751). _JPSP_, 53(4), 751–766: Appendix A's 585 words, five of them twice (as a word and as a verb)                                                                                            |
| `cowen-keltner`     | 34    | Cowen, A. S., & Keltner, D. (2017). [Self-report captures 27 distinct categories of emotion bridged by continuous gradients](https://doi.org/10.1073/pnas.1702247114). _PNAS_, 114(38), E7900–E7909: the 34 categories people were offered (Table S1), of which the study found 27 distinct                                                   |

The printed meter is a list too, RULER's Mood Meter, so a printed word is in at least one.

How words match:

- **The same word:** lower case, no syllable marks, no qualifier in brackets ("relaxed (physically)"), hyphens read as spaces, and one spelling where lists differ ("burnt out" is "burned out").
- **A form of it:** the same stem by Porter's stemmer (Porter, 1980, "An algorithm for suffix stripping"), so "amused" matches "amusement", and a phrase with a closing particle matches its word ("stressed out" for "stressed"). The stemmer misses some pairs: "romantic" doesn't match "romance", nor "comfy" "comfortable".

`words.test.ts` and `sources.test.ts` test the matching and each list's reader.

### What the pool found (2026-12-08)

| Lists that include the word | Printed words | Candidates |
| --------------------------- | ------------- | ---------- |
| None but the printed meter  | 19            | 97         |
| 1                           | 15            | 70         |
| 2                           | 30            | 43         |
| 3                           | 25            | 29         |
| 4                           | 8             | 6          |
| 5                           | 3             | 1          |

83 of the matches are another form of the word.

- The 19 printed words no other list has are Fuming, Upbeat, Festive, Hyper, Motivated, Energized, Focused, Down, Morose, Sullen, Desolate, Spent, Drained, Easygoing, Chill, Blessed, Balanced, Comfy and Cozy.
- The 97 candidates no list has include Meh, Okay, Alright, Normal, Great, Awesome, Betrayed, Supported, Understood, Hangry, Achy, Hungover, Productive and Talkative. Being in no list doesn't drop a word (the plan's D3): it goes to the kind test, and to the counselor where the results disagree.

## People's ratings

Two published sets of people's ratings check the models' ratings of how pleasant each word is and how much energy it carries (the plan's test 7). `build-pool.mjs` puts them on the meter's 1-to-9 scale and writes them to `.cache/human-ratings.json`.

- **NRC VAD Lexicon v2.1:** Mohammad, S. M. (2025). [NRC VAD Lexicon v2: Norms for Valence, Arousal, and Dominance for over 55k English Terms](https://arxiv.org/abs/2503.23547), created at the National Research Council Canada ([home page](https://saifmohammad.com/WebPages/nrc-vad.html)). Its scores run from -1 to 1, so a score x becomes 5 + 4x. Its terms allow non-commercial research and education only and forbid redistributing the data, so no rating from it leaves `.cache/`.
- **Warriner et al.:** Warriner, A. B., Kuperman, V., & Brysbaert, M. (2013). [Norms of valence, arousal, and dominance for 13,915 English lemmas](https://doi.org/10.3758/s13428-012-0314-x). _Behavior Research Methods_, 45, 1191–1207: the means of `V.Mean.Sum` and `A.Mean.Sum`, already on 1 to 9. Its supplementary file states no license, so it's treated as the NRC lexicon is.

| Rated by        | Printed words | Candidates |
| --------------- | ------------- | ---------- |
| NRC VAD         | 97 of 100     | 222 of 246 |
| Warriner et al. | 76 of 100     | 135 of 246 |
| Neither         | 3             | 24         |

Both rate words out of context, so a word with several senses gets one rating for all of them ("fine" is also a quality).

## What stays out of the repo

The copies of the lists and of the two rating sets, their text, and anything per word that comes from them other than which lists include the word stay in `.cache/`, which git ignores. That includes Clore, Ortony and Foss's classes, which `build-pool.mjs` writes with every list's words to `.cache/pool-full.json` for the review. Wikipedia's text is CC BY-SA, and the papers are their publishers'.

## Filling .cache/

Each copy goes in its own folder. From this folder:

```bash
mkdir -p .cache/nvc .cache/feeling-wheel .cache/parrott .cache/clore-ortony-foss .cache/cowen-keltner
curl -fsSL -o .cache/nvc/feelings-inventory.pdf https://casra.org/cms/upload/eventdatesdetail/docs/331/feelings-inventory.pdf
curl -fsSL -o .cache/feeling-wheel/the-feeling-wheel.pdf https://www.dietvsdisease.org/wp-content/uploads/2023/01/The-Feeling-Wheel.pdf
curl -fsSL -o .cache/parrott/emotion-classification.wikitext "https://en.wikipedia.org/w/index.php?title=Emotion_classification&action=raw"
curl -fsSL -A "Mozilla/5.0" -o .cache/cowen-keltner/PMC5617253.html https://pmc.ncbi.nlm.nih.gov/articles/PMC5617253/
mkdir -p .cache/nrc-vad .cache/warriner
curl -fsSL -o .cache/nrc-vad/NRC-VAD-Lexicon-v2.1.zip https://saifmohammad.com/WebDocs/Lexicons/NRC-VAD-Lexicon-v2.1.zip
curl -fsSL -o .cache/warriner/13428_2012_314_MOESM1_ESM.zip "https://static-content.springer.com/esm/art%3A10.3758%2Fs13428-012-0314-x/MediaObjects/13428_2012_314_MOESM1_ESM.zip"
(cd .cache/nrc-vad && unzip -q NRC-VAD-Lexicon-v2.1.zip "NRC-VAD-Lexicon-v2.1/NRC-VAD-Lexicon-v2.1.txt")
(cd .cache/warriner && unzip -q 13428_2012_314_MOESM1_ESM.zip)
```

- The NVC copy is the CNVC's 2005 inventory, with its copyright line, hosted by a conference site; CNVC's own copy sits behind a download form.
- The Feeling Wheel copy is PositivePsychology.com's toolkit sheet, which credits Willcox. Its text runs two words together on one line and misspells three ("PEACERFUL", "SELFFISH", "SUCCESFUL"); the reader handles both.
- Clore, Ortony and Foss's paper is on Andrew Ortony's faculty page, whose certificate curl can't verify. Save it from a browser as `.cache/clore-ortony-foss/foundations.pdf`: <https://users.cs.northwestern.edu/~ortony/Andrew_Ortony_files/1987%20-%20Affective%20lexicon-foundations.pdf>. Its text layer misreads a few words ("hurl" for hurt); the reader fixes them, and checks that its Appendix B gives 564 words in the paper's 307, 134, 37 and 86.

Then, from `evals/`:

```bash
bun experiments/mood-check-in/feeling-words/build-pool.mjs
```
