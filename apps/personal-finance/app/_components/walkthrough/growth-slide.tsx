"use client";

import { cn } from "@repo/ui/lib/utils";
import { useState } from "react";
import { ResultChart } from "@/app/_components/calculator/chart-and-table";
import { MoneyField } from "@/app/_components/calculator/money-field";
import {
  ChartCaption,
  type Readout,
  type Series,
} from "@/app/_components/calculator/readout";
import { ResultSentence } from "@/app/_components/calculator/result-sentence";
import { formatDollars, formatPercent } from "@/src/finance/format";
import {
  DEPOSIT_RULE,
  type DepositFrequency,
  GROWTH_PURPOSE,
  growth,
  roundedGrowth,
} from "@/src/finance/growth";
import { checkField } from "@/src/finance/parse";

// Every growth slide's age axis, so the three can be compared at a glance.
const FIRST_AGE = 25;
const LAST_AGE = 65;
const AGE_TICKS = ["25", "35", "45", "55", "65"] as const;

// What went in under what it earned, the same colours as /compound-growth's chart.
const SERIES: readonly Series[] = [
  { key: "putIn", label: "Total invested", tone: 2, kind: "area" },
  { key: "earned", label: "What it earned", tone: 1, kind: "area" },
];

// One of the talk's growth slides, live (R8, U14): its chart on an age axis from 25 to 65, both
// totals at 65 and the slide's reaction beside it, and the deposit as the one field, so the
// step keeps to three things on screen (R6). It runs the same math as /compound-growth, so the
// two never disagree. Swipes that start on it don't change the step.
export function GrowthSlide({
  id,
  deposit,
  frequency,
  depositYears,
  years,
  yearlyReturn,
  startAge,
  reaction,
  footnote,
}: {
  id: string;
  deposit: number;
  frequency: DepositFrequency;
  depositYears: number;
  years: number;
  yearlyReturn: number;
  startAge: number;
  reaction: string;
  footnote: string;
}) {
  const [text, setText] = useState(deposit.toLocaleString("en-US"));
  // The last deposit that worked, so the chart keeps its shape while the field is being fixed.
  const [lastDeposit, setLastDeposit] = useState(deposit);
  const check = checkField(DEPOSIT_RULE, text, GROWTH_PURPOSE);
  const change = (next: string) => {
    setText(next);
    const nextCheck = checkField(DEPOSIT_RULE, next, GROWTH_PURPOSE);
    if (nextCheck.ok) setLastDeposit(nextCheck.value ?? 0);
  };

  const result = growth({
    start: 0,
    deposit: lastDeposit,
    frequency,
    years,
    depositYears,
    rate: yearlyReturn,
    inflation: null,
  });
  const { putIn, total } = roundedGrowth(result);
  const endAge = startAge + years;
  const sentence = check.ok
    ? `At ${endAge}, you'd have about ${formatDollars(total)}, from ${formatDollars(putIn)} you put in.`
    : check.problem;

  // A row for every age from 25 to 65: nothing before the money starts going in.
  const rows = Array.from({ length: LAST_AGE - FIRST_AGE + 1 }, (_, index) => {
    const age = FIRST_AGE + index;
    const year = result.byYear[age - startAge];
    const rowPutIn = year ? Math.round(year.putIn) : 0;
    const rowTotal = year ? Math.round(year.total) : 0;
    return {
      label: String(age),
      values: [rowPutIn, Math.max(0, rowTotal - rowPutIn)],
    };
  });
  const readout = (index: number): Readout => {
    const row = rows[index];
    const [rowPutIn = 0, rowEarned = 0] = row?.values ?? [];
    return {
      title: `At ${row?.label ?? ""}`,
      lines: [
        { label: "Total invested", amount: rowPutIn, series: "putIn" },
        { label: "What it earned", amount: rowEarned, series: "earned" },
        { label: "Total worth", amount: rowPutIn + rowEarned, rule: true },
      ],
    };
  };

  return (
    <figure
      data-swipe-ignore
      data-raised
      className="space-y-3 rounded-xl border-3 border-foreground bg-card p-4 sm:p-6"
    >
      <ResultSentence message={sentence} shown={!check.ok} />
      <ChartCaption
        title={`${formatPercent(yearlyReturn * 100)} a year*`}
        series={SERIES}
        hint="Tap an age for its numbers."
      />
      <div className="sm:flex sm:items-stretch sm:gap-3">
        <div className="min-w-0 sm:flex-1">
          <ResultChart
            series={SERIES}
            rows={rows}
            xTicks={AGE_TICKS}
            readout={readout}
            pickLabel="Read an age's numbers"
          />
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "mt-2 grid grid-cols-2 gap-3 text-base leading-tight sm:mt-0 sm:flex sm:w-36 sm:shrink-0 sm:flex-col sm:justify-between sm:pb-8",
            !check.ok && "invisible",
          )}
        >
          <div>
            <p className="font-extrabold">Total worth</p>
            <p data-type="amount-md">{formatDollars(total)}</p>
            <p className="mt-1 font-semibold text-muted-foreground italic">
              {reaction}
            </p>
          </div>
          <div>
            <p className="font-extrabold">Total invested</p>
            <p data-type="amount-md">{formatDollars(putIn)}</p>
          </div>
        </div>
      </div>
      <div className="border-border border-t-2">
        <MoneyField
          id={`${id}-deposit`}
          label={
            frequency === "monthly"
              ? "Each month you put in"
              : "Each year you put in"
          }
          rule={DEPOSIT_RULE}
          value={text}
          onValueChange={change}
          invalid={!check.ok}
          example={null}
        />
      </div>
      <figcaption className="text-muted-foreground text-sm">
        *{footnote}
      </figcaption>
    </figure>
  );
}
