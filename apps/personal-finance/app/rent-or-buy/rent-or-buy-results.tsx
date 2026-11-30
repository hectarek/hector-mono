import { ResultTable } from "@/app/_components/calculator/chart-and-table";
import {
  allocateRounded,
  formatDollars,
  formatYears,
} from "@/src/finance/format";
import {
  averageMonth,
  describeBreakEven,
  type PathCost,
  type RentOrBuy,
} from "@/src/finance/rent-or-buy";

// What the money could have earned is the row people miss, so its name says what it is.
const PART_LABELS = [
  "Paid up front",
  "Paid along the way",
  "What that money could have earned",
  "Tax savings",
  "Money back when you leave",
] as const;

// A path's parts as they're paid, signed so they add up to its total, and rounded together so the
// shown parts add up to the shown total (R14).
function partsAsPaid(path: PathCost): number[] {
  return allocateRounded([
    path.upfront,
    path.alongTheWay,
    path.couldHaveEarned,
    -path.taxSavings,
    -path.back,
  ]);
}

// Everything under the fields that explains the answer: the two totals, how each is built, and
// the average a month for every stay, the chart's numbers (R22).
export function RentOrBuyResults({ result }: { result: RentOrBuy }) {
  const { chosen } = result;
  const rent = partsAsPaid(chosen.rent);
  const buy = partsAsPaid(chosen.buy);
  const sum = (parts: readonly number[]) =>
    parts.reduce((total, part) => total + part, 0);
  // The totals in today's dollars, as the headline compares them.
  const rentToday = Math.round(chosen.rent.total);
  const buyToday = Math.round(chosen.buy.total);
  const over = formatYears(chosen.years);
  const cheaper =
    rentToday === buyToday ? null : rentToday < buyToday ? "rent" : "buy";

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <p
          data-raised
          className="rounded-xl bg-secondary px-4.5 py-4 font-extrabold"
        >
          {describeBreakEven(result)}
        </p>
        <p className="text-base text-muted-foreground">
          The chart shows the average month for every stay from 1 to 30 years,
          with your stay marked.
        </p>
      </div>

      <section aria-labelledby="rent-or-buy-totals" className="space-y-3">
        <h2 id="rent-or-buy-totals" data-type="section-title">
          Over {over}
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          <Total
            label={`Renting, over ${over}`}
            amount={rentToday}
            less={cheaper === "rent"}
          />
          <Total
            label={`Buying, over ${over}`}
            amount={buyToday}
            less={cheaper === "buy"}
          />
        </dl>
        <p className="text-base text-muted-foreground">
          In today&apos;s dollars: what each costs, once what you get back is
          taken off.
        </p>
      </section>

      <section aria-labelledby="rent-or-buy-parts" className="space-y-3">
        <h2 id="rent-or-buy-parts" data-type="section-title">
          How each total is built
        </h2>
        <ResultTable
          caption={`Over ${over}`}
          rowHeader="Part"
          columns={[
            { key: "rent", label: "Renting" },
            { key: "buy", label: "Buying" },
          ]}
          rows={[
            ...PART_LABELS.map((label, index) => ({
              label,
              values: [rent[index] ?? 0, buy[index] ?? 0],
            })),
            {
              label: "Total, before inflation is taken out",
              values: [sum(rent), sum(buy)],
            },
            {
              label: "Total, in today's dollars",
              values: [rentToday, buyToday],
            },
          ]}
        />
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <strong>Up front:</strong> the deposit and any broker fee for
            renting; the down payment and closing costs for buying.
          </li>
          <li>
            <strong>Along the way:</strong> rent and renter&apos;s insurance; or
            the mortgage, PMI, tax, insurance, HOA, utilities and upkeep.
          </li>
          <li>
            <strong>What that money could have earned:</strong> every dollar
            paid, if you&apos;d invested it instead. Both sides give that up.
          </li>
          <li>
            <strong>Money back:</strong> the deposit, or what selling the home
            leaves after its costs, the loan and any tax on the gain.
          </li>
          <li>
            <strong>Today&apos;s dollars:</strong> the total shrunk by
            inflation, as NerdWallet does, so renting and buying compare fairly
            for the same stay.
          </li>
        </ul>
      </section>

      <section aria-labelledby="rent-or-buy-by-stay" className="space-y-3">
        <h2 id="rent-or-buy-by-stay" data-type="section-title">
          The longer you stay
        </h2>
        <p>
          Buying costs a lot up front, and more again when you sell. The longer
          you stay, the more years share those costs, so buying&apos;s average
          month falls over the first years. Over a long stay it can climb again,
          as what the money could have earned keeps growing.
        </p>
        <details className="space-y-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4">
            See the average month for every stay
          </summary>
          <ResultTable
            caption="Average cost a month, in today's dollars, by how long you stay"
            rowHeader="Stay"
            columns={[
              { key: "rent", label: "Renting" },
              { key: "buy", label: "Buying" },
            ]}
            rows={result.stays.map((stay) => {
              const month = averageMonth(stay);
              return {
                label: formatYears(stay.years),
                values: [month.rent, month.buy],
              };
            })}
          />
        </details>
      </section>
    </div>
  );
}

function Total({
  label,
  amount,
  less,
}: {
  label: string;
  amount: number;
  less: boolean;
}) {
  return (
    <div
      data-field={less ? "green" : undefined}
      data-raised={less || undefined}
      className={
        less
          ? "flex flex-col justify-between gap-1 rounded-xl px-4 pt-3 pb-2"
          : "flex flex-col justify-between gap-1 rounded-xl bg-muted px-4 pt-3 pb-2"
      }
    >
      <dt className="text-base leading-snug">
        {label}
        {less && (
          <>
            {" "}
            <strong>costs less</strong>
          </>
        )}
      </dt>
      <dd data-type="amount-lg">{formatDollars(amount)}</dd>
    </div>
  );
}
