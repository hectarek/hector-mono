---
title: Biome lints the CSS and script inside any .html file in an app, public/ included
date: 2026-12-23
category: developer-experience
module: "Biome, for apps/study-notes and any app that serves static HTML pages"
problem_type: developer_experience
component: tooling
severity: low
applies_when:
  - "Copying self-contained HTML pages (inline <style> and <script>) into an app's public/ folder"
  - "Checking ahead of time whether a page will pass an app's lint script"
symptoms:
  - "`bun check --filter=study-notes` failed on two copied pages with noImportantStyles, noDescendingSpecificity and useIterableCallbackReturn"
  - "A pre-check with `biome lint --stdin-file-path=… < page.html` named no rule, which read as a clear"
root_cause: inadequate_documentation
resolution_type: code_fix
tags: [biome, html, lint, static-pages, css, csp]
---

# Biome lints the CSS and script inside any .html file in an app, public/ included

## Context

`apps/study-notes` serves guides and quizzes written elsewhere as self-contained HTML pages, copied into `apps/study-notes/public/` exactly as written. Every app's `lint` script runs `biome check --write --error-on-warnings` over the whole app folder. Biome 2.6 checks `.html` files too, and that includes the CSS in `<style>` and the JavaScript in an inline `<script>`, so the copied pages are held to the same rules as the app's own code.

A pre-check before building, `biome lint --stdin-file-path=public/aws/quiz.html < quiz.html` run from an app folder, printed the page back and "The contents aren't fixed" without naming a rule. That read as a clear. It wasn't one: only `bun check --filter=study-notes` on the real files listed the findings.

## Guidance

Check a page by putting it in place and running the app's own check (`bun check --filter=<app>`), not through stdin.

The rules the first pages tripped, and the fixes that kept their behavior:

| Rule | What tripped it | Fix |
| --- | --- | --- |
| `complexity/noImportantStyles` | `[hidden]{display:none!important}` | Drop `!important` when nothing overrides `display` on a hidden element |
| `style/noDescendingSpecificity` | `a:focus-visible,button:focus-visible,summary:focus-visible{…}` before the plain `button{…}` and `summary{…}` rules | Split the focus rule and put each part right after its element's plain rule. Moving the whole rule to the end only moved the conflict, below `.opts button:hover:enabled` |
| `suspicious/useIterableCallbackReturn` | `bs.forEach(b=>b.addEventListener(…))` | Give the arrow braces: `bs.forEach(b=>{b.addEventListener(…)})` |

Fix the page, never the rule (root `AGENTS.md`). When the page has an original kept outside the repo, make the same fix there, or the next copy brings the finding back.

Editing an inline script changes its SHA-256, and study-notes' security policy lists each inline script by hash. `apps/study-notes/tests/resources.test.ts` fails and prints the new `'sha256-…'` value to put in `vercel.json`.

Applies to any app that adds hand-written or exported HTML pages: Oxlint and the dead-code check don't read HTML, so Biome is the only check that sees them.
