"use client";

import { Button } from "@repo/ui/components/button";
import { Switch } from "@repo/ui/components/switch";
import { ToggleGroup, ToggleGroupItem } from "@repo/ui/components/toggle-group";
import { useState } from "react";
import { CalculatorLayout } from "@/app/_components/calculator/calculator-layout";
import {
  ResultChart,
  ResultTable,
} from "@/app/_components/calculator/chart-and-table";
import {
  FieldGroup,
  FieldInfo,
  FieldRow,
  MoneyField,
} from "@/app/_components/calculator/money-field";
import { readExample } from "@/app/_components/calculator/read-example";
import {
  ChartCaption,
  type Readout,
  type Series,
} from "@/app/_components/calculator/readout";
import { ResultParts } from "@/app/_components/calculator/result-parts";
import { Explainer } from "@/app/_components/explainer";
import { GROWTH_EXAMPLE, QUICK_RETURNS } from "@/src/finance/assumptions";
import {
  DEPOSIT_RULE,
  type DepositFrequency,
  describeGrowth,
  GROWTH_PURPOSE,
  type GrowthInput,
  growth,
  roundedGrowth,
} from "@/src/finance/growth";
import { checkField, type FieldRule } from "@/src/finance/parse";

// The fields in the order they're shown, which is the order their messages are named in.
const FIELDS = {
  deposit: DEPOSIT_RULE,
  start: { unit: "dollars", noun: "a starting amount" },
  depositYears: {
    unit: "years",
    noun: "how long to keep putting money in",
    optional: true,
  },
  // A term of 0 years would grow nothing, so it starts at 1, as its slider does.
  years: { unit: "years", noun: "how many years", range: { min: 1, max: 80 } },
  rate: { unit: "percent", noun: "a yearly return" },
  inflation: { unit: "percent", noun: "an inflation rate" },
} as const satisfies Record<string, FieldRule>;

type FieldName = keyof typeof FIELDS;

type Form = {
  text: Record<FieldName, string>;
  frequency: DepositFrequency;
  todaysDollars: boolean;
};

// The prerendered page shows this example's result (R18, KTD12).
const EXAMPLE_FORM: Form = {
  text: {
    deposit: String(GROWTH_EXAMPLE.deposit.value),
    years: String(GROWTH_EXAMPLE.years.value),
    rate: String(GROWTH_EXAMPLE.rate.value),
    start: String(GROWTH_EXAMPLE.start.value),
    depositYears: "",
    inflation: String(GROWTH_EXAMPLE.inflation.value),
  },
  frequency: GROWTH_EXAMPLE.frequency,
  todaysDollars: false,
};

type Reading =
  | { ok: true; input: GrowthInput }
  | { ok: false; problem: string };

function shownFields(form: Form): FieldName[] {
  const names = Object.keys(FIELDS) as FieldName[];
  return form.todaysDollars
    ? names
    : names.filter((name) => name !== "inflation");
}

// The form's inputs, or the first field's fix.
function readForm(form: Form): Reading {
  const values = new Map<FieldName, number | null>();
  for (const name of shownFields(form)) {
    const check = checkField(FIELDS[name], form.text[name], GROWTH_PURPOSE);
    if (!check.ok) return { ok: false, problem: check.problem };
    values.set(name, check.value);
  }
  const value = (name: FieldName) => values.get(name) ?? 0;
  return {
    ok: true,
    input: {
      start: value("start"),
      deposit: value("deposit"),
      frequency: form.frequency,
      years: value("years"),
      depositYears: values.get("depositYears") ?? null,
      rate: value("rate") / 100,
      inflation: form.todaysDollars ? value("inflation") / 100 : null,
    },
  };
}

function earnedLabel(earned: number, today: boolean): string {
  if (earned < 0) return "Lost to inflation, after growth";
  return today ? "What it earned, after inflation" : "What it earned";
}

