import Link from "next/link";
import { LegalPage, LegalSection } from "@/app/_components/legal-page";
import { metadataForPage } from "@/src/seo";

export const metadata = metadataForPage("terms");

export default function TermsPage() {
  return (
    <LegalPage slug="terms">
      <LegalSection id="terms-what" title="What this site is">
        <p>
          Personal Finance explains money in plain words, with calculators to
          try the numbers. It&apos;s free, it&apos;s for learning, and you
          don&apos;t need an account to use it.
        </p>
      </LegalSection>

      <LegalSection id="terms-not-advice" title="It isn't advice">
        <p>
          Nothing here is financial, tax, legal or investment advice. It
          doesn&apos;t know your situation. Before a big money decision, talk to
          someone qualified who does, such as a financial planner or a housing
          counselor.
        </p>
      </LegalSection>

      <LegalSection id="terms-estimates" title="The numbers are estimates">
        <p>
          Every calculator shows an estimate from the numbers you give it and
          the rules it states on its page. Real returns go up and down, rates
          and fees vary by lender, and taxes and prices change. For your own
          figures, go to a lender&apos;s Loan Estimate (and its Closing
          Disclosure for the final ones), your bank, or a tax form.
        </p>
      </LegalSection>

      <LegalSection id="terms-no-promise" title="No promises">
        <p>
          The site is offered as it is. We work to keep it correct, but we
          can&apos;t promise it&apos;s free of mistakes or always available, and
          we aren&apos;t responsible for decisions made using it.
        </p>
      </LegalSection>

      <LegalSection id="terms-links" title="Other sites">
        <p>
          Some pages link to other sites. They have their own terms and privacy
          rules, and we don&apos;t control them.
        </p>
      </LegalSection>

      <LegalSection id="terms-changes" title="Changes">
        <p>
          These terms may change. The date at the top says when they last did.
          How the site treats your information is on the{" "}
          <Link
            href="/privacy"
            className="font-extrabold underline decoration-3 decoration-accent underline-offset-4"
          >
            privacy page
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
