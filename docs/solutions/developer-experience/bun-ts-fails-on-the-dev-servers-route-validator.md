---
title: "bun ts fails with TS6196 in .next/dev/types/validator.ts after the dev server has run"
date: 2026-11-29
category: developer-experience
module: "apps/personal-finance and apps/hector-portfolio, the Next apps whose tsconfig includes `.next/dev/types` and sets `noUnusedLocals`"
problem_type: developer_experience
component: development_workflow
severity: low
applies_when:
  - "Running `bun ts --filter=<app>` after `bun run dev` or a browser preview of that app"
  - "Seeing TS6196 in a file under `.next/dev/types/`"
root_cause: config_error
resolution_type: workflow_improvement
related_components: [frontend]
tags: [nextjs, typescript, tsc, ts6196, no-unused-locals, route-validator, dev-server, typed-routes]
retire_when: "Next's dev route validator stops importing types it doesn't use; run the dev server, then `bun ts`, to check"
---

# bun ts fails with TS6196 in .next/dev/types/validator.ts after the dev server has run

## Context

`bun ts --filter=personal-finance` passed, then failed once the app's dev server had run (`bun run dev --filter=personal-finance`, here started by the browser preview), with errors in a file nobody edits:

```text
.next/dev/types/validator.ts(5,50): error TS6196: 'AppRouteHandlerRoutes' is declared but never used.
.next/dev/types/validator.ts(7,15): error TS6196: 'NextRequest' is declared but never used.
```

`apps/personal-finance/tsconfig.json` includes `.next/dev/types/**/*.ts` and sets `"noUnusedLocals": true`. `apps/hector-portfolio/tsconfig.json` does the same, so it can fail the same way. No other app here sets `noUnusedLocals`.

In dev, Next 16.4.6 writes the route validator only for the routes it has compiled so far. The file still imports the route-handler types (`AppRouteHandlerRoutes`, `NextRequest`) when none of the app's route handlers (`robots.ts`, `sitemap.ts`) has been compiled yet, so those imports go unused and `noUnusedLocals` reports them.

## Guidance

Before typechecking an app whose dev server has run, stop the server and delete its dev types:

```bash
rm -rf apps/personal-finance/.next/dev
bun ts --filter=personal-finance
```

The same check passed before the dev server ran, again after `.next/dev` was deleted, and after `bun run build --filter=personal-finance`, whose own `.next/types/validator.ts` typechecks cleanly.

Don't turn off `noUnusedLocals` or drop the `.next/dev/types` include to make it pass. The errors are in generated code, and the setting is right for the app's own code (the root `AGENTS.md`: never loosen a check).

## Why This Matters

The failure looks like a broken change, and the files it names aren't in the diff, so it can send someone hunting through code that is fine. CI typechecks a fresh checkout with no `.next` folder, so it never sees this: only a local run after the dev server does.

## When to Apply

- A `bun ts` failure whose only errors are under `.next/dev/types/` in `apps/personal-finance` or `apps/hector-portfolio`.
- Any app that later adds `noUnusedLocals` alongside Next's `.next/dev/types` include.

## Examples

`apps/personal-finance/AGENTS.md` lists this under Gotchas. On 2026-11-29 the check failed with the two errors above while the dev server was running, and passed with the server stopped and `.next/dev` removed, with no source change in between.
