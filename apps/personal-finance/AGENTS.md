# AGENTS.md — personal-finance

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers personal-finance-specific context.

## Overview

A free site Hector texts to people about personal finance: short pages, one idea each, grouped into topics, with his intro talk as the Start here walkthrough and calculators people can try. Readers have no money background and open one link on a phone. Nothing is saved or sent; everything runs in the browser. No backend, no auth, no database.

The plan of record is [docs/build-plan.md](docs/build-plan.md): requirements (R), decisions (D), key technical decisions (KTD), Hector's open calls (H) and units (U). Read its Status first.

## Stack

- Next.js 16, React 19, Tailwind CSS v4, `@repo/ui`
- Fully static: Cache Components with `ensureStatic = "navigation"` on the root layout, so the build fails if any listed page would render per request (KTD1). A path that isn't listed, such as a mistyped topic or step, still renders on request, to the not-found page: `dynamicParams` isn't available under Cache Components. `app/favicon.ico` is a file, so the browser's own `/favicon.ico` request no longer reaches `[topic]`. The portfolio has the same setup, but its components can't be copied as they are: it is the only app with `shadcn/no-arbitrary-values` off.
- The look is **Stickers**, from the "Personal Finance" Claude Design System (private; its link is in Hector's tracker), as the theme `packages/ui/src/styles/themes/personal-finance.css` (`data-theme="personal-finance"` on `<html>`). Nunito is `--font-sans` and Baloo 2 (800) `--font-heading`. Light only: no `ThemeProvider`, and no dark theme is planned (Hector, 2026-11-29).

## Architecture

Simple app: no DI, no use cases, no domain error classes.

```
app/
  layout.tsx           shell: <title>, skip link, header, footer, analytics
  page.tsx             home: Start here and the topic tiles
  [topic]/             one route for every topic, from src/content/topics.ts
  compound-growth/     the growth calculator: page.tsx and growth-calculator.tsx (client)
  mortgage/            the mortgage calculator: mortgage-form.ts (pure: rules, units, the shared link), mortgage-calculator.tsx (client), mortgage-results.tsx
  rent-or-buy/         rent or buy, from NerdWallet's calculator: rent-or-buy-form.ts (pure), rent-or-buy-calculator.tsx (client), rent-or-buy-results.tsx
  start/               the walkthrough: /start is the first step, [step]/ the rest (KTD11)
  words/               the glossary, A to Z, with a button per topic (word-list.tsx, client); each word lists its topics in src/content/words.ts
  resources/           the outside resources
  terms/, privacy/     the legal pages, drawn by _components/legal-page.tsx
  _components/         page-title, site-header, site-footer, band, sticker, topic-tile, resource-item, explainer
    calculator/        the parts every calculator shares: layout, field rows, headline, parts, chart, readout and table; the
                       dollars-or-percent conversion (amount-unit.ts), ChoiceSwitch, readExample
    walkthrough/       step-view, step-shell (keys, swipes, focus), diagrams, growth-example
src/
  site.ts              SITE_NAME, SITE_URL, PREVIEW_VERSION
  seo.ts               pageMetadata, and metadataForPage(slug) from the content list
  content/             topics, pages, resources, words, steps: the lists the site is built from (KTD2);
                       look.ts: the field and sticker a page, topic or step is drawn with
  lib/swipe.ts         the swipe and arrow-key rules, pure and tested
  finance/             the money math, plain TypeScript with no React (KTD7)
docs/
  build-plan.md        the plan of record
  finance-math.md      worked examples, with sources, that tests/finance asserts
  preview-card.html    the link-preview template
  site-icon.html       the site-icon template
scripts/render-previews.ts   draws public/previews/<slug>-<PREVIEW_VERSION>.png, app/favicon.ico and app/apple-icon.png
tests/                 bun test; tests/screens/*.test.tsx run with bun run test:screens
```

## Patterns

- Every page exports `metadata = pageMetadata({ title, description, path })`. It sets no `title`: the shell's `PageTitle` renders the only `<title>`, so Next's route announcer speaks the page that's showing (KTD11). Each page names its own preview image, because a page that sets `openGraph` drops the inherited one.
- `<SiteAnalytics />` (Vercel's `<Analytics />`) renders only when `VERCEL_ENV` is set, and its `beforeSend` cuts every counted URL back to its path (`src/lib/counted-url.ts`, tested), so a shared calculator link's numbers never reach Vercel. `turbo.json` lists `VERCEL_ENV`, since Turbo withholds variables a build isn't told about (KTD14).
- Body text is 18px (`text-lg` on `<body>`), and tap targets are at least 44px (`min-h-11`) (R21, R22).
- The look's own pieces are data attributes the theme styles, never app classes (the design lint reports a class only this app defines): `data-field="mint|gold|deep|green|sage|kraft|ink"` (a field of colour and the text that reads on it), `data-raised` and `data-raised="lg"` (the hard ink shadow; a raised link sinks into it while pressed), `data-sticker`, `data-lean` (an amount label's tilt), `data-pill`, `data-type="<style>"` (the design system's display type: `site-title`, `page-title`, `page-title-sm`, `section-title`, `tile-title`, `start-title`, `amount-hero`, `amount-lg`, `amount-md`) and `data-sheet` (the page column). The theme's header lists them. Everything else is ordinary Tailwind with theme tokens; cards and wells are `rounded-xl` (22.4px, the scale's nearest to the design's 24).
- Every page opens with a `Band` in its look: `topic.look`, `page.look`, `step.look`, or `HOME_LOOK` (`src/content/look.ts`). A topic's field and sticker go together everywhere it shows: its tile, its band and its link preview. Non-topic pages (words, resources, not found) are kraft with no sticker. Everything after the band sits on the cream sheet, in one column with `px-6`.
- Stickers are `<Sticker name width lean>`, inline SVG with every colour a `--pf-*` variable, so a jar can show any fill level and the art follows the theme. Their 7px cream edge is the same shapes stroked 14px with `vector-effect: non-scaling-stroke`, so it stays 7px at any size; the drop and the tilt come from the theme. A sticker sits only on a field of colour, at least 48px wide. `TileSticker` sizes one for a tile.
- A walkthrough step's growth example is two jars on gold, sized by area to what went in and what it grew to (the smaller never under 48px), with the amounts on cream labels. Its sentence is then only announced (`ResultSentence shown={false}`); while the field is wrong the sentence shows the fix and the labels hide their numbers.
- Every calculator is a `CalculatorLayout` (R27, KTD17, U15), the layout Hector approved on 2026-12-01 from the design canvas's "Calculator layout" page; keep its density in every change (Hector: "keep this level of density"). It takes the sentence (`message`, `spoken`), `caption` (`ChartCaption`: title and key), `chart` (`ResultChart`), `answerTop` (on a phone, before the fields: mortgage's month split, rent or buy's break-even), `answer` (after the fields on a phone: stats and the estimate note), `fields` (`FieldGroup`s) and children (the calculator's `Explainer`s). On a phone, one column: the sentence and the chart stick under the header (`top-14`) while the fields scroll beneath. From 1024px (`lg`) the page is wider (`data-wide`: the theme widens every `data-column`, the sheet, header and footer, to 80rem), the chart runs across the top, and the fields sit beside the answer, which sticks. The sentence is drawn twice, once for each width, both `aria-hidden`; the one announcer in the panel speaks it. The page sheet uses `overflow: clip`, not `hidden`, so a sticky part isn't trapped inside it.
- A field is a `MoneyField` row in a `FieldGroup` (a titled well, rows divided by lines): label and info button, then the input, on one line; a slider, the $/% switch or quick picks go under the line on a phone and in the middle of it from 1024px. Sliders only on the main fields. The field's range, example, source and hint sit behind its info button (`FieldInfo`: a popover that opens on hover and on a tap), and an `sr-only` copy is the input's description. A row that isn't a typed field (first payment, today's dollars, a choice) is a `FieldRow`. The privacy promise (R25) is a visible line at the top of the first group. `UNIT_OPTIONS` shows $ and %, with "Dollars" and "Percent" as their spoken names.
- Tables and explanations sit in an `Explainer`: a native `<details>`, closed at first, its title an `h2` in the summary, with an optional teaser (what paying every two weeks saves). Native, so it opens before the page's code loads (R18).
- `MoneyField`'s `slider` prop adds a slider over the values most people try (the field still takes its whole range). The shared Slider draws a thumb per value and two for a lone number, so the field passes `value={[n]}`. Its range input is named "Slide to set <label>", so the field's own label stays unique.
- A chart's y-axis holds a round ceiling (`src/lib/chart-ceiling.ts`) and steps up only when the data outgrows it, so putting in more makes the line visibly climb instead of the axis rescaling to the same shape.
- The mortgage page is our own version of mortgagecalculator.org's main calculator, every feature but live rates (U6). Its math is `src/finance/mortgage.ts`, in cents like a lender's schedule; its form logic is `app/mortgage/mortgage-form.ts`, pure and unit-tested. The down payment and tax switch between dollars and a percent of the price and keep the same amount. Share writes the fields into the link's `#hash` only when tapped (R25 as changed): a hash never reaches a server, and reading it in an effect keeps the page static. A link with a broken value opens on that field's fix, never a wrong number. PMI ends on its own at 78% of the price on the original schedule, or at the midpoint, and `pmiAskAfter` is the payment from which the borrower can ask to drop it (80%); these are conventional-loan rules, and the page says FHA differs. "Everything you'd pay" counts the cash at closing, while the split bar shows only the payments. Its chart is a bar a year, stacked: to the loan, interest, and the costs on top (`costsOnTop` names them from the ones there are: "Tax, insurance and PMI"), with "still owed" as a cased line on the right-hand scale (`yearCosts` counts a partial first or last year's months). The month's parts are a split bar (`MonthSplit`); a split bar's parts take their widths from `--share` (`data-share`), and a part that goes away is `data-stripes`.
- The rent-or-buy page is our own version of NerdWallet's Rent vs. Buy Calculator, whose rules were matched to the dollar against its page on 2026-11-29 (U7, KTD10). Its math is `src/finance/rent-or-buy.ts`, which takes the loan from `mortgage.ts` so one house costs the same on both pages; `tests/finance/rent-or-buy.test.ts` asserts NerdWallet's published figures where the rules agree, and the page's own worked example (`docs/finance-math.md`, Examples 15 and 16). It departs from NerdWallet's in four places, listed on the page and in KTD10's rule 6 (the fourth includes the home-sale exclusion's 2-year rule: a 1-year stay gets no exclusion, and its gain is taxed at the bracket); two of them (the standard deduction, tax on the gain) change the answer, and "Other deductions you'd list" at the standard deduction or more gives NerdWallet's. The sentence is the first sentence only, so the sticky panel stays as short as `/mortgage`'s (KTD17); the break-even sentence is the answer's top part and is announced with the headline (`spoken`). It names every run of stays where buying costs less (`cheaperToBuy`): the totals can cross back, so "only 7 to 20 years" is a real answer, not just "N years or longer". Its chart is the average month for every stay (`averageMonth`, which the chart's table uses too), as two lines with a point a stay (renting dotted), with the stay marked and, when it's another stay, where buying first costs less (`marks` on `ResultChart`; the two words sit on opposite sides). A home that returns more than it cost makes buying's average month negative, so the shared chart drops its floor below zero, with an ink line at zero, only when a value is negative. The assumptions sit in a closed `<details>` that opens by itself when one of its fields is wrong.
- The growth chart is a bar a year: what's been put in (gold) under what it earned (green); a year worth less than what went in, in today's dollars, shows what inflation took on top in kraft, so the bar still reaches what was put in.
- `ResultChart` (U16) draws `series` of `kind` `bar` (stacked) or `line` (a point a year; `dotted`, `cased`, or `right` for a scale of its own, whose ticks `alignedTicks` puts on the left scale's gridlines). A reader picks a year by pointer, tap or keyboard: `readout(index)` gives that year's numbers, shown in a tooltip beside the year from 1024px and in a strip under the chart below that (with Close), and spoken as the `aria-valuetext` of an `sr-only` range input over the years, the chart's one focus stop; Escape puts them away. The chart's wrapper is a `<fieldset>` (Biome's `useSemanticElements`) and its mousedown is cancelled, so a press doesn't focus recharts' layers. The shade, the picked points and the tooltip are drawn inside recharts from `usePlotArea`, on `ZIndexLayer`s (250, 450, 2000): recharts draws a custom child under its bars (300) and lines (400) otherwise. Below 1024px the theme hides the lines' points.
- Adding a page: an entry in `src/content/pages.ts` with its `look`, its folder under `app/` exporting `metadata = metadataForPage("<slug>")`, and its preview: `bun scripts/render-previews.ts` from this folder, outside the Claude Code sandbox (headless Chrome, which also loads Google Fonts for the card). Tests fail on a page without a folder or a preview, and on a leftover preview. The script fills `docs/preview-card.html` (drawn at 600x315, shot at twice that) with the page's field, its sticker rendered from the `Sticker` component, and its words; raise `PREVIEW_VERSION` whenever the template or a look changes. The script records what it drew each preview from in `scripts/previews-drawn.json`, and `tests/previews.test.ts` fails when a title, line or look has changed since: draw the previews again.
- Calculator fields are `<Input data-size="lg">` (the theme draws it 48px with 18px bold text, so an iPhone doesn't zoom), `type="text" inputMode="decimal" autoComplete="off"`, outside any form, in a `bg-muted` well. `src/finance/parse.ts`'s `checkField` gives each field its range and its fix message; a comma is a thousands separator in a dollar field and a decimal point in a percent field.
- The headline is drawn as visible copies that follow every keystroke, `aria-hidden`, and one screen-reader-only polite copy that settles 500ms after typing stops, so a screen reader hears it once. While a field is invalid, `CalculatorLayout` keeps the chart's, the answer's and the tables' height and hides their numbers (`invisible`).
- The walkthrough's steps are data in `src/content/steps.ts`, at most three blocks each. In a text block, `[[shown words|glossary-slug]]` marks a word's first use and renders as `<Word>`, a link to `/words#slug` that a tap turns into its definition once the page's code runs. A step slug is a link people may have been sent: never rename or reuse one, and start it with a letter (a slug starting with a digit answered 404 under `next start`; `tests/content/steps.test.ts` checks). A `reveal` block is a native `<details>`: a question to guess at, or a detail for the curious, with its answer behind a tap. Every step shares the walkthrough's preview (`pageMetadata`'s `preview: "start"`), and `/start` and `/start/<first slug>` both have `/start` as their canonical link.
- `StepShell` moves focus to the new step's heading on every step change except the first page a reader lands on. Its key listener lives in an effect, so the steps Next keeps mounted but hidden stop listening. Swipes are ignored when they start on a field, a button, a growth example or a word's definition (`data-swipe-ignore`), a scrolling table, or while the reader is zoomed in. The definition opens in a portal outside the step, but its touches still reach `StepShell` through React, so it carries the attribute too.
- Charts are `aria-hidden` (their wrapper), pass `accessibilityLayer={false}` (recharts 3.11 otherwise makes the SVG a focus stop) and `isAnimationActive={false}`, and have a captioned table behind an `Explainer`, their equivalent. recharts is pinned to exactly `3.11.0`, `@repo/ui`'s version. The chart loads after the fields (`next/dynamic`, `ssr: false`, in `chart-and-table.tsx`), and a chart that fails to load leaves a one-line note while the sentence, the answer and the tables stay: on 2026-11-28, `/compound-growth` loaded about 208 KB of compressed JavaScript before it and the chart's chunk about 90 KB after (KTD13; Brotli sizes of the chunks the prerendered HTML lists, and of the chunk that holds recharts).

## Gotchas

- recharts 3.11 draws nothing on the server: the static page shows an empty chart box until the code runs, with the sentence, the parts and the table already there.
- In happy-dom, Base UI keeps a slider's thumb `visibility: hidden` (it never measures the track), so `getByRole("slider")` misses it: find its `input[type="range"]` by `aria-label`.
- In happy-dom, recharts draws only once `getBoundingClientRect` is stubbed (`tests/screens/calculator.test.tsx`).
- `@repo/ui`'s Table and Label set 14px text, and `no-restyle` refuses a typography class on them, so calculators use plain `<table>` and `<label>` for 18px (R22). `min-h-11` on a shared Button passes `no-restyle` as a layout class; `text-lg` doesn't.
- Next keeps pages a reader visited in the DOM, hidden by React's Activity with an inline `display: none !important`, so a document-wide `:has()` sees them: the theme's wide-column rule matches only a `[data-wide]` outside such a subtree (checked 2026-12-01 by visiting `/mortgage`, then `/words`). It also means an `id` must be unique across pages, not only within one: prefix it with the page's or the topic's slug (`growth-how-it-works`, `` `${topic.slug}-go-further` ``). Otherwise an `aria-labelledby` can name a region by a hidden page's heading.
- An `id` inside an SVG (a `clipPath`, a gradient) repeats in the document once a reader visits two pages that draw it, for the same reason. The stickers use none: a jar's liquid is a path worked out for its level.
- After editing a shared component, `next dev` can keep serving a page's HTML from before the edit, and the browser reports a hydration mismatch at the changed element although the code is right: compare the server's HTML (`curl`) with the source, and restart the dev server.
- `bun ts` fails with TS6196 in `.next/dev/types/validator.ts` while a dev server has run: in dev, Next writes the route validator for the routes it has compiled, with imports nothing uses yet. Stop the server and delete `.next/dev` before typechecking. The build's own `.next/types` passes.
- Next refuses an `.ico` whose PNGs aren't RGBA ("The PNG is not in RGBA format"), and Chrome's screenshots are RGB, so `render-previews.ts` adds the alpha channel before it writes `app/favicon.ico`.
- Biome refuses `tabIndex` on the table's scroll region (`noNoninteractiveTabindex`), and doesn't see a Switch inside a `<label>` (`noLabelWithoutControl`): the switch sits beside its label, as Base UI's `nativeButton` with `htmlFor`.

## Commands

```bash
bun run dev --filter=personal-finance       # http://localhost:3104 through .claude/launch.json
bun run build --filter=personal-finance     # outside the Claude Code sandbox: next/font fetches Google Fonts
cd apps/personal-finance && bun test && bun run test:screens
```

## Before Finishing Any Change

```bash
bun check --filter=personal-finance && bun ts --filter=personal-finance && bun run test --filter=personal-finance
bun run dead-code
bun run build --filter=personal-finance     # every route static (○); CI doesn't build
```
