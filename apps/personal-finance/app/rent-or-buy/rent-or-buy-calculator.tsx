"use client";

import { Button } from "@repo/ui/components/button";
import { useEffect, useState } from "react";
import { CalculatorLayout } from "@/app/_components/calculator/calculator-layout";
import { ResultChart } from "@/app/_components/calculator/chart-and-table";
import {
  ChoiceSwitch,
  UNIT_OPTIONS,
} from "@/app/_components/calculator/choice-switch";
import {
  FieldGroup,
  FieldRow,
  MoneyField,
} from "@/app/_components/calculator/money-field";
import { readExample } from "@/app/_components/calculator/read-example";
import {
  ChartCaption,
  type Readout,
  type Series,
} from "@/app/_components/calculator/readout";
import {
  MORTGAGE_EXAMPLE,
  RENT_OR_BUY_EXAMPLE,
} from "@/src/finance/assumptions";
import { formatDollars, formatYears } from "@/src/finance/format";
import { checkField } from "@/src/finance/parse";
import {
  averageMonth,
  describeBreakEven,
  describeRentOrBuy,
  type RentOrBuy,
  rentOrBuy,
} from "@/src/finance/rent-or-buy";
import {
  EXAMPLE_FORM,
  type FieldName,
  fromHash,
  LOAN_TERMS,
  type RentOrBuyForm,
  readForm,
  ruleFor,
  switchDownUnit,
  toHash,
} from "./rent-or-buy-form";
import { RentOrBuyAnswer, RentOrBuyExplainers } from "./rent-or-buy-results";

// The fields under "Change the assumptions", which opens by itself when one of them is wrong.
const ASSUMPTIONS: readonly FieldName[] = [
  "deposit",
  "rentersInsurance",
  "broker",
  "rentGrowth",
  "closing",
  "tax",
  "insurance",
  "hoa",
  "utilities",
  "maintenance",
  "selling",
  "homeGrowth",
  "pmi",
  "bracket",
  "otherDeductions",
  "gains",
  "investReturn",
  "inflation",
];

const SERIES: Series[] = [
  {
    key: "rent",
    label: "Renting, a month",
    tone: 2,
    kind: "line",
    dotted: true,
  },
  { key: "buy", label: "Buying, a month", tone: 1, kind: "line" },
];

const example = RENT_OR_BUY_EXAMPLE;

