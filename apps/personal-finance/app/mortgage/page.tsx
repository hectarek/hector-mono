import { Band } from "@/app/_components/band";
import { ResourceItem } from "@/app/_components/resource-item";
import { Sticker } from "@/app/_components/sticker";
import { Word } from "@/app/_components/word";
import { sitePage } from "@/src/content/pages";
import { RESOURCES } from "@/src/content/resources";
import { metadataForPage } from "@/src/seo";
import { MortgageCalculator } from "./mortgage-calculator";

export const metadata = metadataForPage("mortgage");

const PAGE = sitePage("mortgage");

// The outside tools for going further (R17), from the resources list. A renamed entry fails the
// build rather than dropping the link.
function resource(title: string) {
  const found = RESOURCES.find((r) => r.title === title);
  if (!found) throw new Error(`No "${title}" in src/content/resources.ts`);
  return found;
}

export default function MortgagePage() {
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
          A <Word slug="mortgage">mortgage</Word> payment is more than the loan.
          Most months also carry <Word slug="property-tax">property tax</Word>,{" "}
          <Word slug="homeowners-insurance">home insurance</Word>, sometimes{" "}
          <Word slug="pmi">PMI</Word> and an <Word slug="hoa">HOA</Word> fee.
          Change any number and watch the month&apos;s cost and the loan&apos;s
          path change with it.
        </p>

        <MortgageCalculator />

        <section aria-labelledby="mortgage-how-it-works" className="space-y-3">
          <h2 id="mortgage-how-it-works" data-type="section-title">
            How this works
          </h2>
          <p>
            Every month pays the same amount toward the loan. Part of it is{" "}
            <Word slug="interest">interest</Word>, worked out on what you still
            owe, and the rest pays down the{" "}
            <Word slug="principal">principal</Word>. You owe the most at the
            start, so early payments go more to interest; on a 30-year loan,
            mostly. This is called <Word slug="amortization">amortization</Word>
            .
          </p>
          <p>
            PMI is charged on a conventional loan when the down payment is under
            20% of the price. You can ask your lender to drop it once the
            loan&apos;s schedule brings what you owe to 80% of the price. It
            ends on its own at 78%, or halfway through the loan, whichever comes
            first. FHA loans have their own insurance, with different rules.
          </p>
          <p>
            Every two weeks means half the monthly payment, 26 times a year.
            That&apos;s one extra monthly payment a year, all of it paying down
            the loan. The savings shown assume your lender applies each half
            payment the day it arrives.
          </p>
        </section>

        <section aria-labelledby="mortgage-left-out" className="space-y-3">
          <h2 id="mortgage-left-out" data-type="section-title">
            What this leaves out
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Rates that change. This is a fixed-rate loan; an adjustable one
              can cost more later.
            </li>
            <li>
              Tax and insurance going up over the years. They&apos;re held at
              today&apos;s amounts.
            </li>
            <li>
              Points, lender fees, your credit score and your down payment,
              which change the rate you&apos;re offered. The example&apos;s rate
              is Freddie Mac&apos;s weekly average, for buyers with about 20%
              down and good credit.
            </li>
          </ul>
        </section>

        <section aria-labelledby="mortgage-go-further" className="space-y-4">
          <h2 id="mortgage-go-further" data-type="section-title">
            Go further
          </h2>
          <ul className="space-y-4">
            <ResourceItem resource={resource("Loan Estimate explainer")} />
            <ResourceItem resource={resource("Mortgage Calculator")} />
          </ul>
        </section>
      </div>
    </>
  );
}
