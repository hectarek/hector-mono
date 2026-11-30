import { Band } from "@/app/_components/band";
import { ResourceItem } from "@/app/_components/resource-item";
import { Sticker } from "@/app/_components/sticker";
import { Word } from "@/app/_components/word";
import { sitePage } from "@/src/content/pages";
import { RESOURCES } from "@/src/content/resources";
import { metadataForPage } from "@/src/seo";
import { RentOrBuyCalculator } from "./rent-or-buy-calculator";

export const metadata = metadataForPage("rent-or-buy");

const PAGE = sitePage("rent-or-buy");

// The outside tools for going further (R17), from the resources list. A renamed entry fails the
// build rather than dropping the link.
function resource(title: string) {
  const found = RESOURCES.find((r) => r.title === title);
  if (!found) throw new Error(`No "${title}" in src/content/resources.ts`);
  return found;
}

export default function RentOrBuyPage() {
  return (
    <>
      <Band
        look={PAGE.look}
        seed={PAGE.slug}
        art={
          PAGE.look.sticker && (
            <Sticker name={PAGE.look.sticker} width={92} lean="right" />
          )
        }
      >
        <h1 data-type="page-title-sm" className="pt-2">
          {PAGE.title}
        </h1>
      </Band>

      <div className="space-y-12 px-6 pt-2 pb-10">
        <p>
          Rent against a <Word slug="mortgage">mortgage</Word> payment
          isn&apos;t the whole story. Buying takes a{" "}
          <Word slug="down-payment">down payment</Word> and{" "}
          <Word slug="closing-costs">closing costs</Word> up front, adds upkeep
          and tax, and pays some of it back when you sell. Renting leaves that
          money free to grow. This adds it all up for the years you&apos;d stay.
        </p>

        <RentOrBuyCalculator />

        <section
          aria-labelledby="rent-or-buy-how-it-works"
          className="space-y-3"
        >
          <h2 id="rent-or-buy-how-it-works" data-type="section-title">
            How this works
          </h2>
          <p>
            Each side adds up what it pays: up front, then every month. Rent
            rises by the increase you set, and the owner&apos;s insurance, HOA,
            utilities and upkeep rise with inflation.
          </p>
          <p>
            Money you spend can&apos;t grow. So each side also counts what its
            money could have earned invested, at the return you set, after{" "}
            <Word slug="capital-gains-tax">capital gains tax</Word>. That&apos;s
            its <Word slug="opportunity-cost">opportunity cost</Word>.
          </p>
          <p>
            Then each side takes off what comes back: the renter&apos;s deposit,
            or what selling leaves the owner after selling costs, the rest of
            the loan and any tax on the gain.
          </p>
          <p>
            Owners can deduct mortgage <Word slug="interest">interest</Word> and{" "}
            <Word slug="property-tax">property tax</Word>, but listing them
            saves tax only on the part of all their deductions above the{" "}
            <Word slug="standard-deduction">standard deduction</Word>. So this
            counts only that part, at your{" "}
            <Word slug="tax-bracket">tax bracket</Word>.
          </p>
          <p>
            Every total is in{" "}
            <Word slug="todays-dollars">today&apos;s dollars</Word>, as
            NerdWallet shows it, so renting and buying compare fairly for the
            same stay.
          </p>
        </section>

        <section aria-labelledby="rent-or-buy-sources" className="space-y-3">
          <h2 id="rent-or-buy-sources" data-type="section-title">
            Where this comes from
          </h2>
          <p>
            This is our own version of NerdWallet&apos;s Rent vs. Buy
            Calculator, which works much like The New York Times&apos;
            rent-or-buy calculator. It uses NerdWallet&apos;s rules, with four
            changes:
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              The loan works as it does on our mortgage page, so the same home
              costs the same on both: <Word slug="pmi">PMI</Word> ends on its
              own when you owe 78% of the price, or halfway through the loan.
            </li>
            <li>
              Closing costs are a share of the price, as on the mortgage page,
              not of the loan.
            </li>
            <li>
              NerdWallet gives every owner a tax break on all their interest and
              property tax. This counts only what passes the standard deduction.
              If your other deductions already pass it, put them in, and
              you&apos;ll get NerdWallet&apos;s answer.
            </li>
            <li>
              NerdWallet taxes the cash left after you sell and pay off the
              loan. The tax is owed on the gain: the sale price, less selling
              costs, less what you paid. This taxes the gain above the $250,000
              that&apos;s usually tax-free ($500,000 for a married couple filing
              jointly) once you&apos;ve owned the home and lived in it for 2
              years. Sold sooner, all the gain is taxed, and within a year at
              your tax bracket.
            </li>
          </ul>
        </section>

        <section aria-labelledby="rent-or-buy-left-out" className="space-y-3">
          <h2 id="rent-or-buy-left-out" data-type="section-title">
            What this leaves out
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Home prices and investments that swing from year to year. Both
              grow at a steady rate here.
            </li>
            <li>
              Property tax going up over the years. It stays at today&apos;s
              amount, as NerdWallet keeps it.
            </li>
            <li>
              Limits on the tax breaks, which matter for big loans and high
              property taxes.
            </li>
            <li>
              PMI, which from 2026 some owners can deduct too. Leaving it out
              leans the answer a little toward renting.
            </li>
            <li>
              What doesn&apos;t have a price: a landlord who fixes things, the
              freedom to move, or a home that&apos;s yours to change.
            </li>
          </ul>
        </section>

        <section aria-labelledby="rent-or-buy-go-further" className="space-y-4">
          <h2 id="rent-or-buy-go-further" data-type="section-title">
            Go further
          </h2>
          <ul className="space-y-4">
            <ResourceItem resource={resource("Rent vs. Buy Calculator")} />
            <ResourceItem resource={resource("Is It Better to Rent or Buy?")} />
          </ul>
        </section>
      </div>
    </>
  );
}
