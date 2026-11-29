---
title: "A new page 500s in next dev with \"No page in src/content/pages.ts\", though the entry is there"
date: 2026-11-29
category: developer-experience
module: "apps/personal-finance, and any app here whose route modules read a content list on Turbopack next dev"
problem_type: developer_experience
component: development_workflow
severity: low
applies_when:
  - "Adding a page's entry to a content list and its route folder in one change, with `next dev` already running"
  - "The new route answers 500 with a \"not in the list\" error that `bun test` and `bun ts` don't reproduce"
resolution_type: workflow_improvement
related_components: [frontend]
tags: [nextjs, turbopack, next-dev, dev-server, stale-module, file-system-cache, content-list, new-route]
retire_when: "Adding a page and its content entry while next dev runs renders the page with no restart; check by adding a throwaway page with a dev server running"
---

# A new page 500s in next dev with "No page in src/content/pages.ts", though the entry is there

## Context

In `apps/personal-finance`, a page has an entry in `apps/personal-finance/src/content/pages.ts` and a folder under `apps/personal-finance/app/`. The page's module calls `metadataForPage("<slug>")` (`apps/personal-finance/src/seo.ts`), which throws `No page "<slug>" in src/content/pages.ts` when the slug has no entry.

On 2026-11-29, on Next 16.4.6 with Turbopack `next dev` running, this happened twice: once after adding `mortgage` (entry plus `apps/personal-finance/app/mortgage/page.tsx`), and again after adding `privacy`. The new route answered 500 with:

```text
Uncaught Error: No page "mortgage" in src/content/pages.ts
    at metadataForPage (.../.next/dev/server/chunks/ssr/[root-of-the-server]__….js)
```

The file on disk had the entry, and `bun test` and `bun ts` passed. The server chunk for the new route held a copy of `pages.ts` from before the edit.

## Guidance

When a route added in the same change as its content entry 500s with a "not in the list" error that the tests don't reproduce, clear the dev cache before debugging the code:

```bash
# stop the dev server first
rm -rf apps/personal-finance/.next/dev
bun run dev --filter=personal-finance
```

Both times, the page rendered after this.

The cause is a best guess and wasn't verified. Next's bundled docs (`turbopackFileSystemCache.md`) say `turbopackFileSystemCacheForDev` is on by default and keeps Turbopack's work in `.next/dev/cache/turbopack`, and that "Restarting the dev server reuses the previous compilation". A stale module kept there would survive a plain restart. A plain restart that keeps `.next/dev` wasn't tried, so it may also be enough. The app also turns on the `turbopackGc` experiment (`apps/personal-finance/next.config.ts`), which wasn't ruled out.

## Why This Matters

The error names a real check in the app's code, so it reads as a missing or misspelled entry. Rereading `pages.ts`, rerunning the tests and checking the slug all pass, which costs time before anyone suspects the dev server.

## When to Apply

Any app here on Turbopack `next dev` whose route modules read a content list at module level (`metadataForPage`, `sitePage`), when the list and the route change together. The same `.next/dev` folder causes the TS6196 failure in `bun ts` after a dev server has run: [bun ts fails on the dev server's route validator](bun-ts-fails-on-the-dev-servers-route-validator.md).