// Our own version of NerdWallet's Rent vs. Buy Calculator (R13 as changed, U7, KTD10): what
// renting and buying each cost over the years you'd stay, laid out as the mortgage calculator
// Hector approved on 2026-12-01 (U15, U16). The chart of every stay's average month, with a point
// a stay and its numbers on a pointer, a tap or the keyboard, stays in view while the fields
// change (R27). While a field is invalid, the last valid result stays in place, hidden, so the
// page keeps its shape (R16, KTD12).
export function RentOrBuyCalculator() {
  const [form, setForm] = useState(EXAMPLE_FORM);
  const [lastValid, setLastValid] = useState(() =>
    readExample(readForm, EXAMPLE_FORM),
  );
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const [shared, setShared] = useState("");

  const change = (next: RentOrBuyForm) => {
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
  const isInvalid = (name: FieldName) =>
    !checkField(ruleFor(name, form), form.text[name], "").ok ||
    (!reading.ok && reading.field === name);
  const field = (name: FieldName) => ({
    id: `rent-or-buy-${name}`,
    rule: ruleFor(name, form),
    value: form.text[name],
    onValueChange: (text: string) => setText(name, text),
    invalid: isInvalid(name),
  });

  const result = rentOrBuy(lastValid);
  // The chart marks the stay picked. Where buying's line drops under renting's is where it
  // starts to cost less, which the sentence under the panel states.
  const stay = result.chosen.years;
  // Where buying first costs less, when that's after the first year and isn't the stay picked.
  const first = result.buyingCostsLess[0]?.from;
  const breakEven = first && first > 1 && first !== stay ? first : null;
  // Each mark's word sits on the side away from the other mark, unless that runs off the chart.
  const side = (at: number, other: number | null) => {
    if (at <= 3) return "right" as const;
    if (at >= 27) return "left" as const;
    if (other !== null)
      return at < other ? ("left" as const) : ("right" as const);
    return at > 20 ? ("left" as const) : ("right" as const);
  };
  const marks = [
    { at: String(stay), label: "Your stay", side: side(stay, breakEven) },
    ...(breakEven === null
      ? []
      : [
          {
            at: String(breakEven),
            label: "Buying costs less",
            side: side(breakEven, stay),
          },
        ]),
  ];
  const rows = result.stays.map((each) => {
    const month = averageMonth(each);
    return { label: String(each.years), values: [month.rent, month.buy] };
  });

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
      message={reading.ok ? describeRentOrBuy(result) : reading.problem}
      spoken={
        reading.ok
          ? `${describeRentOrBuy(result)} ${describeBreakEven(result)}`
          : reading.problem
      }
      hidden={!reading.ok}
      caption={
        <ChartCaption
          title="The average month, for every stay from 1 to 30 years"
          series={SERIES}
        />
      }
      chart={
        <ResultChart
          series={SERIES}
          rows={rows}
          marks={marks}
          readout={(index) => stayReadout(result, index)}
          pickLabel="Read a stay's average month"
        />
      }
      answerTop={
        <p
          data-raised
          className="rounded-xl bg-secondary px-4.5 py-3 font-extrabold"
        >
          {describeBreakEven(result)}
        </p>
      }
      answer={<RentOrBuyAnswer result={result} />}
      fields={
        <>
          <FieldGroup title="The rent and the home">
            <p className="pb-2 font-extrabold text-base">
              Nothing you type is saved or sent. Share puts these numbers in a
              link, only if you tap it.
            </p>
            <MoneyField
              {...field("rent")}
              label="Rent a month"
              example={example.rent}
              slider={{ min: 500, max: 6_000, step: 50 }}
            />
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
                onValueChange={(unit) => change(switchDownUnit(form, unit))}
              />
            </MoneyField>
            <MoneyField
              {...field("rate")}
              label="Interest rate"
              example={MORTGAGE_EXAMPLE.rate}
              slider={{ min: 2, max: 12, step: 0.05 }}
            />
            <FieldRow label={<span className="font-extrabold">Loan term</span>}>
              <ChoiceSwitch
                label="Loan term"
                options={LOAN_TERMS.map((term) => ({
                  value: String(term),
                  label: `${term} years`,
                }))}
                value={String(form.term)}
                onValueChange={(picked) => {
                  const term = LOAN_TERMS.find((t) => String(t) === picked);
                  if (term) change({ ...form, term });
                }}
              />
            </FieldRow>
            <MoneyField
              {...field("stay")}
              label="Years you'd stay"
              example={example.stay}
              slider={{ min: 1, max: 30, step: 1 }}
            />
          </FieldGroup>

          <details
            open={assumptionsOpen || ASSUMPTIONS.some(isInvalid)}
            onToggle={(event) => setAssumptionsOpen(event.currentTarget.open)}
            className="space-y-3"
          >
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
              Change the assumptions
            </summary>
            <p className="text-base text-muted-foreground">
              Each starts at a typical value. Change any you know.
            </p>

            <FieldGroup title="Renting">
              <MoneyField
                {...field("deposit")}
                label="Security deposit"
                example={example.depositMonths}
                hint="In months of rent. You get it back when you move out."
              />
              <MoneyField
                {...field("rentersInsurance")}
                label="Renter's insurance a month"
                example={example.rentersInsurance}
              />
              <MoneyField
                {...field("broker")}
                label="Broker fee, of a year's rent"
                example={example.broker}
                hint="Some places charge one when an agent finds you the rental."
              />
              <MoneyField
                {...field("rentGrowth")}
                label="Rent increase a year"
                example={example.rentGrowth}
              />
            </FieldGroup>

            <FieldGroup title="Buying">
              <MoneyField
                {...field("closing")}
                label="Closing costs, of the price"
                example={MORTGAGE_EXAMPLE.closing}
              />
              <MoneyField
                {...field("tax")}
                label="Property tax, of the price a year"
                example={MORTGAGE_EXAMPLE.taxPercent}
              />
              <MoneyField
                {...field("insurance")}
                label="Home insurance a year"
                example={MORTGAGE_EXAMPLE.insurance}
              />
              <MoneyField
                {...field("hoa")}
                label="HOA a month"
                example={MORTGAGE_EXAMPLE.hoa}
              />
              <MoneyField
                {...field("utilities")}
                label="Extra utilities a month"
                example={example.utilities}
                hint="Owners often pay bills a landlord covers, like water and trash."
              />
              <MoneyField
                {...field("maintenance")}
                label="Upkeep a year, of the price"
                example={example.maintenance}
              />
              <MoneyField
                {...field("selling")}
                label="Selling costs, of the sale price"
                example={example.selling}
                hint="Mostly the agents' fees."
              />
              <MoneyField
                {...field("homeGrowth")}
                label="Home value growth a year"
                example={example.homeGrowth}
                slider={{ min: 0, max: 10, step: 0.5 }}
              />
              <MoneyField
                {...field("pmi")}
                label="PMI a year, of the loan"
                example={MORTGAGE_EXAMPLE.pmi}
                hint="Charged on a conventional loan with less than 20% down."
              />
            </FieldGroup>

            <FieldGroup title="Taxes and investing">
              <FieldRow
                label={<span className="font-extrabold">Filing taxes as</span>}
                extras={
                  <ChoiceSwitch
                    label="Filing taxes as"
                    options={[
                      { value: "single", label: "Single" },
                      { value: "joint", label: "Married, filing jointly" },
                    ]}
                    value={form.filing}
                    onValueChange={(filing) => change({ ...form, filing })}
                  />
                }
              />
              <MoneyField
                {...field("bracket")}
                label="Your tax bracket"
                example={example.bracket}
              />
              <MoneyField
                {...field("otherDeductions")}
                label="Other deductions you'd list, a year"
                example={example.otherDeductions}
                hint="Such as state income tax or gifts to charity. If you pay state income tax, put in last year's amount: leaving 0 leans the answer toward renting."
              />
              <MoneyField
                {...field("gains")}
                label="Capital gains tax"
                example={example.gains}
              />
              <MoneyField
                {...field("investReturn")}
                label="Return if invested, a year"
                example={example.investReturn}
              />
              <MoneyField
                {...field("inflation")}
                label="Inflation a year"
                example={example.inflation}
              />
            </FieldGroup>
          </details>

          <div className="flex flex-wrap items-center gap-3.5">
            <Button
              variant="outline"
              size="lg"
              className="min-h-11"
              onClick={share}
            >
              Share these numbers
            </Button>
            <p aria-live="polite" className="text-base">
              {shared}
            </p>
          </div>
        </>
      }
    >
      <RentOrBuyExplainers result={result} />
    </CalculatorLayout>
  );
}

// A stay's numbers (U16): the average month renting and buying, and which costs less.
function stayReadout(result: RentOrBuy, index: number): Readout {
  const stay = result.stays[index];
  if (!stay) return { title: "", lines: [] };
  const month = averageMonth(stay);
  const gap = Math.round(month.rent) - Math.round(month.buy);
  return {
    title: `Staying ${formatYears(stay.years)}`,
    lines: [
      { label: "Renting, a month", amount: month.rent, series: "rent" },
      { label: "Buying, a month", amount: month.buy, series: "buy" },
    ],
    note:
      gap === 0
        ? "They cost about the same."
        : `${gap > 0 ? "Buying" : "Renting"} costs ${formatDollars(Math.abs(gap))} a month less.`,
  };
}
