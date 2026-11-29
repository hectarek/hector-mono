import type { ReactNode } from "react";
import { Band } from "@/app/_components/band";
import { LEGAL_UPDATED, sitePage } from "@/src/content/pages";
import { formatDate } from "@/src/finance/format";

// The terms and the privacy page: the page's band, the date it last changed, then its sections.
export function LegalPage({
  slug,
  children,
}: {
  slug: "terms" | "privacy";
  children: ReactNode;
}) {
  const page = sitePage(slug);
  return (
    <>
      <Band look={page.look} seed={page.slug}>
        <h1 data-type="page-title" className="pt-2">
          {page.title}
        </h1>
        <p>{page.summary}</p>
      </Band>
      <div className="space-y-8 px-6 pt-2 pb-10">
        <p className="text-base text-muted-foreground">
          Updated {formatDate(LEGAL_UPDATED)}.
        </p>
        {children}
      </div>
    </>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} data-type="section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}
