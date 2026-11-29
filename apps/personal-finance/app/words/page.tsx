import { Band } from "@/app/_components/band";
import { sitePage } from "@/src/content/pages";
import { metadataForPage } from "@/src/seo";
import { WordList } from "./word-list";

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
      <WordList />
    </>
  );
}
