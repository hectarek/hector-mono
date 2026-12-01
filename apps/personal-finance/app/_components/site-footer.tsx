import Link from "next/link";

const LINK =
  "inline-flex min-h-11 items-center font-extrabold underline decoration-2 decoration-accent underline-offset-4";

// One short, plain line on what the site is, the promise about what you type (R25), and the
// terms and privacy page (R26, U12).
export function SiteFooter() {
  return (
    <footer
      data-column
      className="mx-auto w-full max-w-3xl px-6 py-6 text-muted-foreground text-sm"
    >
      <p>
        For learning, not financial advice. Nothing you type is saved or sent.
      </p>
      <nav aria-label="About this site" className="flex gap-5">
        <Link href="/terms" className={LINK}>
          Terms
        </Link>
        <Link href="/privacy" className={LINK}>
          Privacy
        </Link>
      </nav>
    </footer>
  );
}
