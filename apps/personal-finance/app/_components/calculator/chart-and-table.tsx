"use client";

import { Button } from "@repo/ui/components/button";
import type { ChartConfig } from "@repo/ui/components/chart";
import dynamic from "next/dynamic";
import { type MouseEvent, useId, useRef, useState } from "react";
import { formatDollars } from "@/src/finance/format";
import {
  type Readout,
  ReadoutLines,
  readoutText,
  type Series,
} from "./readout";
import type { ChartMark, PlotArea } from "./series-chart";

// Loaded in the browser only, after the fields work: recharts draws nothing on the server
// anyway. The placeholder holds the chart's height, so the page doesn't shift when it arrives.
// A chart that fails to load, on a dropped connection, leaves a note in its place: the
// sentence, the answer's numbers and the tables still carry every number.
const SeriesChart = dynamic(
  () =>
    import("./series-chart")
      .then((module) => module.SeriesChart)
      .catch(() => ChartMissing),
  {
    ssr: false,
    loading: () => <div aria-hidden="true" className="h-44 lg:h-64" />,
  },
);

function ChartMissing() {
  return (
    <p className="text-base text-muted-foreground">
      The chart didn&apos;t load. The tables below have every number.
    </p>
  );
}

export type Row = {
  label: string;
  // One amount per series, in the series' order.
  values: readonly number[];
};

// The chart a calculator's panel shows above its fields (R27): a bar or a point for each year,
// and that year's numbers when a reader points at it, taps it, or moves to it by keyboard (U16).
// The picture is for the eye only (series-chart.tsx). The keyboard and screen readers use a
// range input over the years, whose spoken value is the year's numbers; the tables behind the
// accordions carry every number too (R22, KTD13). On a laptop the numbers sit in a tooltip
// beside the year; below 1024px, in a strip under the chart, where a finger can't hide them.
export function ResultChart({
  series,
  rows,
  marks,
  xTicks,
  readout,
  pickLabel,
}: {
  series: readonly Series[];
  rows: readonly Row[];
  // Rows to mark with a dashed line and a word.
  marks?: readonly ChartMark[];
  // The only row labels the x-axis shows, each with an upright gridline.
  xTicks?: readonly string[];
  readout: (index: number) => Readout;
  // The range input's name, such as "Read a year's numbers".
  pickLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<PlotArea | null>(null);
  const pointer = useRef("mouse");
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [
      s.key,
      { label: s.label, color: `var(--chart-${s.tone})` },
    ]),
  );
  const data = rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(series.map((s, i) => [s.key, row.values[i] ?? 0])),
  }));
  const shown = active !== null && active < rows.length ? active : null;

  // The year under the pointer, from the plot area recharts reports.
  function yearAt(event: MouseEvent<HTMLFieldSetElement>): number | null {
    const area = plot.current;
    if (!area || rows.length === 0) return null;
    const x =
      event.clientX - event.currentTarget.getBoundingClientRect().left - area.x;
    if (x < 0 || x > area.width) return null;
    return Math.min(
      rows.length - 1,
      Math.floor((x / area.width) * rows.length),
    );
  }

  return (
    <div className="space-y-2">
      <fieldset
        aria-label="Chart"
        className="relative m-0 min-w-0 rounded-xl border-0 p-0 has-focus-visible:outline-4 has-focus-visible:outline-ring has-focus-visible:outline-offset-4"
        // Escape puts the year's numbers away (WCAG 1.4.13); the arrow keys move the range
        // input inside, which picks the year.
        onKeyDown={(event) => {
          if (event.key === "Escape") setActive(null);
        }}
        onPointerDown={(event) => {
          pointer.current = event.pointerType;
        }}
        // A press on the picture picks a year without moving focus into the chart's layers.
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={(event) => {
          if (pointer.current === "mouse") setActive(yearAt(event));
        }}
        onMouseLeave={() => {
          if (pointer.current === "mouse") setActive(null);
        }}
        onClick={(event) => {
          const year = yearAt(event);
          setActive(
            pointer.current !== "mouse" && year === shown ? null : year,
          );
        }}
      >
        <div aria-hidden="true">
          <SeriesChart
            config={config}
            data={data}
            series={series}
            marks={marks}
            xTicks={xTicks}
            active={shown}
            readout={readout}
            onPlot={(area) => {
              plot.current = area;
            }}
          />
        </div>
        <input
          type="range"
          className="sr-only"
          min={0}
          max={Math.max(0, rows.length - 1)}
          value={shown ?? 0}
          aria-label={pickLabel}
          aria-valuetext={
            shown === null ? undefined : readoutText(readout(shown))
          }
          onChange={(event) => setActive(Number(event.target.value))}
          onFocus={() => setActive((now) => now ?? 0)}
          onBlur={() => setActive(null)}
        />
      </fieldset>
      {shown !== null && (
        <Strip
          readout={readout(shown)}
          series={series}
          onClose={() => setActive(null)}
        />
      )}
    </div>
  );
}

// Below 1024px, the year's numbers under the chart, with a way to put them away so the panel
// stays short while the reader types.
function Strip({
  readout,
  series,
  onClose,
}: {
  readout: Readout;
  series: readonly Series[];
  onClose: () => void;
}) {
  return (
    <div
      aria-hidden="true"
      className="space-y-1 rounded-xl bg-muted px-3.5 pt-1 pb-2.5 text-base lg:hidden"
    >
      <div className="flex items-center gap-2">
        <p className="flex-1 font-extrabold font-heading text-xl">
          {readout.title}
        </p>
        <Button
          variant="ghost"
          size="lg"
          className="min-h-11"
          tabIndex={-1}
          onClick={onClose}
        >
          Close
        </Button>
      </div>
      <ReadoutLines readout={readout} series={series} columns={2} />
      {readout.note && <p className="text-muted-foreground">{readout.note}</p>}
    </div>
  );
}

// The numbers behind a chart, or any table of dollars, behind an accordion. It scrolls sideways
// inside its own labelled region at 320px.
export function ResultTable({
  caption,
  rowHeader,
  columns,
  rows,
}: {
  caption: string;
  rowHeader: string;
  columns: readonly { key: string; label: string }[];
  rows: readonly Row[];
}) {
  const captionId = useId();
  return (
    // A named section is a region landmark. It takes no tabIndex (Biome's
    // noNoninteractiveTabindex): Chrome and Firefox let a keyboard focus a scroller that holds
    // nothing focusable on their own.
    <section
      aria-labelledby={captionId}
      data-raised
      className="overflow-x-auto rounded-xl border-3 border-foreground bg-card"
    >
      <table className="w-full font-extrabold text-base tabular-nums">
        <caption id={captionId} className="px-4 py-3 text-left">
          {caption}
        </caption>
        <thead>
          <tr className="bg-foreground text-card">
            <th scope="col" className="px-4 py-2 text-left">
              {rowHeader}
            </th>
            {columns.map((s) => (
              <th key={s.key} scope="col" className="px-4 py-2 text-right">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="even:bg-muted">
              <th scope="row" className="px-4 py-2 text-left">
                {row.label}
              </th>
              {row.values.map((value, i) => (
                <td key={columns[i]?.key ?? i} className="px-4 py-2 text-right">
                  {formatDollars(value)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
