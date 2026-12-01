---
title: A custom child of a recharts 3 chart draws under its bars and lines unless it's on a ZIndexLayer
date: 2026-12-01
category: ui-bugs
module: "apps/personal-finance (app/_components/calculator/series-chart.tsx), and any app drawing its own pieces inside a recharts 3 chart"
problem_type: ui_bug
component: frontend
symptoms:
  - "A tooltip drawn as a custom child after the Bar and Line elements shows with bars and a line across its text"
  - "A shaded band meant to sit behind a bar can't be placed between the grid and the bars by JSX order"
root_cause: wrong_api
resolution_type: code_fix
severity: low
framework_version: "recharts 3.11.0"
related_components: [charts]
tags: [recharts, z-index, zindexlayer, svg, tooltip, custom-component, useplotarea]
---

# A custom child of a recharts 3 chart draws under its bars and lines unless it's on a ZIndexLayer

## Problem

recharts 3 lets a chart take any component as a child and read the chart from inside it with hooks (`usePlotArea`, `useYAxisScale`). But it draws its own pieces on numbered layers, so a custom child's place in the JSX doesn't decide what it covers: written after the `<Bar>` and `<Line>` elements, it still drew underneath them.

## Symptoms

`apps/personal-finance`'s year-by-year chart (`apps/personal-finance/app/_components/calculator/series-chart.tsx`) draws three pieces of its own inside a `ComposedChart`: a shaded band behind the year a reader picked, larger points on that year's lines, and, on a laptop, a tooltip with the year's numbers. On `next dev` at 1280px wide, the tooltip, the last child in the JSX, showed with the bars and the balance line drawn across its text.

## What Didn't Work

Moving the custom children later in the JSX. The order of children sets nothing once recharts has put its bars and lines on their own layers.

## Solution

recharts exports its layer order (`DefaultZIndexes`, in the recharts package's `types/zIndex/DefaultZIndexes.d.ts`: grid -100, bar background -50, area 100, cursor rectangle 200, bar 300, line 400, axis 500, scatter 600, active bar 1000) and a `ZIndexLayer` to put any child on a layer of its own. Each custom piece now returns its SVG inside one:

```tsx
import { ZIndexLayer } from "recharts";

// The picked year's band: behind the bars (300), in front of the grid.
<ZIndexLayer zIndex={250}>
  <rect x={x + slot * active} y={y} width={slot} height={height} … />
</ZIndexLayer>

// The picked year's points: in front of the lines (400).
<ZIndexLayer zIndex={450}>{/* circles */}</ZIndexLayer>

// The tooltip: in front of everything.
<ZIndexLayer zIndex={2000}>
  <foreignObject x={x} y={area.y} width={248} height={area.height}>…</foreignObject>
</ZIndexLayer>
```

After that the tooltip drew on top and the band behind its bar.

The tooltip is a `foreignObject` inside the chart rather than an HTML overlay beside it: its position comes straight from `usePlotArea`, and the app's design lint refuses an inline `style` to place an overlay.

## Why This Works

A `ZIndexLayer` sends its children to the layer for its number, drawn in order with recharts' own, so the number, not the JSX order, sets what a custom piece covers.

## Prevention

Give every custom piece drawn inside a recharts 3 chart an explicit `ZIndexLayer`, choosing its number against `DefaultZIndexes`: between 200 and 300 for something behind the bars, above 400 for something over the lines, well above 1000 for an overlay.
