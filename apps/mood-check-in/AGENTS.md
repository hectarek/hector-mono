# AGENTS.md — mood-check-in

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers mood-check-in-specific context.

## Overview

Mood Right Now (moodrightnow.org; the folder and the Vercel project keep the name mood-check-in) is a public, anonymous mood check-in, after the printed mood meter: feeling words on a grid by energy (up) and pleasantness (right), in four colored quadrants. A visitor picks up to three, presses Check in, and shares the picks with the time: the system share sheet where the browser has one, Copy text, or Save picture.

It must stay anonymous (Hector's brief, 2026-12-06): no name or any other input about the person, no cookies, no storage, no analytics, and no request beyond loading the site. Fonts are self-hosted through Fontsource. Don't add any of those without his OK.

Work in progress runs from [docs/round-two-plan.md](docs/round-two-plan.md): phone panning, full-length axes, its own style system, and more feelings. Which words count as feelings, and how they're placed at every meter size, runs from [docs/feeling-words-plan.md](docs/feeling-words-plan.md). Read the Status block of the plan you're working from first. Feedback from people using the app is filed in `docs/feedback/`, one file per round, with nothing that identifies anyone.

## Stack

- React 19 on plain Vite through `@vitejs/plugin-react`: one static page, no router, no server. `index.html` loads `src/main.tsx`. `vite build` writes `dist/`.
- Tailwind v4 through `@tailwindcss/vite`. The app has its own style system, not `@repo/ui`'s (Hector, 2026-12-07; round-two plan, D5): `src/styles.css` imports Tailwind and the Geist font and holds every token, and the app depends on no shared UI package, so a change there doesn't rebuild it. Its one button is `src/components/button.tsx` (four looks, no `className`), and the check-in is a native `<dialog>`.
- The design lint still runs: `components.json` points `tailwind.css` at `src/styles.css`, so `no-raw-colors` and `no-unknown-classes` accept only the colors declared there (`--color-*` in its `@theme inline`). A new color is a token there first.
- Light only: no `ThemeProvider`.

## Architecture

Simple app: no DI, no layers.

```
index.html               page shell
src/
  main.tsx               createRoot(…).render(<App />)
  app.tsx                the state: picks, the notice, the check-in
  model/                 plain TypeScript, tested with bun test
    feelings.ts          the printed meter's words, both meters, and each word's quadrant and strength
    more-feelings.ts     the fuller meter's words, 8 x 8 per quadrant, copied from the word-placement experiment
    picks.ts             togglePick: at most three
    check-in.ts          the shared text, the time and the picture's file name
  card.ts                draws the check-in on a canvas (the preview) and returns its PNG
  share.ts               share sheet, clipboard, download
  styles.css             the app's tokens and the meter's colors
  components/            meter (the frame that pans), axes, picks tray, check-in and About dialogs, button
art/                     the link-preview picture's and home-screen icon's sources (see Link previews)
vercel.json              security headers, and the old vercel.app address's redirect (see Security headers)
tests/model/             one test file per model file
```

## The word list

There are two meters. The printed one, 5 x 5 per quadrant, is the default; "Need more feelings?" (top right) swaps in a fuller one, 8 x 8 per quadrant, and picks stay either way. The fuller one's words and their places come from `evals/experiments/mood-check-in/word-placement` ([docs/feeling-words-plan.md](docs/feeling-words-plan.md)): `src/model/more-feelings.ts` is a copy of the "8x8" in that experiment's frozen `layouts.json`, so change the experiment, freeze again and copy the layout rather than editing the file. Every printed word is in the fuller meter where its printed cell scales to, in the printed order, and the other 156 go between them by six raters' average ratings; `tests/model/feelings.test.ts` holds both rules. The experiment's `excluded.json` lists the words kept off and why (Fine and Okay among them). A new word's quadrant and neighborhood are deliberate; its exact cell isn't, so don't read meaning into one cell's difference. The app gives each meter its own `key` on `<Meter>`, so switching mounts a new frame that opens centered. The fuller meter's tiles keep the phone's small text at every width, since 16 columns leave them narrow even on a desktop. The shared picture draws the printed meter when every pick is on it and the fuller one otherwise (`meterFor`).

`src/model/feelings.ts` holds the printed meter's words, one list of rows per quadrant, the most energy first, each row from the least pleasant word to the most. Add a whole row or column at a time: side-by-side quadrants keep the same row count and stacked ones the same column count, or `tests/model/feelings.test.ts` fails. A word's color strength (1 next to the center, 5 in the corner) follows from its position.

A tile is never narrower than 4rem (64px), so a word longer than about eight letters marks its syllables with `·` ("Dis·ap·point·ed"). The tile gets soft hyphens there and breaks onto two lines only when it has to; the shared text and ids drop the marks. Don't rely on `hyphens: auto` alone: the desktop app's browser pane hyphenated nothing with it, and `overflow-wrap: anywhere` as a fallback split even nine-letter words mid-syllable ([lesson](../../docs/solutions/ui-bugs/tight-tiles-need-soft-hyphens-not-hyphens-auto.md)).

## The meter pans

`meter.tsx` puts the whole meter in one frame at every width. Tiles have a minimum width (`min-w-16`) and the quadrants can't shrink below their tiles, so the meter has a minimum width; on a narrower screen the frame (`overflow-auto`) scrolls both ways, and the page itself doesn't scroll (`h-dvh` on the root). The frame opens centered on the point where the quadrants meet. The axes (`axes.tsx`) run the meter's full height and width, as on the printed meter, and are `sticky` to the frame's left and bottom edges; each label sits on a zero-size sticky anchor held at the frame's middle (`top-1/2 bottom-1/2`, `left-1/2 right-1/2`), so both labels stay in view wherever the meter is panned. The frame's scroll padding keeps a tile that keyboard focus scrolls to clear of them. The frame is a flex column and the meter has auto margins, so a meter shorter than its frame (a tall screen) sits in its middle and a taller one starts at the top and scrolls. A "Skip to check in" link, shown on focus, jumps keyboard users past the meter's buttons to the picks bar (`#check-in`, a labeled section). There is no per-quadrant view on phones (Hector, 2026-12-07: people should scroll around the whole list).

## Colors

All color lives in `src/styles.css`. The meter's colors are reached through attributes, never classes: `data-quadrant` on a quadrant or chip, `data-strength` on a tile (`aria-pressed="true"` makes it the solid pick), `data-chip` on a pick in the picks bar (the quadrant's step 2 with ink text). Its header lists them and the contrast ratios. Every tile's text is the ink and every picked tile's is white (Hector, 2026-12-07): step 5 of red, blue and green is the deepest each hue gets with the ink at 4.5:1 or more, so a deeper tile needs a new text rule first. `card.ts` reads the same custom properties from `<html>`, so the picture follows the theme.

