import type { ReactNode } from "react";

// A calculator you learn by doing (R27, KTD17): the answer and its chart stay in view while the
// reader changes a field, so a change shows at once. On a phone the panel sticks under the site
// header and the fields scroll beneath it; from 768px the fields and the panel sit side by side,
// and the panel sticks as the fields scroll. Everything that explains the answer (its parts, the
// table, the notes) comes after both. The panel comes first in the page's order, so a screen
// reader meets the answer before the fields that change it.
export function CalculatorLayout({
  panel,
  fields,
  children,
}: {
  panel: ReactNode;
  fields: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-label="Try it" className="space-y-8">
      <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
        <div className="sticky top-14 z-10 -mx-6 space-y-3 border-border border-b-3 bg-card px-6 pt-3 pb-4 md:order-2 md:top-20 md:mx-0 md:border-b-0 md:px-0 md:pt-0">
          {panel}
        </div>
        <div className="space-y-4 pt-4 md:order-1 md:pt-0">{fields}</div>
      </div>
      {children}
    </section>
  );
}
