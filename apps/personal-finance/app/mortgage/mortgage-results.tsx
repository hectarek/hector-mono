import type { CSSProperties } from "react";
import { ResultTable } from "@/app/_components/calculator/chart-and-table";
import { Explainer } from "@/app/_components/explainer";
import { allocateRounded, formatDollars } from "@/src/finance/format";
import {
  type Biweekly,
  formatSpan,
  type MonthYear,
  type Mortgage,
  type MortgageInput,
} from "@/src/finance/mortgage";
import { MONTH_NAMES } from "./mortgage-form";

// "Jan 2027" in a stat or the schedule, "January 2027" in a sentence.
function monthYear(date: MonthYear, full = false): string {
  const name = MONTH_NAMES[date.month - 1] ?? "";
  return `${full ? name : name.slice(0, 3)} ${date.year}`;
}

// What a month costs on top of the loan: tax, insurance and HOA every month, and PMI while it's
// charged.
function monthlyCosts(result: Mortgage, pmi: number): number {
  return pmi + result.tax + result.insurance + result.hoa;
}

// The name of the costs on top of the loan, from the ones there are: "Tax, insurance and PMI".
export function costsOnTop(result: Mortgage): string {
  const names = [
    result.tax > 0 && "tax",
    result.insurance > 0 && "insurance",
    result.pmi > 0 && "PMI",
    result.hoa > 0 && "HOA",
  ].filter((name) => typeof name === "string");
  if (names.length === 0) return "Costs on top";
  const [first = "", ...rest] = names;
  const last = rest.pop();
  const listed =
    last === undefined ? first : `${[first, ...rest].join(", ")} and ${last}`;
  return `${listed.charAt(0).toUpperCase()}${listed.slice(1)}`;
}

export type YearCosts = {
  year: number;
  principal: number;
  interest: number;
  // Tax, insurance, PMI and HOA paid that year.
  costs: number;
  balance: number;
  // The month in this year from which PMI can be dropped on request, and its last month.
  askPmi: number | null;
  lastPmi: number | null;
};

// Each year of the schedule with what it pays on top of the loan. A year that starts or ends
// partway, when the first payment isn't in January, pays those costs only for its months.
export function yearCosts(result: Mortgage): YearCosts[] {
  const ask =
    result.pmiAskAfter === null ? null : result.months[result.pmiAskAfter - 1];
  const last =
    result.pmiMonths > 0 ? result.months[result.pmiMonths - 1] : undefined;
  return result.years.map((year) => {
    const months = result.months.filter((m) => m.date.year === year.year);
    const steady = monthlyCosts(result, 0) * months.length;
    return {
      year: year.year,
      principal: year.principal,
      interest: year.interest,
      costs: steady + year.pmi,
      balance: year.balance,
      askPmi: ask && ask.date.year === year.year ? ask.date.month : null,
      lastPmi: last && last.date.year === year.year ? last.date.month : null,
    };
  });
}

// How the month's cost is built (R14, D7), as the design system's split bar: every part named
// with its amount, the parts adding up to the month the sentence states. PMI, which goes away, is
// striped.
export function MonthSplit({ result }: { result: Mortgage }) {
  const parts = [
    {
      key: "loan",
      label: "Loan and interest",
      amount: result.payment,
      tone: "bg-chart-1",
    },
    {
      key: "tax",
      label: "Property tax",
      amount: result.tax,
      tone: "bg-chart-4",
    },
    {
      key: "insurance",
      label: "Insurance",
      amount: result.insurance,
      tone: "bg-chart-2",
    },
    { key: "pmi", label: "PMI", amount: result.pmi, tone: null },
    { key: "hoa", label: "HOA", amount: result.hoa, tone: "bg-chart-5" },
  ].filter((part) => part.amount > 0);
  const rounded = allocateRounded(parts.map((part) => part.amount));
  const total = rounded.reduce((sum, amount) => sum + amount, 0);
  if (total <= 0) {
    return (
      <p>With no loan and no costs entered, there&apos;s nothing to pay.</p>
    );
  }
  return (
    <SplitBar
      caption={`Your ${formatDollars(total)} month`}
      parts={parts.map((part, index) => ({
        ...part,
        amount: rounded[index] ?? 0,
      }))}
    />
  );
}

