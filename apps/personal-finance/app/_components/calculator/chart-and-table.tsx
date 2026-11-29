"use client";

import type { ChartConfig } from "@repo/ui/components/chart";
import dynamic from "next/dynamic";
import { useId } from "react";
import { formatDollars } from "@/src/finance/format";
import type { ChartMark } from "./series-chart";

// Loaded in the browser only, after the fields work: recharts draws nothing on the server
// anyway. The placeholder holds the chart's height, so the page doesn't shift when it arrives.
// A chart that fails to load, on a dropped connection, leaves a note in its place: the
// sentence, the parts and the table still carry every number.
const SeriesChart = dynamic(
  () =>
    import("./series-chart")
      .then((module) => module.SeriesChart)
      .catch(() => ChartMissing),
  {
    ssr: false,
    loading: () => <div aria-hidden="true" className="h-44 md:h-64" />,
  },
);

function ChartMissing() {
  return (
    <p className="text-base text-muted-foreground">
      The chart didn&apos;t load. The table below has every number.
    </p>
  );
}

export type Series = {
  key: string;
  label: string;
  // A theme token, such as "var(--chart-1)": the area's fill.
  color: string;
  // An ink line along the area's top, for the series the reader follows (R22: the areas differ
  // by more than color).
  line?: boolean;
  // A dotted line with no area, for a second path to compare against the first.
  dotted?: boolean;
};

export type Row = {
  label: string;
  // One amount per series, in the series' order.
  values: readonly number[];
};

// The chart a calculator's panel shows beside its fields (R27). It's for the eye only
// (series-chart.tsx): ResultTable, its equivalent, carries every number (R22, KTD13).
export function ResultChart({
  series,
  rows,
  marks,
}: {
  series: readonly Series[];
  rows: readonly Row[];
  // Rows to mark with a dashed line and a word.
  marks?: readonly ChartMark[];
}) {
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.label, color: s.color }]),
  );
  const data = rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(series.map((s, i) => [s.key, row.values[i] ?? 0])),
  }));
  return (
    <SeriesChart config={config} data={data} series={series} marks={marks} />
  );
}

// The numbers behind a ResultChart, after the fields. It scrolls sideways inside its own
// labelled region at 320px.
export function ResultTable({
  caption,
  rowHeader,
  columns,
  rows,
}: {
  caption: string;
  rowHeader: string;
  // A chart's series, or any columns of dollars, such as a payment schedule's.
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
