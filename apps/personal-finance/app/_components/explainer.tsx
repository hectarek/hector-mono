import type { ReactNode } from "react";

// What a reader needs only sometimes, closed at first (U15): a calculator's tables, how it
// works, what it leaves out, where to go further. A native <details>, so it opens by keyboard,
// before the page's code loads and in a phone too old to run it (R18). Its title is the
// section's heading; a teaser, such as what paying every two weeks saves, sits beside it.
export function Explainer({
  title,
  teaser,
  children,
}: {
  title: string;
  teaser?: string;
  children: ReactNode;
}) {
  return (
    <details
      data-raised
      className="group rounded-xl border-3 border-foreground bg-card"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4.5 py-2 [&::-webkit-details-marker]:hidden">
        <h2 className="flex-1 font-extrabold font-heading text-xl leading-tight">
          {title}
        </h2>
        {teaser && (
          <span className="text-right font-extrabold text-base text-muted-foreground">
            {teaser}
          </span>
        )}
        <svg
          aria-hidden="true"
          viewBox="0 0 22 22"
          className="size-5.5 shrink-0"
        >
          <path
            d="M3 11 H19"
            className="stroke-current stroke-3"
            strokeLinecap="round"
          />
          <path
            d="M11 3 V19"
            className="stroke-current stroke-3 group-open:hidden"
            strokeLinecap="round"
          />
        </svg>
      </summary>
      <div className="space-y-4 px-4.5 pt-1 pb-5">{children}</div>
    </details>
  );
}
