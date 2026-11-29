import { Band } from "@/app/_components/band";
import { sitePage } from "@/src/content/pages";
import { wordsInOrder } from "@/src/content/words";
import { metadataForPage } from "@/src/seo";

export const metadata = metadataForPage("words");

const WORDS_PAGE = sitePage("words");

export default function WordsPage() {
  return (
    <>
      <Band look={WORDS_PAGE.look} seed="words">
        <h1 data-type="page-title-sm" className="pt-2">
          {WORDS_PAGE.title}
        </h1>
        <p>{WORDS_PAGE.summary}</p>
      </Band>
      <dl className="space-y-4 px-6 pt-2 pb-10">
        {wordsInOrder().map(({ slug, entry }) => (
          <div
            key={slug}
            id={slug}
            className="scroll-mt-20 space-y-1 border-border border-t-3 pt-4 first:border-t-0 first:pt-0"
          >
            <dt data-type="tile-title">{entry.word}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
