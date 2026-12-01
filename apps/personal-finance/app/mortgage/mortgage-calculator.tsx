"use client";

import { Button } from "@repo/ui/components/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@repo/ui/components/native-select";
import { useEffect, useState } from "react";
import { CalculatorLayout } from "@/app/_components/calculator/calculator-layout";
import { ResultChart } from "@/app/_components/calculator/chart-and-table";
import {
  ChoiceSwitch,
  UNIT_OPTIONS,
} from "@/app/_components/calculator/choice-switch";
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
import { MORTGAGE_EXAMPLE } from "@/src/finance/assumptions";
import { biweekly, describeMortgage, mortgage } from "@/src/finance/mortgage";
import { checkField } from "@/src/finance/parse";
import {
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
import {
  costsOnTop,
  MonthSplit,
  MortgageAnswer,
  MortgageExplainers,
  type YearCosts,
  yearCosts,
} from "./mortgage-results";

const COMMON_TERMS = [15, 30] as const;

// Our own version of mortgagecalculator.org's main calculator, every feature but live rates
// (R12 as widened, U6), laid out as Hector approved on 2026-12-01 (U15, U16): a bar for each
// year's payments under what's still owed, the fields in two groups, the answer's numbers beside
// them, and the tables behind accordions. While a field is invalid, the last valid result stays
// in place, hidden, so the page keeps its shape (R16, KTD12).
export function MortgageCalculator() {
  const [form, setForm] = useState(EXAMPLE_FORM);
  const [lastValid, setLastValid] = useState(() =>
    readExample(readForm, EXAMPLE_FORM),
  );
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
  const years = yearCosts(result);
  const costsLabel = costsOnTop(result);

  const series: Series[] = [
    { key: "principal", label: "To the loan", tone: 1, kind: "bar" },
    { key: "interest", label: "Interest", tone: 3, kind: "bar" },
    { key: "costs", label: costsLabel, tone: 4, kind: "bar" },
    {
      key: "owed",
      label: "Still owed",
      tone: 1,
      kind: "line",
      cased: true,
      right: true,
    },
  ];
  const rows = years.map((year) => ({
    label: String(year.year),
    values: [year.principal, year.interest, year.costs, year.balance],
  }));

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
      message={
        reading.ok ? describeMortgage(lastValid, result) : reading.problem
      }
      hidden={!reading.ok}
      caption={
        <ChartCaption
          title="Each year's payments: early ones go mostly to interest"
          series={series}
        />
      }
      chart={
        <ResultChart
          series={series}
          rows={rows}
          readout={(index) => yearReadout(years, index, costsLabel)}
          pickLabel="Read a year's payments"
        />
      }
      answerTop={<MonthSplit result={result} />}
      answer={<MortgageAnswer input={lastValid} result={result} />}
      fields={
        <>
          <FieldGroup title="The home and the loan">
            <p className="pb-2 font-extrabold text-base">
              Nothing you type is saved or sent. Share puts these numbers in a
              link, only if you tap it.
            </p>
            <MoneyField
              {...field("price")}
              label="Home price"
              example={MORTGAGE_EXAMPLE.price}
              slider={{ min: 50_000, max: 1_500_000, step: 5_000 }}
            />
            <MoneyField
              {...field("down")}
              label="Down payment"
              example={
                form.downUnit === "percent"
                  ? MORTGAGE_EXAMPLE.downPercent
                  : null
              }
              slider={
                form.downUnit === "percent"
                  ? { min: 0, max: 50, step: 1 }
                  : { min: 0, max: 500_000, step: 5_000 }
              }
            >
              <ChoiceSwitch
                label="Down payment in"
                options={UNIT_OPTIONS}
                value={form.downUnit}
                onValueChange={(unit) => change(switchUnit(form, "down", unit))}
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
            >
              <fieldset className="flex flex-wrap items-center gap-2">
                <legend className="float-left mr-1 text-base text-muted-foreground">
                  Most loans are
                </legend>
                {COMMON_TERMS.map((term) => (
                  <Button
                    key={term}
                    variant="outline"
                    size="lg"
                    className="min-h-11"
                    aria-pressed={form.text.years === String(term)}
                    onClick={() => setText("years", String(term))}
                  >
                    {term} years
                  </Button>
                ))}
              </fieldset>
            </MoneyField>
            <FieldRow
              label={<span className="font-extrabold">First payment</span>}
              info={
                <FieldInfo label="First payment">
                  <p>
                    Sets the dates in the schedule and when the loan is paid
                    off.
                  </p>
                </FieldInfo>
              }
            >
              <NativeSelect
                aria-label="Month"
                size="lg"
                value={String(form.start.month)}
                onChange={(event) =>
                  change({
                    ...form,
                    start: { ...form.start, month: Number(event.target.value) },
                  })
                }
              >
                {MONTH_NAMES.map((name, index) => (
                  <NativeSelectOption key={name} value={String(index + 1)}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Year"
                size="lg"
                value={String(form.start.year)}
                onChange={(event) =>
                  change({
                    ...form,
                    start: { ...form.start, year: Number(event.target.value) },
                  })
                }
              >
                {START_YEARS.map((year) => (
                  <NativeSelectOption key={year} value={String(year)}>
                    {year}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FieldRow>
          </FieldGroup>

          <FieldGroup title="Costs on top of the loan">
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
              <ChoiceSwitch
                label="Property tax in"
                options={UNIT_OPTIONS}
                value={form.taxUnit}
                onValueChange={(unit) => change(switchUnit(form, "tax", unit))}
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
              hint="Charged on a conventional loan with less than 20% down. Set 0 to leave it out."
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
          </FieldGroup>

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
      <MortgageExplainers
        input={lastValid}
        result={result}
        fast={fast}
        costsLabel={costsLabel}
      />
    </CalculatorLayout>
  );
}

// A year's numbers (U16), as mortgagecalculator.org shows them: where the year's payments went,
// what they came to, and what's still owed at its end, with PMI's two dates in their year.
function yearReadout(
  years: readonly YearCosts[],
  index: number,
  costsLabel: string,
): Readout {
  const year = years[index];
  if (!year) return { title: "", lines: [] };
  const notes = [
    year.askPmi &&
      `From ${MONTH_NAMES[year.askPmi - 1]} you can ask to drop PMI.`,
    year.lastPmi && `The last PMI is in ${MONTH_NAMES[year.lastPmi - 1]}.`,
  ].filter(Boolean);
  return {
    title: String(year.year),
    lines: [
      { label: "To the loan", amount: year.principal, series: "principal" },
      { label: "Interest", amount: year.interest, series: "interest" },
      { label: costsLabel, amount: year.costs, series: "costs" },
      {
        label: "Paid that year",
        amount: year.principal + year.interest + year.costs,
        rule: true,
      },
      { label: "Still owed", amount: year.balance, series: "owed" },
    ],
    note: notes.length > 0 ? notes.join(" ") : undefined,
  };
}
