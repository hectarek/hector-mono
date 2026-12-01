---
title: A document-wide :has() selector matches pages Next keeps hidden under Cache Components
date: 2026-12-01
category: ui-bugs
module: "packages/ui themes, for apps/personal-finance and every app here on cacheComponents whose theme selects on :has()"
problem_type: ui_bug
component: frontend
symptoms:
  - "A theme rule keyed on [data-theme]:has([data-wide]) keeps applying after a client navigation away from the page that has [data-wide]"
  - "After visiting /mortgage then /words, the mortgage page's subtree is still in the document, hidden, and still matches the selector"
root_cause: logic_error
resolution_type: code_fix
severity: low
framework_version: "next 16.4.6, react 19.2"
related_components: [styling]
tags: [nextjs, cache-components, activity, css-has, theme, client-navigation, layout-width]
---

# A document-wide :has() selector matches pages Next keeps hidden under Cache Components

## Problem

Under Cache Components, Next keeps pages a reader visited in the document, hidden by React's Activity. A theme rule that switches on the whole document with `:has()`, such as `[data-theme="…"]:has([data-wide])`, still matches a hidden page's marker, so its styling stays on the page the reader moved to.

## Symptoms

`apps/personal-finance` needed a wider column on its three calculators (80rem) than on every other page (48rem). The column is set in the root layout (`main`, the header's `nav` and the footer), so a page can't change it itself, and the first rule tried was:

```css
[data-theme="personal-finance"]:has([data-wide]) [data-column] {
  max-width: 80rem;
}
```

With a calculator's section marked `data-wide`, that rule would keep every page wide once a reader had opened a calculator: on `next start`, after `/mortgage` and a client navigation to `/words`, the mortgage page's subtree was still in the document with its `[data-wide]`, hidden.

## What Didn't Work

- A `usePathname()` client component in the root layout, setting the width per route: it ties the root layout to the path during prerendering, which Cache Components and the app's dynamic routes made riskier than a stylesheet rule. Not built.
- Moving every page into route groups with their own layouts: a large diff for one width. Not built.
- A breakout element wider than the 48rem sheet: the sheet uses `overflow: clip` (so a sticky panel inside it works), which cuts the breakout off. Not built.

## Solution

React hides an inactive page by setting an inline `display: none !important` on its top elements (react-dom's `hideInstance` calls `style.setProperty("display", "none", "important")`). The rule now ignores a marker inside such a subtree (`packages/ui/src/styles/themes/personal-finance.css`):

```css
[data-theme="personal-finance"]:has(
    [data-wide]:not([style*="display: none"], [style*="display: none"] *)
  )
  [data-column] {
  max-width: 80rem;
}
```

Checked on `next start` on 2026-12-01: on `/mortgage` the `main` element's max width is 1280px; after a client navigation to `/words` the hidden mortgage subtree is still in the document and `main` and the header's `nav` are back to 768px; `history.back()` to `/mortgage` widens them again.

The rule depends on how React hides a page, so its comment carries a date to revisit if React changes that.

## Why This Works

A page's own markers are the right switch for a layout the page can't reach, but under Cache Components "in the document" no longer means "on screen". Excluding the subtrees React has hidden makes `:has()` mean "on the page that's showing".

## Prevention

Before keying any document-wide style on `:has()` in an app on `cacheComponents`, check it after a client navigation away from the page that carries the marker, not only on a fresh load: tests and Lighthouse load one page at a time and can't see it.

Unchecked lead: `packages/ui/src/styles/themes/recipes.css` selects its surfaces with `[data-theme="recipes"]:has([data-surface="reading"])`, and `apps/hectors-recipes` also runs Cache Components, so the reading surface may stay applied after a reader leaves a recipe. Nobody has checked this yet.

## Related

- [An id repeated across pages is repeated in the document under Cache Components](an-id-repeated-across-pages-is-repeated-in-the-document-under-cache-components.md): the same kept-hidden pages, seen through duplicate ids.