## On a phone

Every phone pixel of height goes to the meter (Hector, 2026-12-07). The heading balances its lines (`text-balance`), two at 375px and three at 320px. The "More feelings" button (its `compact` look) and the About button (an info icon, its `icon` look) share the title's row, and the picks bar's two buttons split its width. The three picks stay on one row: chips are 12px on a phone, each tinted with its quadrant's color and a gray × before the word (Hector, 2026-12-08), so any three words fit at 375px. The three longest, Overstimulated, Uncomfortable and Accomplished, are 86, 84 and 79px, plus 28px each for padding, × and border (341 of the row's 343px). Narrower than that, a long word ends in "…" rather than wrapping. Tiles are at least 76px wide on a phone, where only 9 of the 256 words take two lines; from md they're 64px, so the 8 × 8 fits a 1280px screen.

## The About note

`about-dialog.tsx` is the site's About and privacy note, opened by the info button beside More feelings (Hector, 2026-12-07: a note rather than terms of service): what the site does, that it keeps nothing and its host sees IP addresses, that it isn't medical care (with the 988 Lifeline), and credit to RULER's mood meter. Its privacy sentence has to stay true: anything that adds a cookie, storage or a request changes it, and the content security policy (see Security headers) blocks a request to anywhere else. Shared and copied check-ins end with the site's address (`checkInText`'s `site`), so whoever gets one can open it.

## Link previews

`index.html` carries Open Graph and Twitter tags. Their full URLs come from `%SITE_URL%`, which `vite.config.ts` fills in at build time from Vercel's `VERCEL_PROJECT_PRODUCTION_URL`: the shortest custom production domain, else the vercel.app one, so a new domain takes over on the next deployment. The main address is the bare moodrightnow.org, with www redirecting to it (round-two plan, D21), because the shared picture prints `location.host` and the shared text `location.origin`. The picture is `public/link-preview.png` (1200 × 630), and the home-screen icon `public/apple-touch-icon.png` (180 × 180). Both are rendered from `art/link-preview.html` and `art/touch-icon.html` with Playwright's headless Chromium, which has to run outside Claude Code's sandbox ([lesson](../../docs/solutions/developer-experience/lighthouse-and-axe-from-a-claude-code-session.md)). From this folder:

```bash
CH=~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell
$CH --headless --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=2000 --screenshot=$PWD/public/link-preview.png "file://$PWD/art/link-preview.html"
$CH --headless --hide-scrollbars --force-device-scale-factor=1 --window-size=180,180 --virtual-time-budget=1000 --screenshot=$PWD/public/apple-touch-icon.png "file://$PWD/art/touch-icon.html"
```

## Security headers

`vercel.json` sends every response a content security policy and the usual hardening headers (Hector, 2026-12-07; round-two plan, D22). The policy starts from `default-src 'none'` and allows only the site's own scripts, styles, fonts and manifest, plus `data:` and `blob:` images; `connect-src` is `'none'`. That works because `vite build` writes no inline script or style and Fontsource's fonts are files in `dist/assets`. React's `style` props are set through the DOM, which the policy allows. A new script, style, font or image from anywhere else, or an inline `<script>` or `style` attribute in `index.html`, needs the policy changed first, and probably the About note too. Vercel's preview toolbar loads a script from vercel.live, so the policy blocks it on preview deployments; production has none.

The same file redirects the old address, mood-check-in-peach.vercel.app, to moodrightnow.org. Vercel already sends `Strict-Transport-Security`.

`vite preview` ignores `vercel.json`, so to test a change to the policy, build, serve `dist/` with the file's headers (a few lines of `Bun.serve` that read `vercel.json`), use the page in the browser pane, and listen for `securitypolicyviolation` events.

## The check-in dialog

`check-in-dialog.tsx` is a native `<dialog>` opened with `showModal()`, which puts it above the page, moves focus in, closes it on Escape and gives focus back on close. A tap outside the panel lands on a full-screen button behind the panel (`tabIndex={-1}`, `aria-hidden`) that closes it. `closedby="any"` would do that with no button, but Safari doesn't support it (December 2026), and a click handler on the `<dialog>` itself fails Biome's `useKeyWithClickEvents`.

## The preview is a canvas

The check-in dialog draws the card into a `<canvas role="img">` and shares that canvas's PNG. It isn't an `<img>`: the shared Biome config turns on Next.js's rules for every package, and `noImgElement` refuses `<img>` here too (see docs/lint-and-dead-code.md).

## Checking it in a browser

Claude's browser pane refuses clipboard writes (`NotAllowedError`) and has no `navigator.share`, so Copy text shows its fallback message there and Share doesn't appear. Check both on a phone. Save picture downloads a file, so leave it out of automated runs.

## Commands

```bash
bun run dev --filter=mood-check-in      # http://localhost:3105
bun run build --filter=mood-check-in
cd apps/mood-check-in && bun test
```

## Before Finishing Any Change

```bash
bun check --filter=mood-check-in && bun ts --filter=mood-check-in && bun run test --filter=mood-check-in
bun run dead-code
```
