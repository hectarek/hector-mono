"use client";

import { Button } from "@repo/ui/components/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@repo/ui/components/native-select";
import { ToggleGroup, ToggleGroupItem } from "@repo/ui/components/toggle-group";
import { type ReactNode, useEffect, useState } from "react";
import { CalculatorLayout } from "@/app/_components/calculator/calculator-layout";
import {
  ResultChart,
  type Series,
} from "@/app/_components/calculator/chart-and-table";
import { MoneyField } from "@/app/_components/calculator/money-field";
import { OldBrowserNote } from "@/app/_components/calculator/old-browser-note";
import { ResultBody } from "@/app/_components/calculator/result-parts";
import { ResultSentence } from "@/app/_components/calculator/result-sentence";
import { MORTGAGE_EXAMPLE } from "@/src/finance/assumptions";
import {
  biweekly,
  describeMortgage,
  type MortgageInput,
  mortgage,
} from "@/src/finance/mortgage";
import { checkField } from "@/src/finance/parse";
import {
  type AmountUnit,
  EXAMPLE_FORM,
  type FieldName,
  fromHash,
  MONTH_NAMES,
  type MortgageForm,
  readForm,
  ruleFor,
  START_YEARS,
  switchUnit,
  toHash,
} from "./mortgage-form";
import { MortgageResults } from "./mortgage-results";

const COMMON_TERMS = [15, 30] as const;

function exampleInput(): MortgageInput {
  const reading = readForm(EXAMPLE_FORM);
  if (!reading.ok)
    throw new Error(`The example is invalid: ${reading.problem}`);
  return reading.input;
}

// Our own version of mortgagecalculator.org's main calculator, every feature but live rates
// (R12 as widened, U6). The answer and the amortization curve stay in view while the fields
// change (R27). While a field is invalid, the last valid result stays in place, hidden, so the
// page keeps its shape (R16, KTD12).
export function MortgageCalculator() {
  const [form, setForm] = useState(EXAMPLE_FORM);
  const [lastValid, setLastValid] = useState(exampleInput);
  const [shared, setShared] = useState("");

  const change = (next: MortgageForm) => {
    setForm(next);
    const reading = readForm(next);
    if (reading.ok) setLastValid(reading.input);
  };

  // A shared link fills the fields once the page's code runs. Nothing else reads the link.
  useEffect(() => {
    const fromLink = fromHash(window.location.hash);
    if (!fromLink) return;
    setForm(fromLink);
    const reading = readForm(fromLink);
    if (reading.ok) setLastValid(reading.input);
  }, []);

  const reading = readForm(form);
  const setText = (name: FieldName, text: string) =>
    change({ ...form, text: { ...form.text, [name]: text } });
  // A field is wrong when its own check fails, or when the form names it: a down payment in
  // dollars above the price passes its own check.
  const field = (name: FieldName) => ({
    id: `mortgage-${name}`,
    rule: ruleFor(name, form),
    value: form.text[name],
    onValueChange: (text: string) => setText(name, text),
    invalid:
      !checkField(ruleFor(name, form), form.text[name], "").ok ||
      (!reading.ok && reading.field === name),
  });

  const result = mortgage(lastValid);
  const fast = biweekly(lastValid, result);

  const series: Series[] = [
    {
      key: "interest",
      label: "Interest paid so far",
      color: "var(--chart-3)",
      dotted: true,
    },
    {
      key: "owed",
      label: "Still owed",
      color: "var(--chart-1)",
      line: true,
    },
  ];
  const rows = [
    { label: "Start", values: [0, result.loan] },
    ...result.years.map((year) => ({
      label: String(year.year),
      values: [year.interestSoFar, year.balance],
    })),
  ];

  // The numbers go into the share sheet or the clipboard, and into this tab's address only
  // when neither works, so the privacy page's "gone when you close the page" stays true.
  async function share() {
    const hash = toHash(form);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
        setShared("");
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copied. It holds these numbers.");
    } catch (error) {
      // Closing the share sheet isn't a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      window.history.replaceState(null, "", `#${hash}`);
      setShared("The link is in the address bar. Copy it from there.");
    }
  }

  return (
    <CalculatorLayout
      panel={
        <>
          <div data-field="green" data-raised className="rounded-xl px-5 py-3">
            <ResultSentence
              message={
                reading.ok
                  ? describeMortgage(lastValid, result)
                  : reading.problem
              }
            />
          </div>
          <OldBrowserNote />
          <ResultBody hidden={!reading.ok}>
            <ResultChart series={series} rows={rows} />
          </ResultBody>
        </>
      }
      fields={
        <>
          <MoneyField
            {...field("price")}
            label="Home price"
            example={MORTGAGE_EXAMPLE.price}
            hint="Nothing you type is saved or sent. Share puts these numbers in a link, only if you tap it."
            slider={{ min: 50_000, max: 1_500_000, step: 5_000 }}
          />

          <MoneyField
            {...field("down")}
            label="Down payment"
            example={
              form.downUnit === "percent" ? MORTGAGE_EXAMPLE.downPercent : null
            }
            slider={
              form.downUnit === "percent"
                ? { min: 0, max: 50, step: 1 }
                : { min: 0, max: 500_000, step: 5_000 }
            }
          >
            <UnitSwitch
              label="Down payment in"
              unit={form.downUnit}
              onUnitChange={(unit) => change(switchUnit(form, "down", unit))}
            />
          </MoneyField>

          <MoneyField
            {...field("rate")}
            label="Interest rate"
            example={MORTGAGE_EXAMPLE.rate}
            slider={{ min: 2, max: 12, step: 0.05 }}
          />

          <MoneyField
            {...field("years")}
            label="Loan term"
            example={MORTGAGE_EXAMPLE.years}
            slider={{ min: 5, max: 40, step: 1 }}
          >
            <QuickPicks
              legend="Most loans are"
              picks={COMMON_TERMS.map((term) => ({
                text: String(term),
                label: `${term} years`,
              }))}
              current={form.text.years}
              onPick={(text) => setText("years", text)}
            />
          </MoneyField>

          <StartDate
            start={form.start}
            onStartChange={(start) => change({ ...form, start })}
          />

          <MoneyField
            {...field("tax")}
            label={
              form.taxUnit === "percent"
                ? "Property tax, of the price a year"
                : "Property tax a year"
            }
            example={
              form.taxUnit === "percent" ? MORTGAGE_EXAMPLE.taxPercent : null
            }
          >
            <UnitSwitch
              label="Property tax in"
              unit={form.taxUnit}
              onUnitChange={(unit) => change(switchUnit(form, "tax", unit))}
            />
          </MoneyField>

          <MoneyField
            {...field("insurance")}
            label="Home insurance a year"
            example={MORTGAGE_EXAMPLE.insurance}
          />

          <MoneyField
            {...field("pmi")}
            label="PMI a year, of the loan"
            example={MORTGAGE_EXAMPLE.pmi}
            hint="Only charged with less than 20% down. Set 0 to leave it out."
          />

          <MoneyField
            {...field("hoa")}
            label="HOA a month"
            example={MORTGAGE_EXAMPLE.hoa}
          />

          <MoneyField
            {...field("closing")}
            label="Closing costs, of the price"
            example={MORTGAGE_EXAMPLE.closing}
          />

          <div className="flex flex-wrap items-center gap-3.5 print:hidden">
            <Button
              variant="outline"
              size="lg"
              className="min-h-11"
              onClick={share}
            >
              Share these numbers
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="min-h-11"
              onClick={() => window.print()}
            >
              Print
            </Button>
            <p aria-live="polite" className="text-base">
              {shared}
            </p>
          </div>
        </>
      }
    >
      <ResultBody hidden={!reading.ok}>
        <MortgageResults input={lastValid} result={result} fast={fast} />
      </ResultBody>
    </CalculatorLayout>
  );
}

