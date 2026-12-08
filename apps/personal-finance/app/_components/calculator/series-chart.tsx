"use client";

import { type ChartConfig, ChartContainer } from "@repo/ui/components/chart";
import { useEffect } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  usePlotArea,
  useYAxisScale,
  XAxis,
  YAxis,
  ZIndexLayer,
} from "recharts";
import { formatCompactDollars } from "@/src/finance/format";
import {
  alignedTicks,
  chartCeiling,
  chartTicks,
} from "@/src/lib/chart-ceiling";
import { type Readout, ReadoutLines, type Series } from "./readout";

export type ChartMark = {
  at: string;
  label: string;
  // Which side of the line its word sits on.
  side: "left" | "right";
};

export type PlotArea = { x: number; y: number; width: number; height: number };

type Data = readonly Record<string, string | number>[];

const amount = (row: Record<string, string | number>, key: string) => {
  const value = row[key];
  return typeof value === "number" ? value : 0;
};

// A ResultChart's picture (U16), in a file of its own so recharts (about 146 KB compressed) loads
// only once the page's fields are working: a bar for each year, its series stacked (the design
// system's CompareBars), or stacked bands (the walkthrough's growth slides), and lines with a
// point a year, a large one on a scale of its own on the right whose marks fall on the left
// scale's gridlines. The year a reader picked is shaded, and from 1024px its numbers show in a
// tooltip beside it. For the eye only: hidden from screen readers, with no focus stop (recharts
// 3.11 turns its keyboard layer on by default) and no animation, since a calculator redraws on
// every keystroke.
export function SeriesChart({
  config,
  data,
  series,
  marks = [],
  xTicks,
  active,
  readout,
  onPlot,
}: {
  config: ChartConfig;
  data: Data;
  series: readonly Series[];
  // Points on the x-axis to mark with a dashed ink line and a word, such as the stay a reader
  // picked. The sentence or a table says the same.
  marks?: readonly ChartMark[];
  // The only x-axis labels to show, each with an upright gridline, such as a slide's ages.
  xTicks?: readonly string[];
  active: number | null;
  readout: (index: number) => Readout;
  onPlot: (area: PlotArea) => void;
}) {
  const bars = series.filter((s) => s.kind === "bar");
  const areas = series.filter((s) => s.kind === "area");
  const leftLines = series.filter((s) => s.kind === "line" && !s.right);
  const rightLines = series.filter((s) => s.kind === "line" && s.right);
  const leftValues = data.flatMap((row) => [
    bars.reduce((sum, s) => sum + amount(row, s.key), 0),
    areas.reduce((sum, s) => sum + amount(row, s.key), 0),
    ...leftLines.map((s) => amount(row, s.key)),
  ]);
  const ceiling = chartCeiling(Math.max(0, ...leftValues));
  // A value below zero, such as a home that returns more than it cost, gets a round floor of its
  // own and an ink line at zero. Without one the axis starts at zero.
  const smallest = Math.min(0, ...leftValues);
  const floor = smallest < 0 ? -chartCeiling(-smallest) : 0;
  const upper = chartTicks(ceiling);
  const ticks = [
    ...chartTicks(-floor)
      .filter((tick) => tick > 0)
      .map((tick) => -tick)
      .reverse(),
    ...upper,
  ];
  const rightTicks =
    rightLines.length > 0
      ? alignedTicks(
          Math.max(
            0,
            ...data.flatMap((row) => rightLines.map((s) => amount(row, s.key))),
          ),
          upper.length - 1,
        )
      : [];

  return (
    <ChartContainer config={config} className="aspect-auto h-44 w-full lg:h-64">
      <ComposedChart
        data={[...data]}
        accessibilityLayer={false}
        barCategoryGap="22%"
        margin={{
          top: 8,
          right: rightLines.length > 0 ? 0 : 12,
          bottom: 0,
          left: 0,
        }}
      >
        <CartesianGrid vertical={xTicks !== undefined} fill="var(--pf-glass)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          ticks={xTicks ? [...xTicks] : undefined}
          interval={xTicks ? 0 : "preserveStartEnd"}
          minTickGap={12}
          axisLine={{ stroke: "var(--foreground)", strokeWidth: 3 }}
        />
        <YAxis
          yAxisId="left"
          domain={[floor, ceiling]}
          ticks={ticks}
          allowDataOverflow
          tickFormatter={formatCompactDollars}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        {rightLines.length > 0 && (
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, rightTicks.at(-1) ?? 0]}
            ticks={rightTicks}
            tickFormatter={formatCompactDollars}
            tickLine={false}
            axisLine={false}
            width={52}
          />
        )}
        <Shade active={active} count={data.length} onPlot={onPlot} />
        {bars.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            yAxisId="left"
            stackId="year"
            fill={`var(--color-${s.key})`}
            stroke="var(--card)"
            strokeWidth={1}
            isAnimationActive={false}
          />
        ))}
        {areas.map((s) => (
          <Area
            key={s.key}
            dataKey={s.key}
            yAxisId="left"
            stackId="area"
            type="linear"
            fill={`var(--color-${s.key})`}
            fillOpacity={1}
            stroke="var(--foreground)"
            strokeWidth={2}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        ))}
        {[...leftLines, ...rightLines].flatMap((s) => {
          const axis = s.right ? "right" : "left";
          const dot = {
            r: 3,
            fill: s.cased ? "var(--card)" : `var(--color-${s.key})`,
            stroke: "var(--foreground)",
            strokeWidth: 2,
          };
          return s.cased
            ? [
                <Line
                  key={`${s.key}-edge`}
                  dataKey={s.key}
                  yAxisId={axis}
                  type="linear"
                  stroke="var(--foreground)"
                  strokeWidth={7}
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />,
                <Line
                  key={s.key}
                  dataKey={s.key}
                  yAxisId={axis}
                  type="linear"
                  stroke="var(--card)"
                  strokeWidth={3}
                  dot={dot}
                  activeDot={false}
                  isAnimationActive={false}
                />,
              ]
            : [
                <Line
                  key={s.key}
                  dataKey={s.key}
                  yAxisId={axis}
                  type="linear"
                  stroke="var(--foreground)"
                  strokeWidth={3}
                  strokeDasharray={s.dotted ? "2 7" : undefined}
                  strokeLinecap="round"
                  dot={dot}
                  activeDot={false}
                  isAnimationActive={false}
                />,
              ];
        })}
        {floor < 0 && (
          <ReferenceLine
            y={0}
            yAxisId="left"
            stroke="var(--foreground)"
            strokeWidth={3}
          />
        )}
        {marks.map((mark) => (
          <ReferenceLine
            key={mark.label}
            x={mark.at}
            yAxisId="left"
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
        {rightLines.length > 0 && (
          <Points
            active={active}
            count={data.length}
            data={data}
            lines={rightLines}
            axis="right"
          />
        )}
        {leftLines.length > 0 && (
          <Points
            active={active}
            count={data.length}
            data={data}
            lines={leftLines}
            axis="left"
          />
        )}
        {areas.length > 0 && (
          <Points
            active={active}
            count={data.length}
            data={data}
            lines={areas}
            axis="left"
            stacked
          />
        )}
        <YearTooltip
          active={active}
          count={data.length}
          readout={readout}
          series={series}
        />
      </ComposedChart>
    </ChartContainer>
  );
}

// The picked year, shaded behind its bar. It also tells the chart's owner where the plot is, so a
// pointer's position can be turned into a year.
function Shade({
  active,
  count,
  onPlot,
}: {
  active: number | null;
  count: number;
  onPlot: (area: PlotArea) => void;
}) {
  const area = usePlotArea();
  const { x = 0, y = 0, width = 0, height = 0 } = area ?? {};
  useEffect(() => {
    if (width > 0) onPlot({ x, y, width, height });
  }, [x, y, width, height, onPlot]);
  if (!area || active === null || count === 0) return null;
  const slot = width / count;
  // Behind the bars (300), in front of the grid.
  return (
    <ZIndexLayer zIndex={250}>
      <rect
        x={x + slot * active}
        y={y}
        width={slot}
        height={height}
        rx={4}
        fill="var(--foreground)"
        fillOpacity={0.14}
      />
    </ZIndexLayer>
  );
}

// The picked year's points, drawn larger: on each line, or on the top of each stacked band.
function Points({
  active,
  count,
  data,
  lines,
  axis,
  stacked = false,
}: {
  active: number | null;
  count: number;
  data: Data;
  lines: readonly Series[];
  axis: "left" | "right";
  stacked?: boolean;
}) {
  const area = usePlotArea();
  const scale = useYAxisScale(axis);
  const row = active === null ? undefined : data[active];
  if (!area || !scale || !row || active === null) return null;
  const cx = area.x + (area.width / count) * (active + 0.5);
  const height = (index: number) =>
    stacked
      ? lines
          .slice(0, index + 1)
          .reduce((sum, s) => sum + amount(row, s.key), 0)
      : amount(row, lines[index]?.key ?? "");
  // In front of the lines (400).
  return (
    <ZIndexLayer zIndex={450}>
      {lines.map((s, index) => {
        const cy = scale(height(index));
        return cy === undefined ? null : (
          <circle
            key={s.key}
            cx={cx}
            cy={cy}
            r={6}
            fill={s.cased ? "var(--card)" : `var(--color-${s.key})`}
            stroke="var(--foreground)"
            strokeWidth={3}
          />
        );
      })}
    </ZIndexLayer>
  );
}

const TOOLTIP_WIDTH = 248;

// From 1024px, the picked year's numbers beside it, on whichever side has room. Below that they
// show in the strip under the chart instead.
function YearTooltip({
  active,
  count,
  readout,
  series,
}: {
  active: number | null;
  count: number;
  readout: (index: number) => Readout;
  series: readonly Series[];
}) {
  const area = usePlotArea();
  if (!area || active === null || count === 0) return null;
  const slot = area.width / count;
  const after = area.x + slot * (active + 1) + 12;
  const x =
    after + TOOLTIP_WIDTH <= area.x + area.width
      ? after
      : Math.max(area.x, area.x + slot * active - 12 - TOOLTIP_WIDTH);
  const shown = readout(active);
  // In front of everything.
  return (
    <ZIndexLayer zIndex={2000}>
      <foreignObject
        x={x}
        y={area.y}
        width={TOOLTIP_WIDTH}
        height={area.height}
        className="pointer-events-none hidden overflow-visible lg:block"
      >
        <div
          data-raised
          className="space-y-1 rounded-2xl border-3 border-foreground bg-card px-3.5 pt-1.5 pb-2.5 text-base leading-snug"
        >
          <p className="font-extrabold font-heading text-xl">{shown.title}</p>
          <ReadoutLines readout={shown} series={series} columns={1} />
          {shown.note && <p className="text-muted-foreground">{shown.note}</p>}
        </div>
      </foreignObject>
    </ZIndexLayer>
  );
}
