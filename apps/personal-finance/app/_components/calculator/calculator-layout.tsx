import type { ReactNode } from "react";
import { OldBrowserNote } from "./old-browser-note";
import { ResultSentence } from "./result-sentence";

// A calculator you learn by doing (R27, KTD17), laid out as Hector approved on 2026-12-01 (U15,
// the design canvas's "Calculator layout" page).
//
// On a phone, one column: the sentence and the chart stick under the site header while the
// fields scroll beneath them, so a change shows at once. Then the chart's title and key, the
// answer's top part (such as the month's split), the fields, and the answer's other numbers.
// From 1024px the page is wider (data-wide): the title and key, then the chart across the page,
// then the fields with the answer beside them, which sticks as the fields scroll.
//
// The sentence is drawn twice, once for each width, both hidden from screen readers; they hear
// it once, from the announcer in the panel (R23). In the document, the answer comes before the
// fields, so a screen reader meets it before the fields that change it.
export function CalculatorLayout({
  message,
  spoken,
  hidden,
  caption,
  chart,
  answerTop,
  answer,
  fields,
  children,
}: {
  // The headline sentence, or the fix a field needs (R14, R16).
  message: string;
  // What's announced, when it says more than the sentence.
  spoken?: string;
  // True while a field is wrong: the numbers keep their place but don't show (R16, KTD12).
  hidden: boolean;
  caption: ReactNode;
  chart: ReactNode;
  // On a phone, before the fields: the answer's split, if it has one.
  answerTop?: ReactNode;
  // On a phone, after the fields: the answer's numbers.
  answer: ReactNode;
  fields: ReactNode;
  // The closed accordions: tables and explanations.
  children?: ReactNode;
}) {
  const sentence = <SentenceBox message={message} />;
  return (
    <>
      <section
        aria-label="Try it"
        data-wide
        className="flex flex-col gap-4 lg:grid lg:grid-cols-5 lg:gap-x-8 lg:gap-y-4"
      >
        <div className="sticky top-14 z-10 order-1 -mx-6 space-y-3 border-border border-b-3 bg-card px-6 pt-3 pb-3 lg:static lg:order-none lg:col-span-5 lg:row-start-2 lg:mx-0 lg:border-b-0 lg:p-0">
          <div className="lg:hidden">{sentence}</div>
          <ResultSentence message={message} spoken={spoken} shown={false} />
          <OldBrowserNote />
          <Numbers hidden={hidden}>{chart}</Numbers>
        </div>
        <div className="order-2 lg:order-none lg:col-span-5 lg:row-start-1">
          {caption}
        </div>
        <div className="contents lg:sticky lg:top-20 lg:col-span-2 lg:col-start-4 lg:row-start-3 lg:flex lg:flex-col lg:gap-4 lg:self-start">
          <div className="hidden lg:block">{sentence}</div>
          {answerTop && (
            <div className="order-3 lg:order-none">
              <Numbers hidden={hidden}>{answerTop}</Numbers>
            </div>
          )}
          <div className="order-5 lg:order-none">
            <Numbers hidden={hidden}>{answer}</Numbers>
          </div>
        </div>
        <div className="order-4 space-y-4 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-3">
          {fields}
        </div>
      </section>
      {children && (
        <div className="space-y-3">
          <Numbers hidden={hidden}>{children}</Numbers>
        </div>
      )}
    </>
  );
}

// The page's answer, raised on green. Screen readers hear the announcer instead.
function SentenceBox({ message }: { message: string }) {
  return (
    <p
      aria-hidden="true"
      data-field="green"
      data-raised
      className="rounded-xl px-5 py-3 font-extrabold text-xl"
    >
      {message}
    </p>
  );
}

// While a field is empty or out of range, the numbers keep their height, so the page doesn't
// jump, but are hidden (visibility: hidden), so no stale figure can be seen or read (R16, KTD12).
function Numbers({
  hidden,
  children,
}: {
  hidden: boolean;
  children: ReactNode;
}) {
  return (
    <div className={hidden ? "invisible space-y-4" : "space-y-4"}>
      {children}
    </div>
  );
}
