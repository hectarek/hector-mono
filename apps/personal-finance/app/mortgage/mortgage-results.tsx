import type { CSSProperties } from "react";
import { ResultTable } from "@/app/_components/calculator/chart-and-table";
import { ResultParts } from "@/app/_components/calculator/result-parts";
import { allocateRounded, formatDollars } from "@/src/finance/format";
import {
  type Biweekly,
  formatSpan,
  type MonthYear,
  type Mortgage,
  type MortgageInput,
} from "@/src/finance/mortgage";
import { MONTH_NAMES } from "./mortgage-form";

// "Jan 2027" in the schedule, "January 2027" in a sentence.
function monthYear(date: MonthYear, full = false): string {
  const name = MONTH_NAMES[date.month - 1] ?? "";
  return `${full ? name : name.slice(0, 3)} ${date.year}`;
}

// The schedule's columns, the same for every year and every month.
const SCHEDULE_COLUMNS = [
  { key: "principal", label: "To the loan" },
  { key: "interest", label: "Interest" },
  { key: "pmi", label: "PMI" },
  { key: "balance", label: "Still owed" },
];

// Everything under the fields that explains the answer: how the month's cost is built, when PMI
// ends, what closing takes, the totals, where the payments go, paying every two weeks, and the
// schedules. The chart in the panel shows the same schedule; the tables carry its numbers (R22).
export function MortgageResults({
  input,
  result,
  fast,
}: {
  input: MortgageInput;
  result: Mortgage;
  fast: Biweekly;
}) {
  const monthlyParts = [
    { label: "Principal and interest", amount: result.payment },
    { label: "PMI", amount: result.pmi },
    { label: "Property tax", amount: result.tax },
    { label: "Home insurance", amount: result.insurance },
    { label: "HOA", amount: result.hoa },
  ].filter((part) => part.amount > 0);
  const rounded = allocateRounded(monthlyParts.map((part) => part.amount));
  const lastPmi = result.months[result.pmiMonths - 1];
  const askPmi =
    result.pmiAskAfter === null ? null : result.months[result.pmiAskAfter - 1];
  const downShare = Math.round((input.down / input.price) * 1000) / 10;

  return (
    <div className="space-y-10">
      <section aria-labelledby="mortgage-each-month" className="space-y-3">
        <h2 id="mortgage-each-month" data-type="section-title">
          Each month
        </h2>
        {monthlyParts.length > 0 ? (
          <ResultParts
            parts={monthlyParts.map((part, index) => ({
              label: part.label,
              amount: rounded[index] ?? 0,
            }))}
            totalLabel="Each month, in all"
          />
        ) : (
          <p>With no loan and no costs entered, there&apos;s nothing to pay.</p>
        )}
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
        <p data-raised className="rounded-xl bg-secondary px-4.5 py-4">
          <strong>{formatDollars(result.closing.cash)} at closing:</strong>{" "}
          {formatDollars(result.closing.down)} down, plus about{" "}
          {formatDollars(result.closing.costs)} in closing costs.
        </p>
        <p className="text-base text-muted-foreground">
          This is an estimate. A lender&apos;s Loan Estimate has its figures for
          you, and the Closing Disclosure has the final ones.
        </p>
      </section>

      <section aria-labelledby="mortgage-totals" className="space-y-3">
        <h2 id="mortgage-totals" data-type="section-title">
          Over the whole loan
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          <Stat
            label="Down payment"
            value={`${formatDollars(input.down)} (${downShare}%)`}
          />
          <Stat label="Loan" value={formatDollars(result.loan)} />
          <Stat
            label="Paid off"
            value={result.payoff ? monthYear(result.payoff, true) : "No loan"}
          />
          <Stat
            label="Total interest"
            value={formatDollars(result.totals.interest)}
          />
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
          <div
            data-field="green"
            data-raised
            className="col-span-full flex flex-col gap-1 rounded-xl px-4 pt-3 pb-2"
          >
            <dt className="text-base leading-snug">
              Everything you&apos;d pay over {input.years} years, with the cash
              at closing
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
        <WhereItGoes result={result} />
      </section>

      {result.loan > 0 && (
        <section aria-labelledby="mortgage-biweekly" className="space-y-3">
          <h2 id="mortgage-biweekly" data-type="section-title">
            Every two weeks instead
          </h2>
          <p>
            Paying half the monthly payment every two weeks makes 26 half
            payments a year: one extra monthly payment, without noticing it.
          </p>
          <p className="text-base text-muted-foreground">
            This assumes your lender applies each half payment the day it
            arrives. Some two-week programs charge fees and hold the halves
            until the month&apos;s end. One extra payment a year, made yourself,
            saves nearly as much.
          </p>
          <dl className="grid grid-cols-2 gap-3">
            <Stat
              label="Each month"
              value={`${formatDollars(result.payment)}, paid off in ${formatSpan(result.months.length)}`}
            />
            <Stat
              label="Every two weeks"
              value={`${formatDollars(fast.payment)}, paid off in ${formatSpan(fast.months)}`}
            />
            <div
              data-field="green"
              data-raised
              className="col-span-full flex flex-col gap-1 rounded-xl px-4 pt-3 pb-2"
            >
              <dt className="text-base leading-snug">
                Every two weeks saves {formatSpan(fast.monthsSaved)} and
              </dt>
              <dd data-type="amount-lg">
                {formatDollars(fast.interestSaved)} in interest
              </dd>
            </div>
          </dl>
        </section>
      )}

      {result.months.length > 0 && (
        <section aria-labelledby="mortgage-schedule" className="space-y-4">
          <h2 id="mortgage-schedule" data-type="section-title">
            The schedule
          </h2>
          <p>
            Each payment covers the month&apos;s interest first, so early
            payments go more to interest. Each year a little more goes to the
            loan itself.
          </p>
          <ResultTable
            caption="Year by year"
            rowHeader="Year"
            columns={SCHEDULE_COLUMNS}
            rows={result.years.map((year) => ({
              label: String(year.year),
              values: [year.principal, year.interest, year.pmi, year.balance],
            }))}
          />
          <details className="group space-y-4">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
              See every month
            </summary>
            <ResultTable
              caption="Month by month"
              rowHeader="Month"
              columns={SCHEDULE_COLUMNS}
              rows={result.months.map((month) => ({
                label: monthYear(month.date),
                values: [
                  month.principal,
                  month.interest,
                  month.pmi,
                  month.balance,
                ],
              }))}
            />
          </details>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl bg-muted px-4 pt-3 pb-2">
      <dt className="text-base leading-snug">{label}</dt>
      <dd className="font-extrabold font-heading text-xl leading-tight">
        {value}
      </dd>
    </div>
  );
}

// Every payment over the loan's life, as one bar split by where it goes (the design system's
// SplitBar). A part that goes away, PMI, is striped; every part has its name and amount in the
// legend, so color never carries it alone (R22).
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
    {
      key: "tax",
      label: "Tax",
      amount: result.totals.tax,
      tone: "bg-chart-4",
    },
    {
      key: "insurance",
      label: "Insurance",
      amount: result.totals.insurance,
      tone: "bg-chart-2",
    },
    { key: "hoa", label: "HOA", amount: result.totals.hoa, tone: "bg-chart-5" },
  ].filter((part) => part.amount > 0);
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  if (total <= 0) return null;

  return (
    <figure className="space-y-3">
      <figcaption className="font-extrabold">Where the payments go</figcaption>
      <div
        aria-hidden="true"
        data-raised
        className="flex h-12 gap-1 overflow-hidden rounded-full"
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
                {formatDollars(part.amount)} (
                {Math.round((part.amount / total) * 100)}%)
              </strong>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
