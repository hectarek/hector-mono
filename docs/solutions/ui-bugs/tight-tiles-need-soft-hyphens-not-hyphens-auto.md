---
title: Long words overflow narrow tiles under hyphens-auto alone; mark their breaks with soft hyphens in the data
date: 2026-12-06
category: ui-bugs
module: "apps/mood-check-in (src/model/feelings.ts, src/components/meter.tsx)"
problem_type: ui_bug
component: frontend
symptoms:
  - "Words such as Disappointed, Apprehensive and Disheartened ran past the edges of the meter's 54 to 70 px tiles on phones and tablets"
  - "In the desktop app's browser pane, the tiles' computed hyphens value was auto and lang was en, yet no word hyphenated"
  - "Adding overflow-wrap anywhere as a fallback split nine-letter words at the last letter with no hyphen, as Disguste/d"
root_cause: wrong_api
resolution_type: code_fix
severity: low
framework_version: "tailwindcss 4.3.5"
tags: [css, hyphenation, soft-hyphen, overflow-wrap, responsive, tailwind, mobile]
---

# Long words overflow narrow tiles under hyphens-auto alone; mark their breaks with soft hyphens in the data

## Problem

The mood meter shows five word tiles per row in each quadrant. On a 320 px phone a tile is about 54 px wide, 65 px at 375 px, and 70 px at 768 px, where two quadrants sit side by side. At 12 px Inter weight 500, the longest words measure 76 to 79 px (Apprehensive 79, Disheartened 77, Disappointed 76), so they spilled out of their tiles.

## Symptoms

- Long words ran past their tile's edges, over the gap and into the next tile.
- `hyphens: auto` was set (Tailwind's `hyphens-auto`, with `lang="en"` on `<html>`), the computed style confirmed it, and nothing hyphenated in Claude's browser pane, which is Chromium inside the desktop app.
- With `overflow-wrap: anywhere` added (`wrap-anywhere`), words a few pixels too wide broke at whatever character no longer fit, with no hyphen: "Disguste" over "d".

## What Didn't Work

- **`hyphens: auto` on its own.** Automatic hyphenation needs a hyphenation dictionary for the language, and the browser supplies it, not the page. The pane hyphenated nothing. We didn't confirm why; an embedded Chromium may not carry the dictionaries that Chrome downloads separately. Either way, a page can't count on `auto` for layout that has to fit.
- **`overflow-wrap: anywhere` as a fallback.** It stops the overflow by allowing a break between any two characters, so it breaks at the last character that fits, without a hyphen. Short words that missed by a few pixels (Disgusted, Depressed, Exhausted) came out worse than before.

## Solution

Mark where each long word may break in the word list itself, and turn the marks into soft hyphens (U+00AD) for the tile only.

The list writes the marks as a middle dot (`apps/mood-check-in/src/model/feelings.ts:54`):

```ts
["Dis·gust·ed", "Glum", "Dis·ap·point·ed", "Down", "Ap·a·thet·ic"],
```

`buildQuadrant` strips them for the word and its id, and turns them into soft hyphens in a separate `breakable` field (`feelings.ts:111` and `feelings.ts:115`):

```ts
const word = marked.replaceAll("·", "");
return {
  id: toId(word),
  word,
  breakable: marked.replaceAll("·", "­"),
  // …
};
```

The tile renders `breakable` (`apps/mood-check-in/src/components/meter.tsx:42`). Its classes keep `hyphens-auto` for any unmarked word added later, drop `wrap-anywhere`, and use `px-0.5` instead of `px-1`, which gave the nine-letter words the 4 px they were missing (`meter.tsx:40`).

The shared text, the picture and the ids use `word`, so they never carry a soft hyphen. `apps/mood-check-in/tests/model/feelings.test.ts:23` checks that: no mark or soft hyphen in any `word`, `breakable` equal to `word` once its soft hyphens are removed, and "Disappointed" broken as `Dis­ap­point­ed`.

## Why This Works

A soft hyphen is an explicit break opportunity. Under `hyphens: manual`, the initial value, and under `auto`, the browser may break the word there and shows a hyphen only when it does; only `hyphens: none` ignores it ([MDN: hyphens](https://developer.mozilla.org/en-US/docs/Web/CSS/hyphens)). No dictionary is involved, so the marked points work in every browser, with a dictionary or without one. A word that fits stays whole, with no visible hyphen.

Putting the marks in the data rather than the markup keeps one copy of each word: the tile, the shared text and the id all come from the same entry.

## Prevention

- When adding a word to the meter, mark the syllables of any word longer than about eight letters (`apps/mood-check-in/AGENTS.md` says so under "The word list").
- After changing tile size, padding or font, check every tile at 320, 375, 768 and 1280 px for text outside its box. A check like this in the page's console returns the words that overflow:

  ```js
  [...document.querySelectorAll("[data-strength]")]
    .filter((tile) => {
      const box = tile.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(tile);
      return [...range.getClientRects()].some(
        (line) => line.left < box.left - 0.5 || line.right > box.right + 0.5,
      );
    })
    .map((tile) => tile.textContent);
  ```

- Don't judge hyphenation from the class or the computed style: `hyphens: auto` was computed correctly and still did nothing. Look at the rendered tiles.
- Don't add `overflow-wrap: anywhere` to stop text overflowing a box meant for words: it trades an overflow for a mid-word break with no hyphen.

## Related Issues

- [A px breakpoint sorts before Tailwind's rem breakpoints](px-arbitrary-breakpoint-sorts-before-tailwinds-rem-breakpoints.md): another case where the class was right and the rendered layout wasn't.
