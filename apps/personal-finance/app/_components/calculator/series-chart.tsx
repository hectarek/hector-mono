"use client";

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
} from "@repo/ui/components/chart";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactDollars } from "@/src/finance/format";
import { chartCeiling, chartTicks } from "@/src/lib/chart-ceiling";

type ChartSeries = { key: string; line?: boolean; dotted?: boolean };

export type ChartMark = {
  at: string;
  label: string;
  // Which side of the line its word sits on.
  side: "left" | "right";
};

// The areas of a ResultChart (the design system's GrowthChart), in a file of their own so
// recharts (about 146 KB compressed) loads only once the page's fields are working. Areas overlap
// rather than stack: list the series smallest first, and the largest is drawn first, behind. A
// `dotted` series is a dotted ink line with no area, for a second path the reader compares (the
// design system's LineChart): a mortgage's interest paid so far against what's still owed.
// The plot sits on glass, with an ink baseline. For the eye only: hidden from screen readers,
// with no focus stop (recharts 3.11 turns its keyboard layer on by default) and no animation,
// since a calculator redraws on every keystroke. Points join in straight lines, unsmoothed.
export function SeriesChart({
  config,
  data,
  series,
  marks = [],
}: {
  config: ChartConfig;
  data: readonly Record<string, string | number>[];
  series: readonly ChartSeries[];
  // Points on the x-axis to mark with a dashed ink line and a word, such as the stay a reader
  // picked. The chart is for the eye only, so the sentence or table says the same.
  marks?: readonly ChartMark[];
}) {
  const values = data.flatMap((row) =>
    series.map((s) => {
      const value = row[s.key];
      return typeof value === "number" ? value : 0;
    }),
  );
  const ceiling = chartCeiling(Math.max(0, ...values));
  // A value below zero, such as a home that returns more than it cost, gets a round floor of its
  // own and an ink line at zero. Without one the axis starts at zero, as before.
  const smallest = Math.min(0, ...values);
  const floor = smallest < 0 ? -chartCeiling(-smallest) : 0;
  const ticks = [
    ...chartTicks(-floor)
      .filter((tick) => tick > 0)
      .map((tick) => -tick)
      .reverse(),
    ...chartTicks(ceiling),
  ];
  return (
    <ChartContainer
      config={config}
      aria-hidden="true"
      className="aspect-auto h-44 w-full md:h-64"
    >
      <ComposedChart
        data={[...data]}
        accessibilityLayer={false}
        margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} fill="var(--pf-glass)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: "var(--foreground)", strokeWidth: 3 }}
        />
        <YAxis
          domain={[floor, ceiling]}
          ticks={ticks}
          allowDataOverflow
          tickFormatter={formatCompactDollars}
          tickLine={false}
          axisLine={false}
          width={56}
        />
        <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
        {[...series]
          .reverse()
          .map((s) =>
            s.dotted ? (
              <Line
                key={s.key}
                dataKey={s.key}
                type="linear"
                stroke={`var(--color-${s.key})`}
                strokeWidth={4}
                strokeDasharray="2 9"
                strokeLinecap="round"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            ) : (
              <Area
                key={s.key}
                dataKey={s.key}
                type="linear"
                fill={`var(--color-${s.key})`}
                fillOpacity={1}
                stroke={s.line ? "var(--foreground)" : "none"}
                strokeWidth={4}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            ),
          )}
        {floor < 0 && (
          <ReferenceLine y={0} stroke="var(--foreground)" strokeWidth={3} />
        )}
        {marks.map((mark) => (
          <ReferenceLine
            key={mark.label}
            x={mark.at}
            stroke="var(--foreground)"
            strokeWidth={3}
            strokeDasharray="8 6"
            label={{
              value: mark.label,
              position:
                mark.side === "right" ? "insideTopLeft" : "insideTopRight",
              fill: "var(--foreground)",
              fontWeight: 800,
            }}
          />
        ))}
      </ComposedChart>
    </ChartContainer>
  );
}
