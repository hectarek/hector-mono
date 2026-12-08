---
title: Screenshots of every signed-in screen, light and dark, come from a throwaway Playwright flow on the test project
date: 2026-12-07
category: developer-experience
module: "apps/hectors-recipes, and any app here with browser flows on a test database (tests/flows, playwright.config.ts)"
problem_type: developer_experience
component: testing_framework
symptoms:
  - "A design audit or review needs every screen at phone width, signed in, with real-looking data, in light and dark"
  - "The browser pane opens production signed out, at the welcome screen, and an agent doesn't sign in for Hector"
  - "Production's data is Hector's own, and a review mustn't change it"
root_cause: missing_tooling
resolution_type: workflow_improvement
severity: low
related_components: [development_workflow, frontend]
tags: [playwright, screenshots, design-review, dark-mode, test-project, flows, emulatemedia, sign-up]
---

# Screenshots of every signed-in screen, light and dark, come from a throwaway Playwright flow on the test project

## Context

Phase 35 of the recipes app (a design audit, then its refinements) needed pictures of every screen: the library with cards, a recipe with and without a photo, the meal plan with meals, Groceries with aisles and checked items, cook mode, the forms, Account, and the empty screens, each at 375 px in light and dark. The browser pane opened production signed out, at the welcome screen. Signing in is Hector's to do, and his data isn't for a review to change.

## Guidance

Write a throwaway flow beside the real ones, run it once, and delete it. The flows' setup already gives what a review needs:

- `bun run test:flows tests/flows/<name>.flow.ts` starts a dev server on the test project (`playwright.config.ts`, `.env.test`), never production.
- `signUp(page)` (`tests/flows/sign-up.ts`) makes a new account, so the run has its own empty book, plan and list.
- The flow adds sample recipes through the real form (`/recipes/new/manual`, its labelled fields), plans them, and adds them to Groceries, so every screen has data. A photo link that doesn't load (`https://example.com/no-such-photo.jpg`) shows the no-photo fallback.
- For each screen, `page.emulateMedia({ colorScheme, reducedMotion: "reduce" })` switches light and dark without reloading, then `page.screenshot({ path, fullPage })`. `test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 })` gives phone-width pictures.
- Write the pictures outside the repo: pass the folder in an environment variable (`AUDIT_OUT=<scratchpad>/shots`), since a relative path lands in the app folder.
- Run it outside Claude Code's sandbox, as every flow: inside it the dev server can't start (the app's AGENTS.md, browser flows).

```ts
test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const shot = async (name: string) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${name}-${scheme}.png`, fullPage: true });
  }
};
```

The same flow, run again after the changes, is the before-and-after check: about a minute for 17 screens in both schemes.

## When this applies

Any visual review of an app with browser flows on a test database: an audit, a design system change, a dark-mode pass. It doesn't replace a look on a real phone, which still catches motion and touch; and a throwaway flow is deleted before the commit, or Fallow and the flow run pick it up.
