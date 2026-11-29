---
title: "A leftover next start server answered checks with an old build"
date: 2026-11-29
category: developer-experience
module: "Any app here checked with next start, Lighthouse or curl from a Claude Code session"
problem_type: developer_experience
component: development_workflow
severity: low
applies_when:
  - "Running Lighthouse or curl against next start to check a new build"
  - "A new route answers 404, or scores differ from an earlier run, though the build lists the route"
  - "An earlier check in the same session or a past one started next start on the same port"
resolution_type: workflow_improvement
related_components: [testing_framework, tooling]
tags: [nextjs, next-start, lighthouse, port, eaddrinuse, sandbox, background-task, stale-server]
---

# A leftover next start server answered checks with an old build

## Context

On 2026-11-29, checking a new build of `apps/personal-finance` (Next 16.4.6), Lighthouse and `curl` ran against `bunx next start --port 3199`. The new routes, `/rent-or-buy` and a new walkthrough step, answered 404, and pages that had scored 100 on accessibility scored 95 to 97. The build had listed every new route.

The answering server wasn't the new one. A `next-server (v16.4.6)` process, started hours earlier for an earlier pull request's Lighthouse check, was still listening on 3199 and serving that old build. The new `next start` had failed at once with `Error: listen EADDRINUSE: address already in use :::3199`. That line went only to the log file its output was redirected to, and nothing checked whether the backgrounded command was still running.

Two things hid the old server:

- Inside Claude Code's sandbox, `lsof` sees only processes the same command started, so `lsof -i :3199` came back empty while the port was taken.
- `pkill -f "next start --port 3199"` matches nothing: the server renames its process to `next-server (v…)`.

`lsof -nP -iTCP:3199 -sTCP:LISTEN`, run outside the sandbox, showed the old process, and the log showed the `EADDRINUSE`.

## Guidance

Run a production check against a server you know is the new one:

1. Start `next start` as a background task the session owns (Claude Code's Bash `run_in_background`), on a port nothing else uses, not in a shell line ending in `&`.
2. Read its output for its `Ready` line, and for no `EADDRINUSE`, before testing.
3. Confirm the server answering is the new build: a route only the new build has answers 200 (`curl -s -o /dev/null -w '%{http_code}'`).
4. Stop it with the task tool (TaskStop) when the check is done. Never leave a `next start` running after a check.

If a port is taken by a server the session can't stop, use another port rather than reading scores off the old one. Here, stopping the old process was refused, so the new build went on 3198. Every page then scored 100, and the new routes answered 200.

## Why This Matters

The old server's answers look like real findings. A 404 on a new route reads as a routing bug, and a lower Lighthouse score reads as a regression. Both send the work into debugging code that's fine. The same check had found one real 404 that day ([a prerendered page whose slug starts with a digit answered 404 under next start](../runtime-errors/a-prerendered-page-whose-slug-starts-with-a-digit-answers-404-under-next-start.md)), so a stale server can mix false failures in with true ones.

## When to Apply

Any `next start` check, in any app here, and most of all when a session runs several checks over hours. The dev server has a counterpart: [a new page 500s in next dev with a stale content list](a-new-page-500s-in-next-dev-with-a-stale-content-list.md).
