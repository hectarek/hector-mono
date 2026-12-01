import Link from "next/link";
import { SITE_NAME } from "@/src/site";

const LINK =
  "inline-flex min-h-11 items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4";

// Stays at the top, so a reader who lands deep from a texted link can always reach the rest.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-foreground border-b-3 bg-card">
      <nav
        aria-label="Site"
        data-column
        className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5"
      >
        <Link
          href="/"
          className="inline-flex min-h-14 items-center font-extrabold font-heading text-2xl"
        >
          {SITE_NAME}
        </Link>
        <div className="flex gap-4 text-base">
          <Link href="/#topics" className={LINK}>
            Topics
          </Link>
          <Link href="/words" className={LINK}>
            Words
          </Link>
        </div>
      </nav>
    </header>
  );
}
