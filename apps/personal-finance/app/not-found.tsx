import Link from "next/link";
import { Band } from "@/app/_components/band";
import { PAGES } from "@/src/content/pages";
import { TOPICS } from "@/src/content/topics";

// A mistyped or outdated link lands here, with every page listed so the reader can find theirs (R5).
export default function NotFound() {
  return (
    <>
      <Band look={{ field: "kraft", sticker: null }} seed="not-found">
        <h1 data-type="page-title-sm" className="pt-2">
          That page isn&apos;t here
        </h1>
        <p>
          The link may be mistyped, or the page may have moved. Here&apos;s
          everything on the site.
        </p>
      </Band>
      <ul className="px-6 pt-2 pb-10">
        <li>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4"
          >
            Home
          </Link>
        </li>
        {PAGES.map((page) => (
          <li key={page.slug}>
            <Link
              href={`/${page.slug}`}
              className="inline-flex min-h-11 items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4"
            >
              {page.title}
            </Link>
          </li>
        ))}
        {TOPICS.map((topic) => (
          <li key={topic.slug}>
            <Link
              href={`/${topic.slug}`}
              className="inline-flex min-h-11 items-center font-extrabold underline decoration-3 decoration-accent underline-offset-4"
            >
              {topic.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
