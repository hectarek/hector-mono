import { LegalPage, LegalSection } from "@/app/_components/legal-page";
import { metadataForPage } from "@/src/seo";

export const metadata = metadataForPage("privacy");

const LINK =
  "font-extrabold underline decoration-3 decoration-accent underline-offset-4";

export default function PrivacyPage() {
  return (
    <LegalPage slug="privacy">
      <LegalSection id="privacy-typed" title="What you type">
        <p>
          Nothing you type is saved or sent. Every calculator does its math in
          your browser, and the numbers are gone when you close the page. There
          are no accounts and no sign-in.
        </p>
      </LegalSection>

      <LegalSection id="privacy-sharing" title="Sharing a calculation">
        <p>
          A calculator&apos;s Share button puts its numbers into a link, so you
          can send a scenario to someone. That happens only when you tap Share,
          and only you decide where the link goes. The numbers sit after a # in
          the link, a part your browser never sends to this site&apos;s server.
          Like any link, it stays in the history of a browser that opens it.
        </p>
      </LegalSection>

      <LegalSection id="privacy-counts" title="Page counts">
        <p>
          The site counts which pages are opened, using{" "}
          <a
            href="https://vercel.com/docs/analytics/privacy-policy"
            className={LINK}
          >
            Vercel Web Analytics
          </a>
          . It uses no cookies, and it can&apos;t tell who you are or follow you
          to other sites. Each count holds the page&apos;s address (never the
          numbers after a #), the site you came from, a rough location down to
          the city, and your device, its system and your browser, with their
          versions. To count visitors without cookies, Vercel tells visits apart
          for up to a day with a scrambled code made from the request, then
          discards it.
        </p>
      </LegalSection>

      <LegalSection id="privacy-hosting" title="Hosting">
        <p>
          The site is hosted by Vercel. Like any web host, it handles each
          request your browser makes, and may keep short-lived technical logs to
          run and protect the service. The site loads no ads, no trackers and no
          fonts from other companies.
        </p>
      </LegalSection>

      <LegalSection id="privacy-links" title="Other sites">
        <p>
          Links to other sites, such as Khan Academy or the CFPB, take you to
          them. Their own privacy rules apply there.
        </p>
      </LegalSection>

      <LegalSection id="privacy-contact" title="Questions">
        <p>
          Questions about the site can go through{" "}
          <a href="https://hectorfgonzalez.com" className={LINK}>
            hectorfgonzalez.com
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
