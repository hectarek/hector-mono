# AGENTS.md — auth-lab

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers auth-lab-specific context.

## Overview

A local app for learning auth: step through real flows, then break them. It isn't a product, isn't deployed, and has no Vercel project. The plan of record, with what's built and what's next, is [docs/plan.md](docs/plan.md). The [README](README.md) says how a lesson works and which server is on which port.

## Comments are notes here

This app is an exception to the root rule on sparse comments (Hector, 2026-12-28). The code is reading material, so comments in `lab/` explain why a check exists, what attack it stops, and what production does differently. Keep them short and next to the line they explain. `src/`, the lesson pages, follows the root rule.

## Structure

```
lab/                 # runs in Bun: the example, and the runner that steps through it
  lessons/           # one file per lesson: its words and its steps side by side
  servers/           # Fieldnotes, Accounts, Notes API, and the plain pages for a real browser
  auth/              # passwords, sessions, permissions, keys, tokens
  world.ts           # all state, in memory, and `send` and `check`, which record what a step shows
  browser.ts         # a stand-in browser with a visible cookie jar
  lab.ts, api.ts     # the runner, and what the lesson pages call
src/                 # the lesson pages (React + Vite); they draw any lesson and know none by name
scripts/dev.ts       # starts every server and the pages in one process
tests/               # every flow, start to finish, without opening ports
```

## Rules

- **A flow is a list of steps** in `lab/lessons/`. A break is a flow with a `question`. Add its expected statuses to `tests/lessons.test.ts`: the step's text says what happened, and the test holds it to that.
- **Servers report what they decide** with `check(world, party, passed, question)`. Write it as a question whose answer is yes or no.
- **A deliberate mistake** is a `Mistake` in `world.ts`, sits next to the correct code, and says in a comment that it's wrong. A flow that turns one on also shows the correct code refusing the same thing.
- **No hand-written cryptography.** Web Crypto signs and hashes, and Bun hashes passwords. Token code is checked against `jose` in `tests/jwt.test.ts`.
- **Nothing secret in the repo.** Keys and shared secrets are made when a flow starts. The three passwords in `world.ts` belong to made-up people.
- **Check a protocol claim against its spec** before writing it, and link the section in the lesson's `sources`.
- **`lab/` type-only imports in `src/`.** The pages run in a browser, and `lab/` uses Bun.
- `readDefinition` (`lab/source.ts`) finds a step's code by name and stops at the first line that starts with `}`. A test checks that every step's code is found.

## Commands

```bash
bun run dev --filter=auth-lab     # http://localhost:3107; restarts when lab/ changes
cd apps/auth-lab && bun test
```

## Before Finishing Any Change

```bash
bun check --filter=auth-lab && bun ts --filter=auth-lab && bun run test --filter=auth-lab
bun run dead-code
```