// The answer's numbers beside the fields: what closing takes, when PMI ends, the interest, the
// payoff, and everything paid over the loan, with the cash at closing.
export function MortgageAnswer({
  input,
  result,
}: {
  input: MortgageInput;
  result: Mortgage;
}) {
  const lastPmi = result.months[result.pmiMonths - 1];
  const askPmi =
    result.pmiAskAfter === null ? null : result.months[result.pmiAskAfter - 1];
  return (
    <>
      <dl className="grid grid-cols-2 gap-2.5">
        <Stat
          label="Cash at closing"
          value={formatDollars(result.closing.cash)}
          sub={`${formatDollars(result.closing.down)} down, ${formatDollars(result.closing.costs)} in closing costs`}
        />
        {lastPmi && (
          <Stat
            label="PMI ends"
            value={monthYear(lastPmi.date)}
            sub={
              askPmi
                ? `You can ask to drop it from ${monthYear(askPmi.date)}`
                : "On its own, halfway through the loan"
            }
          />
        )}
        <Stat
          label="Total interest"
          value={formatDollars(result.totals.interest)}
          sub={`On a ${formatDollars(result.loan)} loan`}
        />
        <Stat
          label="Paid off"
          value={result.payoff ? monthYear(result.payoff) : "No loan"}
          sub={`After ${result.months.length} payments`}
        />
        <div
          data-field="green"
          data-raised
          className="col-span-full flex flex-col gap-0.5 rounded-xl px-4 pt-2.5 pb-2"
        >
          <dt className="text-base leading-snug">
            Everything you&apos;d pay over {input.years} years, with the cash at
            closing
          </dt>
          <dd data-type="amount-lg">
            {formatDollars(result.totals.all + result.closing.cash)}
          </dd>
          <dd className="text-base leading-snug">
            {formatDollars(result.closing.cash)} at closing, and{" "}
            {formatDollars(result.totals.all)} in payments.
          </dd>
        </div>
      </dl>
      <p className="text-base text-muted-foreground">
        This is an estimate. A lender&apos;s Loan Estimate has its figures for
        you, and the Closing Disclosure has the final ones.
      </p>
    </>
  );
}

// The calculator's tables and the rest of its numbers, each closed at first (U15): the
// schedule, the chart's equivalent (R22); the totals over the whole loan; and paying every two
// weeks.
export function MortgageExplainers({
  input,
  result,
  fast,
  costsLabel,
}: {
  input: MortgageInput;
  result: Mortgage;
  fast: Biweekly;
  costsLabel: string;
}) {
  const columns = [
    { key: "principal", label: "To the loan" },
    { key: "interest", label: "Interest" },
    { key: "costs", label: costsLabel },
    { key: "balance", label: "Still owed" },
  ];
  const lastPmi = result.months[result.pmiMonths - 1];
  const askPmi =
    result.pmiAskAfter === null ? null : result.months[result.pmiAskAfter - 1];
  const downShare = Math.round((input.down / input.price) * 1000) / 10;

  return (
    <>
      {result.months.length > 0 && (
        <Explainer title="The schedule, year by year">
          <p>
            Each payment covers the month&apos;s interest first, so early
            payments go more to interest. Each year a little more goes to the
            loan itself.
          </p>
          <ResultTable
            caption="Year by year"
            rowHeader="Year"
            columns={columns}
            rows={yearCosts(result).map((year) => ({
              label: String(year.year),
              values: [year.principal, year.interest, year.costs, year.balance],
            }))}
          />
          <details className="space-y-4">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
              See every month
            </summary>
            <ResultTable
              caption="Month by month"
              rowHeader="Month"
              columns={columns}
              rows={result.months.map((month) => ({
                label: monthYear(month.date),
                values: [
                  month.principal,
                  month.interest,
                  monthlyCosts(result, month.pmi),
                  month.balance,
                ],
              }))}
            />
          </details>
        </Explainer>
      )}

      <Explainer title="Over the whole loan">
        {lastPmi && (
          <p>
            PMI ends on its own after {formatSpan(result.pmiMonths)}: the last
            one is in {monthYear(lastPmi.date, true)}. Then the month costs{" "}
            {formatDollars(result.monthly - result.pmi)}.
            {askPmi && (
              <>
                {" "}
                You can ask your lender to drop it sooner, from{" "}
                {monthYear(askPmi.date, true)}, when you&apos;ll owe 80% of the
                price.
              </>
            )}
          </p>
        )}
        <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat
            label="Down payment"
            value={`${formatDollars(input.down)} (${downShare}%)`}
          />
          <Stat label="Loan" value={formatDollars(result.loan)} />
          <Stat
            label="The first year, in all"
            value={formatDollars(result.monthly * 12)}
          />
          <Stat label="Total PMI" value={formatDollars(result.totals.pmi)} />
          <Stat label="Total tax" value={formatDollars(result.totals.tax)} />
          <Stat
            label="Total insurance"
            value={formatDollars(result.totals.insurance)}
          />
          {result.totals.hoa > 0 && (
            <Stat label="Total HOA" value={formatDollars(result.totals.hoa)} />
          )}
        </dl>
        <WhereItGoes result={result} />
      </Explainer>

      {result.loan > 0 && (
        <Explainer
          title="Every two weeks instead"
          teaser={`saves ${formatDollars(fast.interestSaved)}`}
        >
          <p>
            Paying half the monthly payment every two weeks makes 26 half
            payments a year: one extra monthly payment, without noticing it.
          </p>
          <dl className="grid grid-cols-2 gap-2.5">
            <Stat
              label="Each month"
              value={formatDollars(result.payment)}
              sub={`Paid off in ${formatSpan(result.months.length)}`}
            />
            <Stat
              label="Every two weeks"
              value={formatDollars(fast.payment)}
              sub={`Paid off in ${formatSpan(fast.months)}`}
            />
            <div
              data-field="green"
              data-raised
              className="col-span-full flex flex-col gap-0.5 rounded-xl px-4 pt-2.5 pb-2"
            >
              <dt className="text-base leading-snug">
                Every two weeks saves {formatSpan(fast.monthsSaved)} and
              </dt>
              <dd data-type="amount-lg">
                {formatDollars(fast.interestSaved)} in interest
              </dd>
            </div>
          </dl>
          <p className="text-base text-muted-foreground">
            This assumes your lender applies each half payment the day it
            arrives. Some two-week programs charge fees and hold the halves
            until the month&apos;s end. One extra payment a year, made yourself,
            saves nearly as much.
          </p>
        </Explainer>
      )}
    </>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-muted px-3.5 pt-2.5 pb-2">
      <dt className="text-base leading-snug">{label}</dt>
      <dd className="font-extrabold font-heading text-2xl leading-tight">
        {value}
      </dd>
      {sub && (
        <dd className="text-muted-foreground text-sm leading-snug">{sub}</dd>
      )}
    </div>
  );
}

