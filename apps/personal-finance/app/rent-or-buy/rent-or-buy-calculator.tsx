"use client";

import { Button } from "@repo/ui/components/button";
import { type ReactNode, useEffect, useState } from "react";
import { CalculatorLayout } from "@/app/_components/calculator/calculator-layout";
import {
  ResultChart,
  type Series,
} from "@/app/_components/calculator/chart-and-table";
import {
  ChoiceSwitch,
  UNIT_OPTIONS,
} from "@/app/_components/calculator/choice-switch";
import { MoneyField } from "@/app/_components/calculator/money-field";
import { OldBrowserNote } from "@/app/_components/calculator/old-browser-note";
import { readExample } from "@/app/_components/calculator/read-example";
import { ResultBody } from "@/app/_components/calculator/result-parts";
import { ResultSentence } from "@/app/_components/calculator/result-sentence";
import {
  MORTGAGE_EXAMPLE,
  RENT_OR_BUY_EXAMPLE,
} from "@/src/finance/assumptions";
import { checkField } from "@/src/finance/parse";
import {
  averageMonth,
  describeBreakEven,
  describeRentOrBuy,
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
import { RentOrBuyResults } from "./rent-or-buy-results";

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
    color: "var(--chart-3)",
    dotted: true,
  },
  { key: "buy", label: "Buying, a month", color: "var(--chart-1)", line: true },
];

const example = RENT_OR_BUY_EXAMPLE;

// Our own version of NerdWallet's Rent vs. Buy Calculator (R13 as changed, U7, KTD10): what
// renting and buying each cost over the years you'd stay. The answer and the chart of every
// stay's average month stay in view while the fields change (R27). While a field is invalid, the
// last valid result stays in place, hidden, so the page keeps its shape (R16, KTD12).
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
  const marks = [
    {
      at: String(stay),
      label: "Your stay",
      // Its word sits on the side with room for it.
      side: stay > 20 ? ("left" as const) : ("right" as const),
    },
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
      panel={
        <>
          <div data-field="green" data-raised className="rounded-xl px-5 py-3">
            <ResultSentence
              message={reading.ok ? describeRentOrBuy(result) : reading.problem}
              spoken={
                reading.ok
                  ? `${describeRentOrBuy(result)} ${describeBreakEven(result)}`
                  : reading.problem
              }
            />
          </div>
          <OldBrowserNote />
          <ResultBody hidden={!reading.ok}>
            <ResultChart series={SERIES} rows={rows} marks={marks} />
          </ResultBody>
        </>
      }
      fields={
        <>
          <MoneyField
            {...field("rent")}
            label="Rent a month"
            example={example.rent}
            hint="Nothing you type is saved or sent. Share puts these numbers in a link, only if you tap it."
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
              form.downUnit === "percent" ? MORTGAGE_EXAMPLE.downPercent : null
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
          <Choice legend="Loan term">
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
          </Choice>
          <MoneyField
            {...field("stay")}
            label="Years you'd stay"
            example={example.stay}
            slider={{ min: 1, max: 30, step: 1 }}
          />

          <details
            open={assumptionsOpen || ASSUMPTIONS.some(isInvalid)}
            onToggle={(event) => setAssumptionsOpen(event.currentTarget.open)}
            className="space-y-4"
          >
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
              Change the assumptions
            </summary>
            <p className="text-base text-muted-foreground">
              Each starts at a typical value. Change any you know.
            </p>

            <Group title="Renting">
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
            </Group>

            <Group title="Buying">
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
            </Group>

            <Group title="Taxes and investing">
              <Choice legend="Filing taxes as">
                <ChoiceSwitch
                  label="Filing taxes as"
                  options={[
                    { value: "single", label: "Single" },
                    { value: "joint", label: "Married, filing jointly" },
                  ]}
                  value={form.filing}
                  onValueChange={(filing) => change({ ...form, filing })}
                />
              </Choice>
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
            </Group>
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
      <ResultBody hidden={!reading.ok}>
        <RentOrBuyResults result={result} />
      </ResultBody>
    </CalculatorLayout>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="font-extrabold font-heading text-xl">{title}</h3>
      {children}
    </section>
  );
}

// A choice that isn't typed, in the same well as a field.
function Choice({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2 rounded-xl bg-muted px-4.5 py-4">
      <legend className="float-left mb-2 font-extrabold">{legend}</legend>
      <div className="clear-left">{children}</div>
    </fieldset>
  );
}
