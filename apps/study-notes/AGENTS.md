# AGENTS.md — study-notes

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers study-notes-specific context.

## Overview

Study guides and practice quizzes written while taking online courses, shared with others taking the same course. The home page lists each course and its sections; each guide or quiz is a self-contained HTML page served exactly as written. No accounts, database, search or analytics. A quiz keeps its last score in the browser's `localStorage`, nothing more.

The first course is the AWS Certified Cloud Practitioner course. Lecture and slide numbers in its pages refer to that course, which is fine; its slides, code and course outline are the instructor's and never go in, and neither does text copied from them.

## Where the pages come from

Each page is written and reviewed outside this repo, and only the approved page is copied here. **The original is the one outside the repo**: to fix a page, fix the original and copy it again; don't edit the copy here on its own, or the two drift apart.

Pages are written ready to publish, so the copy is exact:

- Links between a section's pages go to the file next door (`quiz.html`, `guide.html#models`), never to another site's copy. A test on several sections links to their guides (`../04-iam/guide.html#who`).
- Nothing personal to the author.
- System fonts only, no web fonts (the security policy blocks them anyway).
- A quiz saves its score under a key of its own, such as `aws-cert-s04-quiz`.
- The page passes Biome: it lints the CSS and script inside HTML files too (see Lint below).

## Adding a section or a course

1. Copy the approved files into `public/<course-slug>/<NN-section-slug>/`, named `guide.html` and `quiz.html`. A test on several sections is `test.html` in a folder of its own, such as `test-1-foundations/`.
2. Add or update the section's entry in `src/resources.ts`: its `folder` and its `materials`. A section with no materials is listed with no folder. A test goes after the last section it covers, with no `number`.
3. A new course is a new folder under `public/` and a new entry in `courses`.
4. Run `bun test`. If a page has an inline `<script>`, the test prints its `'sha256-…'` hash when `vercel.json`'s `script-src` lacks it: add that value to the policy. Changing a script's text changes its hash, so a re-copied quiz may need it too.
5. Run the checks below and open a PR.

`tests/resources.test.ts` fails when a listed page has no file, a file in `public/` isn't listed, sections are out of order, a page links to claude.ai or loads a file from another site, a link between pages leads nowhere, two quizzes share a score key, or an inline script's hash is missing from the policy.

## Stack

- React 19 on plain Vite through `@vitejs/plugin-react`, one page (`src/app.tsx`), no router. `vite build` writes `dist/`; Vite copies `public/` into it untouched.
- Tailwind v4 through `@tailwindcss/vite`, with `@repo/ui`'s theme and components (`src/styles.css` is its one import). `src/main.tsx` sets the `dark` class from the device's setting, since the guides and quizzes follow it too; there's no `ThemeProvider`.

## Security headers

`vercel.json` sends a strict content security policy, adapted from mood-check-in's: `default-src 'none'`, the site's own files only, `connect-src 'none'`. Two differences, for the static pages: `style-src` allows `'unsafe-inline'` (each page carries its own `<style>`, and the guide's SVG a `style` attribute), and `script-src` lists each inline script by its SHA-256 hash rather than allowing inline scripts in general.

`vite preview` ignores `vercel.json`. To test the policy, build and serve `dist/` with the file's headers (a few lines of `Bun.serve`; drop `upgrade-insecure-requests` for plain http on localhost), then use the pages in the browser pane and check the console for violations.

## Lint

Biome checks `.html` files, including the CSS and JavaScript inside them, and `bun check` runs it with `--write --error-on-warnings`. The rules that caught the first pages: `noImportantStyles`, `noDescendingSpecificity` (a `button:focus-visible` rule before the plain `button` rule) and `useIterableCallbackReturn` (an arrow without braces passed to `forEach`). Fix the page, here and in the original; never loosen a rule. Oxlint and the dead-code check don't read HTML.

## Commands

```bash
bun run dev --filter=study-notes        # http://localhost:3106
bun run build --filter=study-notes
cd apps/study-notes && bun test
```

## Before Finishing Any Change

```bash
bun check --filter=study-notes && bun ts --filter=study-notes && bun run test --filter=study-notes
bun run dead-code
```
