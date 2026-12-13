---
title: img.decode() rejects in Firefox for a lazy photo that hasn't started loading, so it can't tell a broken photo from one below the fold
date: 2026-12-13
category: ui-bugs
module: "apps/hectors-recipes (RecipePhoto), and any app that falls back when an <img> fails to load"
problem_type: ui_bug
component: frontend
symptoms:
  - "On an iPhone (Safari) and in Firefox, only the first dozen recipe cards show their photo; the rest show the fallback tile"
  - "Chrome shows every photo, so a review in Chrome or in the Playwright Pixel 7 flows never sees it"
  - "A flow with many cards that all use the same photo address passes in Firefox even on the broken code"
root_cause: wrong_api
resolution_type: code_fix
severity: high
framework_version: "next 16.4, react 19, Firefox 159 and WebKit (Playwright), 2026-12"
related_components: [testing_framework]
tags: [img, decode, lazy-loading, firefox, safari, webkit, next-image, fallback, playwright, happy-dom]
---

# img.decode() rejects in Firefox for a lazy photo that hasn't started loading, so it can't tell a broken photo from one below the fold

## Problem

The recipes app shows a recipe's produce tile when its photo's link no longer loads (`RecipePhoto`, docs/ux-plan.md D118). To catch an error that fired before the page's code loaded, the component's ref called `image.decode()` and fell back when it rejected. In Chrome that worked. In Firefox, and on Hector's iPhone in Safari, every photo past the first screen turned into its tile: those photos are `loading="lazy"` (next/image's default), so they hadn't started loading when the ref ran.

## What each engine does

Checked on a plain page (a lazy `<img>` 4000px down, a dead one beside it, and a dead one on screen), in Playwright's Chromium, Firefox 159 and WebKit, 2026-12-13:

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| lazy photo not loaded: `complete` / `naturalWidth` | false / 0 | false / 0 | false / 0 |
| lazy photo not loaded: `decode()` | waits | **rejects at once** (`EncodingError`) | waits |
| failed photo on screen: `complete` / `naturalWidth` | true / 0 | true / 0 | true / 0 |

So `decode()` can't be used to ask "did this fail?": Firefox answers "yes" for a photo that simply hasn't started. Safari showed the same symptom on the phone, though WebKit waited in this static test.

## Solution

Fall back on the `error` event, and at mount only for a photo the browser has finished with that has no size:

```tsx
const watch = useCallback((image: HTMLImageElement | null) => {
  if (image?.complete && image.naturalWidth === 0) setFailed(true);
}, []);
// <Image … onError={() => setFailed(true)} ref={watch} />
```

A lazy photo that hasn't loaded reports `complete` false in all three engines, so it's left alone until it loads or fires `error`. `apps/hectors-recipes/app/_components/recipe-photo.tsx` has it.

## Reproducing it in a test

Three things hid the bug from the tests:

- **One engine.** The flows ran only in Chrome's engine. `apps/hectors-recipes/playwright.config.ts` now runs `recipe-photo.flow.ts` in Firefox too, at phone width (`bunx playwright install firefox` once). WebKit can't sign in to the dev server: its session cookie is `__Secure-`, which WebKit keeps only over HTTPS.
- **One address.** With every card's photo at the same URL, Firefox loads it once and then shows it on every card at once, lazy or not, so nothing is "not yet loading". Give each photo its own address (`?for=<title>`).
- **Too few cards.** Below about a dozen cards at phone width, every photo is within the distance an engine loads early. The flow uses thirty.

With those, the flow fails on the old code in Firefox (two runs of two) and passes on the fix. The screen tests' happy-dom calls every image `complete` with no size (it loads none), which reads as failed; `tests/_support/dom.ts` makes `complete` false, as a browser reports an image it hasn't loaded.

## When this applies

Any fallback for an image that fails to load, in any app here: don't use `decode()` to detect failure, and test lazy images in more than Chrome's engine, with distinct addresses and enough of them to reach past the first screen.
