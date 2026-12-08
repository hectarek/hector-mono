# Feeling words: which of the meter's words are feelings

**Question.** Which of the mood check-in's words name a feeling, and which name something else: a verdict ("fine"), a claim about what someone else did ("betrayed"), a trait, or a body state? A licensed counselor told Hector on 2026-12-08 that some of the meter's words aren't feelings, "fine" among them, while "meh" is ([feedback](../../../../apps/mood-check-in/docs/feedback/2026-12-08-counselor-review.md)). The plan of record is `apps/mood-check-in/docs/feeling-words-plan.md`: its D2 is the rule a word has to pass, and D3 says the words come from published lists.

## What counts as good

The plan's D2 lets a word onto the meter when it names the person's own state and its ratings sit away from the center. Two tests have measured the first part.

### The feel/be test (since 2026-12-08)

Clore, Ortony and Foss's own method (1987): raters say how confident they are, from 1 (certain it isn't) to 4 (certain it is), that "feeling ___" refers to an emotion or mood, and that "being ___" does. A word that does both ways names a state. One that does only as "feeling ___" names something else the person has feelings about (feeling ignored, being ignored). The prompt, `prompts/feel-be-v1.json`, has no example words. `feel-be.mjs` scores it. Set before the first run:

- Every answer is two numbers from 1 to 4 (`checks.mjs`).
- Against the paper's classes for the words it studied: the "being ___" confidence separates its affective words from its external and bodily ones with an area under the curve of 0.8 or more. Its own subjects' ratings put 76% of affective words and 71% of external ones in their class.
- The rater used from then on is the cheapest that reaches 0.8 alone.
- A word counts as a state when both mean confidences are 2.5 or more. Words that aren't, and states within half a point of the line, go to the counselor; nothing leaves the meter on this test until the counselor's answers agree with it on at least 90% of the words they call.

Once per word: a rater's three repeats came back nearly identical on 2026-12-08, so they weren't three samples.

### The kind test (2026-12-08, replaced)

Prompt `kind-v1` asked five raters to sort each word into seven kinds (feeling, mood, energy, body-state, verdict, claim-about-others, trait-or-behavior), three times; `score.mjs` scores it. An independent review found it steered its answers: its definitions said what wasn't a feeling, its verdict example "so-so" sits next to Meh, which every rater then called a verdict against the counselor, and its examples of claims about others were all unpleasant. Its run is below, and its config is at commit f6fa934.

## Run it

From `evals/`, with `OPENCODE_API_KEY` in `evals/.env`. Three words first, then every word:

```bash
bun run eval -c experiments/mood-check-in/feeling-words/promptfooconfig.yaml -n 3
bun run eval -c experiments/mood-check-in/feeling-words/promptfooconfig.yaml -o experiments/mood-check-in/feeling-words/results/$(date +%F)-feel-be.json
bun experiments/mood-check-in/feeling-words/feel-be.mjs experiments/mood-check-in/feeling-words/results/$(date +%F)-feel-be.json
```

`feel-be.mjs` writes `results/feel-be-report.md`: the check against the paper's classes, for all raters and each alone, and the words that aren't states. `results/` is git-ignored.

## Runs

| Date       | Commit  | Prompt                                             | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------- | ------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-08 | f6fa934 | kind-v1, five raters through Zen                   | 5,187 kinds of 5,190; three calls failed (two "Bad Gateway", one empty answer from Jev), each leaving that rater two of three answers for the word. About $2.80 at Zen's prices. The raters agree on 235 words, 4 of 5 on 61, 3 of 5 on 42; each agrees with the others' kind on 90 to 92% of words, Jev on 84%. The center test at a margin of 1 removes Fine, Okay, Alright and Normal, the same four from 1 to 1.25. Every rater calls Meh a verdict, against the counselor's call, likely because the prompt's verdict example "so-so" is close to it, so the kind test doesn't separate verdicts from moods. They call 5 printed words something other than a state (Focused, Easygoing, Comfy, Cozy, Complacent), and among the candidates 23 claims about others, 16 traits or behaviors, 12 verdicts and 8 body states. |
| 2026-12-08 | 36d9218 | feel-be-v1, five raters through Zen, once per word | 1,955 answers, none lost, about $1. Sonnet reasoned aloud before the JSON on 242 words; `feel-be.mjs` reads the object those answers end with. Against the paper's classes for the 217 words it studied, the "being ___" confidence separates affective words from external and bodily ones at 0.94 (bar 0.8), and every rater passes alone: Sol 0.95, Sonnet 0.90, Haiku, Luna and Jev 0.87 to 0.88. At the 2.5 line the test is strict: 22 printed words fall under it (Tired, Hopeless, Despair, Cozy), as do 119 of the first 246 candidates and 24 of the pool's 45. So it ranks words well and its line is not the place to cut. Under 1.6 are the clear cases, 68 candidates (Good, Great, Loved, Productive, Sick); from 1.6 to 2.5 the counselor's (Meh 2.5, Fine 2.2, Left out 1.7).                                  |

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
- **A form of it:** the same stem by Porter's stemmer (Porter, 1980, "An algorithm for suffix stripping"), so "amused" matches "amusement", and a phrase with a closing particle matches its word ("stressed out" for "stressed"). The stemmer misses some pairs: "romantic" doesn't match "romance", nor "comfy" "comfortable". A passive word doesn't take an active form: "loved" isn't "loving", nor "protected" "protective".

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