type SplitPart = {
  key: string;
  label: string;
  amount: number;
  // A chart colour's class, or null for a part that goes away, which is striped.
  tone: string | null;
};

// One amount split by where it goes, as one bar (the design system's SplitBar). Every part has
// its name and amount in the key, so colour never carries it alone (R22).
function SplitBar({
  caption,
  parts,
  shares = false,
}: {
  caption: string;
  parts: readonly SplitPart[];
  // Each part's share of the whole, after its amount.
  shares?: boolean;
}) {
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  return (
    <figure className="space-y-2.5">
      <figcaption className="font-extrabold">{caption}</figcaption>
      <div
        aria-hidden="true"
        data-raised
        className="flex h-10 gap-1 overflow-hidden rounded-full"
      >
        {parts.map((part) => (
          <span
            key={part.key}
            data-stripes={part.tone === null || undefined}
            className={part.tone ?? undefined}
            data-share
            style={{ "--share": part.amount } as CSSProperties}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-base">
        {parts.map((part) => (
          <li key={part.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              data-stripes={part.tone === null || undefined}
              className={`size-4 shrink-0 rounded-full ${part.tone ?? ""}`}
            />
            <span>
              {part.label}{" "}
              <strong>
                {formatDollars(part.amount)}
                {shares && ` (${Math.round((part.amount / total) * 100)}%)`}
              </strong>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

// Every payment over the loan's life, split by where it goes.
function WhereItGoes({ result }: { result: Mortgage }) {
  const parts = [
    { key: "loan", label: "The loan", amount: result.loan, tone: "bg-chart-1" },
    {
      key: "interest",
      label: "Interest",
      amount: result.totals.interest,
      tone: "bg-chart-3",
    },
    { key: "pmi", label: "PMI", amount: result.totals.pmi, tone: null },
    { key: "tax", label: "Tax", amount: result.totals.tax, tone: "bg-chart-4" },
    {
      key: "insurance",
      label: "Insurance",
      amount: result.totals.insurance,
      tone: "bg-chart-2",
    },
    { key: "hoa", label: "HOA", amount: result.totals.hoa, tone: "bg-chart-5" },
  ].filter((part) => part.amount > 0);
  if (parts.length === 0) return null;
  return <SplitBar caption="Where the payments go" parts={parts} shares />;
}