function UnitSwitch({
  label,
  unit,
  onUnitChange,
}: {
  label: string;
  unit: AmountUnit;
  onUnitChange: (unit: AmountUnit) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="choice"
      size="lg"
      value={[unit]}
      onValueChange={(values) => {
        const picked = values[0];
        if (picked === "dollars" || picked === "percent") onUnitChange(picked);
      }}
    >
      <ToggleGroupItem value="dollars" className="min-h-11">
        Dollars
      </ToggleGroupItem>
      <ToggleGroupItem value="percent" className="min-h-11">
        Percent
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function QuickPicks({
  legend,
  picks,
  current,
  onPick,
}: {
  legend: string;
  picks: readonly { text: string; label: string }[];
  current: string;
  onPick: (text: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-3.5">
      <legend className="mb-3 text-base text-muted-foreground">{legend}</legend>
      {picks.map((pick) => (
        <Button
          key={pick.text}
          variant="outline"
          size="lg"
          className="min-h-11 min-w-14"
          aria-pressed={current === pick.text}
          onClick={() => onPick(pick.text)}
        >
          {pick.label}
        </Button>
      ))}
    </fieldset>
  );
}

function StartDate({
  start,
  onStartChange,
}: {
  start: { month: number; year: number };
  onStartChange: (start: { month: number; year: number }) => void;
}) {
  return (
    <fieldset className="space-y-2 rounded-xl bg-muted px-4.5 py-4">
      <legend className="float-left mb-2 font-extrabold">First payment</legend>
      <div className="clear-left flex flex-wrap gap-3">
        <Labelled id="mortgage-start-month" label="Month">
          <NativeSelect
            id="mortgage-start-month"
            size="lg"
            value={String(start.month)}
            onChange={(event) =>
              onStartChange({ ...start, month: Number(event.target.value) })
            }
          >
            {MONTH_NAMES.map((name, index) => (
              <NativeSelectOption key={name} value={String(index + 1)}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Labelled>
        <Labelled id="mortgage-start-year" label="Year">
          <NativeSelect
            id="mortgage-start-year"
            size="lg"
            value={String(start.year)}
            onChange={(event) =>
              onStartChange({ ...start, year: Number(event.target.value) })
            }
          >
            {START_YEARS.map((year) => (
              <NativeSelectOption key={year} value={String(year)}>
                {year}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Labelled>
      </div>
      <p className="text-base text-muted-foreground">
        Sets the dates in the schedule and when the loan is paid off.
      </p>
    </fieldset>
  );
}

function Labelled({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-base">
        {label}
      </label>
      {children}
    </div>
  );
}
