import { ResultTable } from "@/app/_components/calculator/chart-and-table";
import { Explainer } from "@/app/_components/explainer";
import {
  allocateRounded,
  formatDollars,
  formatYears,
} from "@/src/finance/format";
import {
  averageMonth,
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

// The answer's numbers beside the fields: what renting and buying each cost over the stay
// picked, in today's dollars, the one that costs less raised on green.
export function RentOrBuyAnswer({ result }: { result: RentOrBuy }) {
  const { chosen } = result;
  const rentToday = Math.round(chosen.rent.total);
  const buyToday = Math.round(chosen.buy.total);
  const over = formatYears(chosen.years);
  const cheaper =
    rentToday === buyToday ? null : rentToday < buyToday ? "rent" : "buy";
  return (
    <>
      <dl className="grid grid-cols-2 gap-2.5">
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
    </>
  );
}

// The calculator's tables, each closed at first (U15): how each total is built, and the
// average month for every stay, the chart's equivalent (R22).
export function RentOrBuyExplainers({ result }: { result: RentOrBuy }) {
  const { chosen } = result;
  const rent = partsAsPaid(chosen.rent);
  const buy = partsAsPaid(chosen.buy);
  const sum = (parts: readonly number[]) =>
    parts.reduce((total, part) => total + part, 0);
  const over = formatYears(chosen.years);

  return (
    <>
      <Explainer title="How each total is built">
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
              values: [
                Math.round(chosen.rent.total),
                Math.round(chosen.buy.total),
              ],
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
      </Explainer>

      <Explainer title="The average month, for every stay">
        <p>
          Buying costs a lot up front, and more again when you sell. The longer
          you stay, the more years share those costs, so buying&apos;s average
          month falls over the first years. Over a long stay it can climb again,
          as what the money could have earned keeps growing.
        </p>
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
      </Explainer>
    </>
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
