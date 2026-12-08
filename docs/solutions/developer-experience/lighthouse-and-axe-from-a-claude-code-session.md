---
title: Lighthouse and axe can audit an app from a Claude Code session, but Chromium has to run outside the sandbox
date: 2026-12-07
category: developer-experience
module: "Any app audited from a Claude Code session; first used on apps/mood-check-in"
problem_type: developer_experience
component: tooling
severity: low
applies_when:
  - "Auditing an app's accessibility, best practices, SEO or performance from a Claude Code session"
  - "The lighthouse CLI fails with mktemp: mkdtemp failed on /var/folders/...: Operation not permitted"
  - "chrome-launcher reports waiting for dynamic debugging port, or ECONNREFUSED on a port from an earlier run"
root_cause: missing_permission
resolution_type: workflow_improvement
retire_when: "Chromium starts inside Claude Code's sandbox: run the script below without dangerouslyDisableSandbox and check that chrome-err.log in its profile folder has no MachPortRendezvousServer error"
tags: [lighthouse, axe-core, accessibility, audit, sandbox, chromium, claude-code, vite]
---

# Lighthouse and axe can audit an app from a Claude Code session, but Chromium has to run outside the sandbox

## Context

On 2026-12-07 the mood check-in got an accessibility, Lighthouse and consistency audit before it was shared (hectarek/hector-mono, `apps/mood-check-in/docs/round-two-plan.md`, P4.3). Nothing had to be installed: the repo's `node_modules` already holds Lighthouse and axe-core as transitive dependencies, and Playwright keeps a headless Chromium in its cache.

- Lighthouse: `node_modules/.bun/lighthouse@13.6.0+*/node_modules/lighthouse`, with its chrome-launcher beside it in the same `node_modules`.
- axe-core: `node_modules/.bun/axe-core@4.14.0/node_modules/axe-core/axe.min.js`.
- Chromium: `~/Library/Caches/ms-playwright/chromium_headless_shell-<n>/chrome-headless-shell-mac-arm64/chrome-headless-shell`; the number changes with Playwright's version, so `ls` the folder first.

Getting Lighthouse to run took three tries:

1. The CLI failed before Chrome started: chrome-launcher runs `mktemp -d -t lighthouse.XXXXXXX`, which writes to `/var/folders/...`, and the sandbox refused it ("Operation not permitted").
2. Calling Lighthouse's API with chrome-launcher's `userDataDir` set under `$TMPDIR` skipped that `mktemp`, but Chromium itself died. Its `chrome-err.log` in the profile folder said `FATAL ... mach_port_rendezvous_mac.cc ... bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer: Permission denied (1100)`, and chrome-launcher reported "waiting for dynamic debugging port". The sandbox blocks the Mach port Chromium checks in at startup, so no flag gets it running inside.
3. Run outside the sandbox, it worked once; the next run failed with `ECONNREFUSED` on the first run's port. The reused profile kept a stale `DevToolsActivePort` file, and chrome-launcher read the old port from it. Deleting the profile folder before each run fixed it.

## Guidance

**Lighthouse:** a small script that calls the API with a profile folder you control, run as one command outside the sandbox (`dangerouslyDisableSandbox: true`). It launches Playwright's headless shell, not the user's Chrome, against localhost:

```js
// lh.mjs, in the scratchpad: node lh.mjs <url> <categories> <out.json>
import lighthouse from "<repo>/node_modules/.bun/lighthouse@13.6.0+<hash>/node_modules/lighthouse/core/index.js";
import * as chromeLauncher from "<repo>/node_modules/.bun/lighthouse@13.6.0+<hash>/node_modules/chrome-launcher/dist/index.js";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const [url, categories, out] = process.argv.slice(2);
const userDataDir = `${process.env.TMPDIR}/lh-profile`;
rmSync(userDataDir, { recursive: true, force: true }); // a stale DevToolsActivePort sends chrome-launcher to a dead port
mkdirSync(userDataDir, { recursive: true });
const chrome = await chromeLauncher.launch({
  chromePath: `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-<n>/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
  chromeFlags: ["--headless=new", "--no-first-run"],
  userDataDir, // set, so chrome-launcher doesn't mktemp under /var/folders
});
try {
  const result = await lighthouse(url, { port: chrome.port, output: "json", onlyCategories: categories.split(",") });
  writeFileSync(out, result.report);
  for (const [key, category] of Object.entries(result.lhr.categories)) console.log(key, Math.round(category.score * 100));
} finally {
  await chrome.kill();
}
```

**axe:** no Chromium of its own needed. In a page the Vite dev server serves, load axe through Vite's `/@fs/` route with the browser pane's JavaScript tool, then run it in each state worth checking (a dialog open, a selection made):

```js
await new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = "/@fs/<repo>/node_modules/.bun/axe-core@4.14.0/node_modules/axe-core/axe.min.js";
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});
(await axe.run(document)).violations.map((v) => `${v.id} (${v.nodes.length})`);
```

**What each catches:**

- axe ran its full rule set and flagged the picks bar for sitting outside any landmark (`region`). Lighthouse's accessibility score was 100 all the same, since it scores only a subset of axe's rules. Run both.
- Against the dev server, Lighthouse's accessibility, best-practices and SEO results hold. It found a missing `robots.txt`: the dev server answers `/robots.txt` with `index.html`, which fails as an invalid file.
- The dev server's performance score means nothing, because Vite serves unbundled modules. Measure performance on a production build or the PR's Vercel preview.

## Why This Matters

Without these steps, the audit looks impossible from a session: the CLI dies on a temp folder, then Chromium dies with a cryptic Mach port error, and a retry fails again on a stale port. Each looks like a different bug. The tools are already in `node_modules`, so the fix is in how they're launched, not in installing anything.

## When to Apply

- Before sharing or launching an app, or after a change to its colors, landmarks or controls.
- Any session that needs a real browser outside the browser pane: Chromium can't start inside the sandbox.

## Examples

The mood check-in's audit, 2026-12-07: axe found one `region` violation in every state; Lighthouse scored accessibility 100, best practices 100 and SEO 91. After the fixes (a labeled section for the picks bar, `apps/mood-check-in/public/robots.txt`), axe found nothing on the printed meter, the 8 × 8, three picks or the open dialog, and Lighthouse scored 100, 100 and 100.

## Related

- [promptfoo's telemetry switch still sends one event per run](promptfoo-telemetry-switch-still-sends-an-event.md): another tool whose behavior only showed up inside the sandbox.
