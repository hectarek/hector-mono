import { Band } from "@/app/_components/band";
import { ResourceItem } from "@/app/_components/resource-item";
import { Sticker } from "@/app/_components/sticker";
import { sitePage } from "@/src/content/pages";
import { RESOURCES } from "@/src/content/resources";
import { metadataForPage } from "@/src/seo";
import { GrowthCalculator } from "./growth-calculator";

export const metadata = metadataForPage("compound-growth");

const PAGE = sitePage("compound-growth");

// The outside tool for going further (R17), from the resources list. A renamed entry fails the
// build rather than dropping the link.
function furtherResource() {
  const resource = RESOURCES.find(
    (r) => r.title === "Compound Interest Calculator",
  );
  if (!resource) {
    throw new Error(
      'No "Compound Interest Calculator" in src/content/resources.ts',
    );
  }
  return resource;
}

export default function CompoundGrowthPage() {
  return (
    <>
      <Band
        look={PAGE.look}
        seed={PAGE.slug}
        art={
          PAGE.look.sticker && (
            <Sticker name={PAGE.look.sticker} width={84} lean="right" />
          )
        }
      >
        <h1 data-type="page-title-sm" className="pt-2">
          {PAGE.title}
        </h1>
      </Band>

      <div className="space-y-12 px-6 pt-2 pb-10">
        <p>
          Money you invest can earn a return: a gain each year, as a percent of
          what&apos;s there. The next year, that gain earns a return too. This
          is compound growth, and over many years it does most of the work.
        </p>

        <GrowthCalculator />

        <section aria-labelledby="growth-how-it-works" className="space-y-3">
          <h2 id="growth-how-it-works" data-type="section-title">
            How this works
          </h2>
          <p>
            This adds the return once a year. A yearly deposit goes in at the
            start of each year. A monthly deposit goes in at the end of each
            month, and until the year ends it earns simple interest: interest on
            the deposit alone. Then everything earns the year&apos;s return
            together.
          </p>
          <p>
            A yearly return already counts growth added each month or each day
            along the way, so an account&apos;s APY or a long-run average can be
            typed in as it is. Some calculators split the yearly rate into 12
            monthly rates and add them up month by month, which works out to a
            higher yearly rate: 7% becomes about 7.23%. So they show more: about
            4% more for $200 a month over 30 years at 7%, and 17% more over 40
            years at 11%.
          </p>
        </section>

        <section aria-labelledby="growth-left-out" className="space-y-3">
          <h2 id="growth-left-out" data-type="section-title">
            What this leaves out
          </h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Ups and downs. Real investments have good years and bad ones. This
              uses the same return every year.
            </li>
            <li>Taxes and fees, which take some of the growth.</li>
            <li>
              Raises. Your deposit stays the same number of dollars every year,
              so in today&apos;s dollars each one is worth a little less than
              the last.
            </li>
          </ul>
        </section>

        <section aria-labelledby="growth-go-further" className="space-y-4">
          <h2 id="growth-go-further" data-type="section-title">
            Go further
          </h2>
          <ul>
            <ResourceItem resource={furtherResource()} />
          </ul>
        </section>
      </div>
    </>
  );
}
