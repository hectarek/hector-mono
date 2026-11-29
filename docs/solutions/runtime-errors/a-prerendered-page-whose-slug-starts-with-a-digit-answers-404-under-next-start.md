---
title: "A prerendered page whose slug starts with a digit answered 404 under next start"
date: 2026-11-29
category: runtime-errors
module: "apps/personal-finance, and any app here whose dynamic routes take slugs from a content list"
problem_type: runtime_error
component: frontend
symptoms:
  - "A new dynamic-route page answers 404 under next start, though the build lists it and its prerendered HTML holds the page"
  - "The 404 carries x-nextjs-cache: HIT and a not-found body"
  - "The same page renders in next dev, and bun test and bun ts pass"
  - "A sibling page added in the same change, whose slug starts with a letter, serves 200 from the same build"
root_cause: wrong_api
resolution_type: code_fix
severity: medium
framework_version: "next 16.4.6"
retire_when: "A later Next release serves such a page: in a scratch Next app outside this repo, with Cache Components on and generateStaticParams returning a slug like 100-test, next build and next start answer /<route>/100-test with 200"
tags: [nextjs, cache-components, generate-static-params, dynamic-route, slug, next-start, prerender, not-found]
---

# A prerendered page whose slug starts with a digit answered 404 under next start

## Problem

In `apps/personal-finance`, a new walkthrough step with the slug `100-dollars-for-two-years` built and prerendered, but `next start` answered its link with a 404. Production would have done the same, so the page would have been unreachable from the step before it.

## Symptoms

The setup: Next 16.4.6 with Cache Components, `ensureStatic = "navigation"` and partial prefetching. `apps/personal-finance/app/start/[step]/page.tsx` lists every slug in `apps/personal-finance/src/content/steps.ts` through `generateStaticParams`.

- `next build` listed the route, and the build output's prerender manifest (`.next/prerender-manifest.json`, not in git) had `/start/100-dollars-for-two-years`.
- The prerendered page in the build output (`.next/server/app/start/100-dollars-for-two-years.html`, not in git) held the step's text, and its `.meta` file said `"status": 200`.
- `curl` against `next start` returned `HTTP/1.1 404 Not Found` with `x-nextjs-cache: HIT`. The body was a not-found page without the step's text.
- `next dev` rendered the step, and the unit and screen tests passed.
- `think-like-an-investor`, added in the same change, served 200 from the same build.

## What Didn't Work

- Reading the prerender output. Every file on disk said the page was there with a 200.
- Searching `next/dist/server` for special handling of paths that start with digits or look like status codes. Nothing obvious turned up, so the cause inside Next is unknown.

## Solution

Rename the slug to start with a letter: `a-hundred-dollars-for-two-years`, with the title `$100 for two years` unchanged. After a rebuild and a fresh `next start`, the page served 200 with `x-nextjs-cache: HIT`.

The slug had never shipped, so renaming it broke no link. A slug that has shipped can't be renamed (the app's `AGENTS.md`), so the guard has to catch this before a first release:

```ts
// apps/personal-finance/tests/content/steps.test.ts
for (const slug of slugs) expect(slug).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
```

## Why This Works

The leading digit was the only difference between the slug that failed and the one that worked, and changing only that fixed it. The rule inside Next wasn't found, and only this one slug was tried. Whether any leading digit triggers it, or only a number that reads as an HTTP status code such as `100`, isn't known. A slug that starts with a letter avoids both.

## Prevention

- Start every dynamic-route slug with a letter: steps, topics and pages here, and slugs in other apps' content lists.
- Before a new prerendered route ships, check it with `next start` and `curl -sI`, and read the status as well as `x-nextjs-cache`. `next dev` and the tests don't prerender, so they can't catch it.
- Before trusting a `next start` check, make sure the server answering is one started after the build. A leftover server on the same port serves the old build and gives misleading 404s ([a leftover next start server answers checks with an old build](../developer-experience/a-leftover-next-start-server-answers-checks-with-an-old-build.md)).

## Related Issues

- [ensureStatic covers only the params a route lists](../developer-experience/ensure-static-covers-only-the-params-a-route-lists.md): what the static guarantee does and doesn't cover for the same route.
