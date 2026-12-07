# Mood check-in, round two: plan and tracker

The plan of record for the second round of work on the mood check-in, after Hector's review of the first version (hectarek/hector-mono#161) on 2026-12-07. It relies on the app's [AGENTS.md](../AGENTS.md) for the rules every change follows, above all that the site stays anonymous.

## Status

|                   |                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| Phase             | 3 (more feelings) in progress on `feat/mood-check-in-more-feelings`; Phases 1 and 2 merged (hectarek/hector-mono#163) |
| Next task         | P3.1's review, then P3.2                                                                                              |
| Waiting on Hector | H4: a review of the 7 × 7 layout (`report.md` in the experiment)                                                      |
| Last updated      | 2026-12-07                                                                                                            |

## How to resume (read first in a new context window)

1. Read the Status block, then find the first open task whose dependencies are done:

   ```bash
   grep -nE "^- \[( |~)\] \*\*P" apps/mood-check-in/docs/round-two-plan.md | head -5
   ```

2. Read the root `AGENTS.md`, the app's `AGENTS.md`, and the decisions the task cites.
3. Check that the branch and recent commits match the last Session log entry.

## Conventions

- Task line: `- [ ] **Pn.m** Title — owner · D… · needs …`. States: `[ ]` open, `[~]` in progress, `[x]` done, `[-]` dropped, with the reason.
- Owners: C is Claude, H is Hector, C+H is Claude after Hector's OK at that moment.
- One branch and PR per phase, one commit per task: `type(mood-check-in): Pn.m summary`. Revised 2026-12-07: Phases 1 and 2 share `feat/mood-check-in-round-two` and one PR, since Phase 1 wasn't pushed before Hector asked for the next phase.

## Decisions

- **D1 Keep what works.** The share flow (the system share sheet, Copy text, Save picture), what the picture shows, the four quadrant colors and the plain one-page layout stay as they are, apart from the restyle in Phase 2. Reason: Hector named them as working well (2026-12-07): simple, easy to use, and the picture captures what's needed.
- **D2 Phones pan one meter.** Every width shows the whole meter as one grid. The grid has a minimum width (columns × the narrowest tile that still fits its words), and its frame scrolls up, down and sideways when the screen is narrower, so a phone pans around it like a map and a desktop sees it all at once. The quadrant map (`quadrant-map.tsx`) goes. Every tile keeps a tap area of at least 44 × 44 px, the size [WCAG 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) asks for. The frame opens centered on the point where the four quadrants meet, so the mildest words of all four show first. A touch that moves to pan doesn't pick a word. Reason: Hector asked to scroll around the full list instead of tapping into each section; the map hid three quarters of the words.
- **D3 The axes run along the whole meter.** As on the printed meter: a double-headed Energy arrow up the left edge for the meter's full height, and a double-headed Pleasantness arrow along the bottom for its full width, each labeled at its middle. On a phone both stay pinned to the frame's left and bottom edges while the grid pans, so they're always in view. Reason: Hector found the axes unclear; today they're two small labels, above and below the meter, and phones hide them.
- **D4 Start over outside the dialog.** Once three feelings are picked, the picks bar shows Start over beside Check in. It does what the dialog's Start over does. Reason: someone who closes the dialog has no one-step way to clear the picks.
- **D5 The app has its own style system and drops `@repo/ui`.** Hector's call (2026-12-07): the app is simple enough not to need the shared components. So:
  - The app defines its tokens in its own stylesheet and has its own button, chip, tile and dialog (on the native `<dialog>` element). It stops importing `@repo/ui` (`Button`, `Dialog`, `cn`, `globals.css`) and drops the dependency.
  - Its theme moves from `packages/ui/src/styles/themes/mood-check-in.css` into the app. The root `AGENTS.md` rule "use `@repo/ui` components before creating new ones" names this app as the exception, and `packages/ui/AGENTS.md` drops the theme.
  - The design lint stays on. Its rules read the design system from the stylesheet that the app's `components.json` names, so that file points at the app's own stylesheet. If the plugin can't read it, stop and raise it with Hector: no rule is turned off without his OK.
  - With no `@repo/ui` dependency, a change to the shared package no longer rebuilds this app, and a change to this app's style no longer rebuilds the other apps (Hector asked on 2026-12-07 that apps stay separate).
- **D6 The style brief.** Clean, black and white, uncluttered. A neutral grotesk typeface (like Inter today), self-hosted. The four quadrant hues stay full-color on the tiles, with their shades tuned into one consistent set. Radius, padding, spacing and type sizes are chosen as tokens, and every component uses them. Reason: Hector's answers on 2026-12-07. The options are drawn before anything is built, each its own system, and the pick is his alone (a taste call).
- **D7 "Need more feelings?"** A button at the top right grows each quadrant from 5 × 5 to 7 × 7 (196 words), and turns back. The 5 × 5 view stays the printed meter. The 7 × 7 view places all 196 words by the ratings from P3.1, so an original word may sit somewhere else there (Hector, 2026-12-07). Picks carry over when the view changes. A tile's color strength already follows its position, so it needs no change.
- **D8 New words are chosen for accuracy.** The 96 new words are the ones that best capture how people describe their feelings and moods, filling gaps the printed meter leaves. A current everyday word such as "meh" belongs when it's accurate for someone; there's no quota of slang. Reason: Hector, 2026-12-07: the goal is accuracy, not sounding current.
- **D9 Placement is worked out once, offline, and shipped as data.** The model work runs outside the app, and the app ships the resulting positions in its word list. The site makes no model call, so it still makes no request beyond loading itself.
- **D10 How words are placed: the starting proposal.** P3.1 tests it and records what it settles on.
  1. Human ratings first. The [NRC VAD Lexicon v2](https://arxiv.org/abs/2503.23547) rates valence (pleasantness) and arousal (energy) for more than 55,000 English words and phrases, with split-half reliability of 0.99 for valence and 0.98 for arousal; [Warriner, Kuperman and Brysbaert (2013)](https://doi.org/10.3758/s13428-012-0314-x) rate about 14,000 English lemmas. Check the NRC lexicon's terms of use before shipping positions derived from it.
  2. Model ratings for every word, from several models and several runs each. GPT-4's ratings of words correlate with human ratings, in some cases as well as people agree with each other ([Trott 2024](https://doi.org/10.3758/s13428-024-02337-z)). Each model is scored against the human ratings for the words that have them, and the best one is used for words that have none, which newer words such as "meh" may not.
  3. Embeddings, as a cross-check: fit a simple regression from a model's word embeddings to the human ratings, and see where it puts each word. Affect is one of the main dimensions that organize word embeddings ([a 2016 study of skip-gram vectors](https://doi.org/10.3758/s13423-016-1053-2)).
  4. A test against the printed meter: how closely does each method put the original 100 words where the meter has them?
  5. Onto the grid: a word's quadrant comes from whether its valence and arousal fall above or below neutral. Within a quadrant, the 49 words go to the 49 cells by an optimal assignment that keeps each word as close as possible to its rated position. Words where the methods disagree go to Hector for review.

  **Revised 2026-12-07: Opus only.** Hector chose one model, Claude Opus 5.5, and no human ratings. The NRC lexicon's terms limit it to non-commercial research and education, ask an app that uses it for a credit line, and forbid redistribution; he chose to keep it out. So:
  1. Opus rates every word, the 100 printed ones included, for pleasantness and energy on 1 to 9, three times each, and the three are averaged.
  2. The check is the printed meter: how often Opus puts a printed word in its printed quadrant, and how well its ratings keep the printed order within each quadrant (Spearman's rank correlation, by row for energy and by column for pleasantness).
  3. Each quadrant's 49 cells are filled by one optimal assignment over its 25 printed words, which always stay, and its candidates, which compete for the other 24 cells. A candidate's quadrant comes from its ratings; candidates left over are dropped.
  4. A printed word keeps its printed quadrant even when Opus rates it across a line. Those words, words whose three ratings spread widely, and words close to a line go to Hector (H4).
  5. No embeddings: they'd be a second signal with nothing to check them against.
- **D11 The fixes come first.** Phase 1 ships the phone, axes and Start over fixes on the current look; the style system follows in Phase 2. Reason: the fixes don't depend on the style, and restyling them later is a change of tokens.
- **D12 The style: option A's colors with option B's everything else.** Hector, 2026-12-07, from P2.1's canvas: "I like the colors of A but everything else in B." So the meter takes A's five deeper steps per quadrant and its text rule (ink on 1 to 4; white on 5, except yellow), and the rest is B: Geist, 12px tiles with 6px gaps and 12px between quadrants, pill buttons and chips 44px tall, a 20px dialog, and a pick that fills with its quadrant's deep color and an ink ring. A's corner tiles are already about as dark as B's pick color, so the pick is a step darker than step 5 (yellow's is a deep amber with ink text, 5.5:1); otherwise a picked corner word would barely stand out.

## Phase 1: Fixes

One branch and PR. It touches only `apps/mood-check-in`, so only this app deploys.

- [x] **P1.1** Pan the whole meter on a phone — C · D2
  - **Found:** below `md`, `app.tsx` shows `QuadrantMap` and `Meter` renders only the chosen quadrant (`shownOnPhone`). Tiles on a 320 px phone are about 54 px wide.
  - **Do:** one grid for every width, inside a frame that scrolls both ways when the screen is narrower than the grid's minimum width. Pick a tile size that fits the longest marked word in two lines and keeps 44 × 44 px. Open centered on the crossing. Remove `QuadrantMap` and `shownOnPhone`. Keep the picks bar sticky at the bottom.
  - **Verify:** at 320, 375, 768 and 1280 px, every tile is at least 44 × 44 px and no word leaves its tile (the overflow check in [the soft-hyphen lesson](../../../docs/solutions/ui-bugs/tight-tiles-need-soft-hyphens-not-hyphens-auto.md)). The frame opens centered. A pan doesn't pick a word. Tab reaches every tile and scrolls it into view. The desktop layout fits without scrolling.
  - **Evidence:** `meter.tsx` holds the whole meter in one frame (`overflow-auto`, `overscroll-contain`); tiles are `min-w-16`, the quadrants can't shrink below their tiles, and the page no longer scrolls (`h-dvh`). `quadrant-map.tsx` is gone. In the browser pane: at 320 px the frame is 288 × 423 over a 716 × 636 meter, at 375 px 343 × 551 over 688 wide, and at 768 and 1280 px the meter fits without panning. The smallest tile is 64 × 56 px on phones, 66 × 48 at 768 and 104 × 48 at 1280. No word leaves its tile at any of the four widths; 14 words take two lines at 320 px and none at 1280. Focusing the first and last tiles scrolls each into view clear of the axes. Not tested: a real touch pan. A browser doesn't fire a click for a touch that moves to scroll, and the pane can't make one.
- [x] **P1.2** Axes along the whole meter — C · D3
  - **Found:** `axes.tsx` shows "More energy" above the meter and "More pleasant" below it, and hides both on phones.
  - **Do:** a full-height Energy arrow on the left and a full-width Pleasantness arrow at the bottom, both double-headed and labeled at the middle. Inside the frame, they stay pinned to its left and bottom edges while the grid pans.
  - **Verify:** both axes are in view at every width and at the frame's four corners. A screen reader hears them once; the quadrant labels already say "High energy, unpleasant".
  - **Evidence:** `axes.tsx` draws each axis as a line with two arrowheads, `sticky` to the frame's left and bottom; each label sits on a zero-size sticky anchor (`top-1/2 bottom-1/2`, `left-1/2 right-1/2`), so it stays at the middle of the frame. At 375 px, scrolled to each of the four corners, both labels stayed inside the frame. The meter opens with the crossing at the exact middle of the part of the frame the axes leave uncovered (0 px off at 320 px). Each label is in the page once, as text; not tried with a screen reader.
- [x] **P1.3** Start over in the picks bar — C · D4
  - **Do:** with three picks, the picks bar shows Start over beside Check in, wired to `startOver` in `app.tsx`.
  - **Verify:** pick three, open the dialog, close it, press Start over: the picks clear and the notice goes.
  - **Evidence:** `picks-tray.tsx` shows Start over beside Check in at three picks, wired to `startOver`. In the browser pane: no Start over at two picks, Start over at three; after the dialog's Close, the three picks stayed and the bar's Start over cleared them, unpressed every tile and left the notice empty. On a 375 px phone the bar wraps its buttons under the chips (139 px tall with three picks).

## Phase 2: The app's own style system

- [x] **P2.1** Draw the style options — C · D6 · needs H2
  - **Do:** two or three complete directions inside the brief, each its own system: the grotesk, radius, spacing, the tile, chip, button and dialog, and the tuned quadrant palette. Show each with the meter, the picks bar and the check-in dialog in a private artifact. No pick from Claude.
  - **Evidence:** three options on a private Design canvas, ["Mood check-in: style options"](https://claude.ai/artifact/BWesp32JKzTvuUiQuBMdcZ), each showing the phone screen panned to the crossing with three picks, the check-in dialog with its picture, and its type, color, shape and components. A · Chart (Inter Tight; square corners, capitals, deep colors; a pick is boxed in black), B · Instrument (Geist; one soft radius family, pill buttons and chips, roomy; a pick fills with the quadrant's deep color and a ring), C · Ink (Hanken Grotesk; bold headline, 6px corners, hairline gaps; picks, chips and buttons are black ink and color stays on the meter). Each palette is five OKLCH steps per hue, and every tile's text passes 4.5:1; option B's yellow pick takes dark text, since white on it measures 3.7:1.
- [x] **P2.2** Build the chosen system — C · D5, D6, D12 · needs H2
  - **Do:** tokens in the app's stylesheet, the app's own components, `components.json` pointed at that stylesheet, `@repo/ui` and its theme file dropped (with the theme's `data-region`, which only the quadrant map used), and the AGENTS.md files updated (root, app, `packages/ui`). `card.ts` reads the new tokens, so the picture follows.
  - **Verify:** the checks pass with the design lint still on. Tile text keeps at least 4.5:1 contrast. Sharing works as before (D1), and the picture shows the same things in the new style.
  - **Evidence so far (the move, with today's look):** `src/styles.css` holds the tokens and the meter's colors, moved from `packages/ui` (its `data-region` rules dropped), and the app no longer depends on `@repo/ui`: `turbo ls --filter='...@repo/ui'` lists 9 apps, without this one. `components.json` points at `src/styles.css`; a probe class `bg-nonexistent` and `text-red-500` both failed `no-raw-colors`, whose error listed only the app's own colors. `button.tsx` has three looks and takes no `className`. The check-in is a native `<dialog>`: in the browser pane, a real Escape closed it and gave focus back to Check in, a tap outside the panel closed it, a tap inside didn't, and Close did. Colors and font measured the same as before. Checks pass: lint, typecheck, the app's 19 tests and `packages/ui`'s 32, dead code. `vite build`: 75 KB of JavaScript and 5 KB of CSS, gzipped (107 KB and 26 KB with `@repo/ui`).
  - **Evidence (the picked style, D12):** `src/styles.css` holds A's palette and its text colors, the darker pick colors, Geist (`@fontsource-variable/geist`, OFL) in place of Inter, and the tokens `rounded-tile` (12px) and `rounded-panel` (20px); `button.tsx` has three 44px pill looks (primary, secondary, quiet); chips are 34px pills; `card.ts` draws in Geist, so the picture follows. In the browser pane at 375 px: Geist loaded, tiles 64 × 56 with 12px corners, no word outside its tile, the lowest tile text contrast 4.6:1, Check in 44px tall, and the dialog's panel 20px round with the picture in the new colors. At 1280 px the meter fits without panning, and picked corner words (Enraged, Despair, Serene) stand apart from step 5 (`#941617` against `#c53732` for red). Checks pass: lint, typecheck, 19 tests, dead code; `vite build`: 75 KB of JavaScript and 5 KB of CSS, gzipped.

## Phase 3: More feelings

- [~] **P3.1** Choose the 96 new words and place all 196 — C+H · D8, D9, D10 · needs H3, H4
  - Its own task on Hector's board. A model experiment in `evals/experiments/mood-check-in/word-placement/`, following `evals/AGENTS.md`: the README states the question and what counts as good before the first run, and paid runs happen from Hector's terminal.
  - **Do (D10 as revised):** a candidate list wider than 96, chosen for coverage of the meter (D8); Opus's ratings of every word; its score against the printed meter; the 7 × 7 layout per quadrant by D10's assignment; the list of flags for Hector.
  - **Output:** Opus's score against the printed meter, and the 196 words with their ratings, quadrant and cell, ready for the word list.
  - **Evidence so far:** the experiment is `evals/experiments/mood-check-in/word-placement/`: 268 words (the printed 100 and 168 candidates written for the meter's gaps, D8), prompt v1, Opus 5.5 three times per word, and `place.mjs` (the score, the per-quadrant assignment and the report) with 17 tests, among them the assignment against brute force. An offline run with promptfoo's echo provider loaded every word and wrote an export `place.mjs` reads; on made-up ratings that match the printed meter it scored 100% and 1.00 and filled every quadrant 7 × 7. **Left:** H3, then the review (H4).
  - **Run 1 (2026-12-07):** at Hector's request the ratings came from Opus 5.5 in the Claude Code session, not through Zen (H3 no longer needs his terminal): three fresh subagents rated all 268 words blind, each in its own shuffled order. Against the printed meter: 94 of 100 in their printed quadrant (bar 95), Spearman 0.92 pleasantness and 0.89 energy (bar 0.8), positive within every quadrant. The layout keeps every printed word but drops common words such as Overwhelmed, Scared and Confident, because candidates compete on fit alone. The experiment's README has the full result; `report.md`, `layout.json` and `ratings.json` wait uncommitted for the review.
  - **The "how common" pass (2026-12-07):** Hector accepted 94 of 100 and asked that common words win close calls. Three more blind raters scored how often people use each word for their own feelings (they never differed by more than 1.4), and the assignment now gives a candidate 0.5 per point above 5. 27 new words changed: Overwhelmed, Scared, Sick, Good, Confident, Thankful and Safe came in; rarely used ones such as Expectant and Jubilant went out.
- [ ] **P3.2** The "Need more feelings?" button — C · D7 · needs P3.1, P1.1
  - **Do:** the word list holds both layouts. The button at the top right switches between them, and picks carry over. The picture and the shared text don't change.
  - **Verify:** the word-list tests cover both layouts' shape. At 7 × 7 the phone frame pans, opens centered, and keeps 44 × 44 px tiles; the desktop fits or pans by the same rule.

## Needs from Hector

- **H1** OK on this plan, D2 to D11. Given 2026-12-07.
- **H2** A pick among P2.1's style options. Given 2026-12-07: D12.
- **H3** The paid model runs for P3.1, from his terminal.
- **H4** A review of the words P3.1 flags.

## Session log

- **2026-12-07.** Hector reviewed the first version (hectarek/hector-mono#161, merged) and asked for this round. His answers set D7, D8 and the brief in D6. Plan written; Hector OK'd it the same day (H1). **Next:** P1.1.
- **2026-12-07.** Phase 1 done: P1.1 to P1.3, with a fix to where the meter opens. Checks pass: lint, typecheck, 19 tests, dead code; `vite build` gives 107 KB of JavaScript and 26 KB of CSS, gzipped. Not pushed. **Next:** Hector's OK to push and open Phase 1's PR, then P2.1.
- **2026-12-07.** Hector asked for the next phase. P2.1's three options are on the canvas, and P2.2's move off `@repo/ui` is done with today's look, so the pick changes only values and shapes. Phases 1 and 2 will ship as one PR. **Next:** H2, then P2.2's restyle.
- **2026-12-07.** Hector picked A's colors with B's everything else (D12); P2.2 restyled the app to it. Phase 2 done. **Next:** his OK to push Phases 1 and 2 and open the PR; Phase 3 starts with P3.1, its own task on his board.
