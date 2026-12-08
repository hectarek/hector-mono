# Feeling words: which of the meter's words are feelings

**Question.** Which of the mood check-in's words name a feeling, and which name something else: a verdict ("fine"), a claim about what someone else did ("betrayed"), a trait, or a body state? A licensed counselor told Hector on 2026-12-08 that some of the meter's words aren't feelings, "fine" among them, while "meh" is ([feedback](../../../../apps/mood-check-in/docs/feedback/2026-12-08-counselor-review.md)). The plan of record is `apps/mood-check-in/docs/feeling-words-plan.md`: its D2 is the rule a word has to pass, and D3 says the words come from published lists.

This README holds the pool of published words (P1.1) for now. The question's bars, the prompt and the raters (P2.1) are written here before the first run.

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

## What stays out of the repo

The copies of the lists, their text, and anything per word that comes from them other than which lists include the word stay in `.cache/`, which git ignores. That includes Clore, Ortony and Foss's classes, which `build-pool.mjs` writes with every list's words to `.cache/pool-full.json` for the review. Wikipedia's text is CC BY-SA, and the papers are their publishers'.

## Filling .cache/

Each copy goes in its own folder. From this folder:

```bash
mkdir -p .cache/nvc .cache/feeling-wheel .cache/parrott .cache/clore-ortony-foss .cache/cowen-keltner
curl -fsSL -o .cache/nvc/feelings-inventory.pdf https://casra.org/cms/upload/eventdatesdetail/docs/331/feelings-inventory.pdf
curl -fsSL -o .cache/feeling-wheel/the-feeling-wheel.pdf https://www.dietvsdisease.org/wp-content/uploads/2023/01/The-Feeling-Wheel.pdf
curl -fsSL -o .cache/parrott/emotion-classification.wikitext "https://en.wikipedia.org/w/index.php?title=Emotion_classification&action=raw"
curl -fsSL -A "Mozilla/5.0" -o .cache/cowen-keltner/PMC5617253.html https://pmc.ncbi.nlm.nih.gov/articles/PMC5617253/
```

- The NVC copy is the CNVC's 2005 inventory, with its copyright line, hosted by a conference site; CNVC's own copy sits behind a download form.
- The Feeling Wheel copy is PositivePsychology.com's toolkit sheet, which credits Willcox. Its text runs two words together on one line and misspells three ("PEACERFUL", "SELFFISH", "SUCCESFUL"); the reader handles both.
- Clore, Ortony and Foss's paper is on Andrew Ortony's faculty page, whose certificate curl can't verify. Save it from a browser as `.cache/clore-ortony-foss/foundations.pdf`: <https://users.cs.northwestern.edu/~ortony/Andrew_Ortony_files/1987%20-%20Affective%20lexicon-foundations.pdf>. Its text layer misreads a few words ("hurl" for hurt); the reader fixes them, and checks that its Appendix B gives 564 words in the paper's 307, 134, 37 and 86.

Then, from `evals/`:

```bash
bun experiments/mood-check-in/feeling-words/build-pool.mjs
```
