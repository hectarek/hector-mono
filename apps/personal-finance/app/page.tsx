import { Band } from "@/app/_components/band";
import { Sticker } from "@/app/_components/sticker";
import { Tile, TopicTile } from "@/app/_components/topic-tile";
import { HOME_LINE, HOME_LOOK, sitePage } from "@/src/content/pages";
import { TOPICS } from "@/src/content/topics";
import { pageMetadata } from "@/src/seo";
import { SITE_NAME } from "@/src/site";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description: HOME_LINE,
  path: "/",
});

const START = sitePage("start");

// The coins sit on the jar's shoulder.
function HomeArt() {
  return (
    <div className="flex flex-col items-center">
      <Sticker name="coins" width={52} lean="right" />
      <div className="-mt-7 -ml-8">
        <Sticker name="jar" width={66} lean="left" />
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Band look={HOME_LOOK} seed="home" art={<HomeArt />}>
        <h1 data-type="site-title" className="pt-2">
          {SITE_NAME}
        </h1>
        <p>{HOME_LINE}</p>
      </Band>

      <div className="space-y-4 px-5 pt-2 pb-10">
        <Tile
          href="/start"
          look={START.look}
          title={START.title}
          line={START.summary}
          lean="left"
          start
        />

        <section
          id="topics"
          aria-labelledby="topics-heading"
          className="scroll-mt-20 space-y-3.5 pt-3"
        >
          <h2 id="topics-heading" data-type="section-title" className="px-1">
            Topics
          </h2>
          <ul className="grid gap-3.5 sm:grid-cols-2">
            {TOPICS.map((topic, index) => (
              <li key={topic.slug}>
                <TopicTile
                  topic={topic}
                  lean={index % 2 === 0 ? "left" : "right"}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