// Growth over time (R11), laid out as the mortgage calculator Hector approved on 2026-12-01
// (U15, U16): a bar for each year, what you put in under what it earned, with that year's numbers
// on a pointer, a tap or the keyboard; the fields in two groups; the answer beside them; the
// table behind an accordion. In dollars as they'll be or in today's dollars. Each valid change
// recomputes it; while a field is invalid the last valid result stays in place, hidden, so the
// page keeps its shape. Nothing typed goes into the link (R25).
export function GrowthCalculator() {
  const [form, setForm] = useState(EXAMPLE_FORM);
  const [lastValid, setLastValid] = useState(() =>
    readExample(readForm, EXAMPLE_FORM),
  );

  const change = (next: Form) => {
    setForm(next);
    const reading = readForm(next);
    if (reading.ok) setLastValid(reading.input);
  };
  const setText = (name: FieldName, text: string) =>
    change({ ...form, text: { ...form.text, [name]: text } });
  const field = (name: FieldName) => ({
    id: `growth-${name}`,
    rule: FIELDS[name],
    value: form.text[name],
    onValueChange: (text: string) => setText(name, text),
    invalid: !checkField(FIELDS[name], form.text[name], GROWTH_PURPOSE).ok,
  });

  const reading = readForm(form);
  const result = growth(lastValid);
  const today = lastValid.inflation !== null;
  const { putIn, earned } = roundedGrowth(result);
  const inToday = today ? ", in today's dollars" : "";
  const lost = result.byYear.some((row) => row.total < row.putIn);

  const series: Series[] = [
    { key: "putIn", label: "What you put in", tone: 2, kind: "bar" },
    { key: "earned", label: earnedLabel(1, today), tone: 1, kind: "bar" },
    ...(lost
      ? [
          {
            key: "lost",
            label: "Lost to inflation",
            tone: 5,
            kind: "bar",
          } satisfies Series,
        ]
      : []),
  ];
  // What you put in, under what it earned; a year that's worth less than what went in shows what
  // inflation took on top, so the bar still reaches what was put in.
  const rows = result.byYear.map((row) => ({
    label: row.year === 0 ? "Start" : String(row.year),
    values: [
      Math.min(row.putIn, row.total),
      Math.max(0, row.total - row.putIn),
      Math.max(0, row.putIn - row.total),
    ],
  }));

  return (
    <CalculatorLayout
      message={reading.ok ? describeGrowth(lastValid, result) : reading.problem}
      hidden={!reading.ok}
      caption={
        <ChartCaption
          title={`What you put in and what it grew to, year by year${inToday}`}
          series={series}
        />
      }
      chart={
        <ResultChart
          series={series}
          rows={rows}
          readout={(index) => yearReadout(result, index, today)}
          pickLabel="Read a year's numbers"
        />
      }
      answer={
        <>
          <ResultParts
            parts={[
              { label: `What you put in${inToday}`, amount: putIn },
              { label: earnedLabel(earned, today), amount: earned },
            ]}
            totalLabel={`What it grew to${inToday}`}
          />
          <p className="text-base text-muted-foreground">
            This is an estimate. Real returns go up and down from year to year.
            The return is a yearly rate, such as an account&apos;s APY:
            calculators that split it into 12 monthly rates show more.
          </p>
        </>
      }
      fields={
        <>
          <FieldGroup title="Putting money in">
            <p className="pb-2 font-extrabold text-base">
              Nothing you type here is saved or sent.
            </p>
            <MoneyField
              {...field("deposit")}
              label="Deposit"
              example={GROWTH_EXAMPLE.deposit}
              slider={
                form.frequency === "monthly"
                  ? { min: 0, max: 1000, step: 25 }
                  : { min: 0, max: 12000, step: 250 }
              }
            >
              <ToggleGroup
                aria-label="How often the deposit goes in"
                variant="choice"
                size="lg"
                value={[form.frequency]}
                onValueChange={(values) => {
                  const picked = values[0];
                  if (picked === "monthly" || picked === "yearly") {
                    change({ ...form, frequency: picked });
                  }
                }}
              >
                <ToggleGroupItem value="monthly" className="min-h-11">
                  Each month
                </ToggleGroupItem>
                <ToggleGroupItem value="yearly" className="min-h-11">
                  Each year
                </ToggleGroupItem>
              </ToggleGroup>
            </MoneyField>
            <MoneyField
              {...field("start")}
              label="Starting amount"
              example={GROWTH_EXAMPLE.start}
              slider={{ min: 0, max: 100000, step: 1000 }}
              hint="Money you already have, put in on day one."
            />
            <MoneyField
              {...field("depositYears")}
              label="Keep putting money in for"
              example={null}
              hint="Leave it empty to put money in every year."
            />
          </FieldGroup>

          <FieldGroup title="How it grows">
            <MoneyField
              {...field("years")}
              label="Years"
              example={GROWTH_EXAMPLE.years}
              slider={{ min: 1, max: 50, step: 1 }}
            />
            <MoneyField
              {...field("rate")}
              label="Yearly return"
              example={GROWTH_EXAMPLE.rate}
            >
              <fieldset className="flex flex-wrap items-center gap-2">
                <legend className="float-left mr-1 text-base text-muted-foreground">
                  Quick picks, before inflation
                </legend>
                {QUICK_RETURNS.map((pick) => (
                  <Button
                    key={pick}
                    variant="outline"
                    size="lg"
                    className="min-h-11 min-w-14"
                    aria-pressed={form.text.rate === String(pick)}
                    onClick={() => setText("rate", String(pick))}
                  >
                    {pick}%
                  </Button>
                ))}
              </fieldset>
            </MoneyField>
            {/* A native button with a sibling label (Base UI's pattern for htmlFor), so the
              label is tied to a control Biome can see. */}
            <FieldRow
              label={
                <label
                  htmlFor="growth-todays-dollars"
                  className="font-extrabold leading-tight"
                >
                  Show in today&apos;s dollars
                </label>
              }
              info={
                <FieldInfo label="Today's dollars">
                  <p>
                    Prices rise over time. That&apos;s inflation, and it means a
                    dollar buys less later. Today&apos;s dollars shows each
                    amount as what it would buy now.
                  </p>
                </FieldInfo>
              }
            >
              <Switch
                id="growth-todays-dollars"
                nativeButton
                render={<button type="button" />}
                checked={form.todaysDollars}
                onCheckedChange={(checked) =>
                  change({ ...form, todaysDollars: checked })
                }
              />
            </FieldRow>
            {form.todaysDollars && (
              <MoneyField
                {...field("inflation")}
                label="Inflation a year"
                example={GROWTH_EXAMPLE.inflation}
              />
            )}
          </FieldGroup>
        </>
      }
    >
      <Explainer title="Year by year">
        <ResultTable
          caption={`Year by year${inToday}`}
          rowHeader="Year"
          columns={[
            { key: "putIn", label: "What you put in" },
            { key: "earned", label: "What it earned" },
            { key: "total", label: "What it grew to" },
          ]}
          rows={result.byYear.map((row) => ({
            label: row.year === 0 ? "Start" : String(row.year),
            values: [row.putIn, row.total - row.putIn, row.total],
          }))}
        />
      </Explainer>
    </CalculatorLayout>
  );
}

// A year's numbers (U16): what went in by then, what it earned or lost, and what it came to.
function yearReadout(
  result: ReturnType<typeof growth>,
  index: number,
  today: boolean,
): Readout {
  const row = result.byYear[index];
  if (!row) return { title: "", lines: [] };
  const gain = row.total - row.putIn;
  return {
    title: `${row.year === 0 ? "At the start" : `After ${row.year} ${row.year === 1 ? "year" : "years"}`}${today ? ", in today's dollars" : ""}`,
    lines: [
      { label: "What you put in", amount: row.putIn, series: "putIn" },
      gain < 0
        ? { label: "Lost to inflation", amount: -gain, series: "lost" }
        : { label: earnedLabel(gain, today), amount: gain, series: "earned" },
      { label: "What it grew to", amount: row.total, rule: true },
    ],
  };
}
