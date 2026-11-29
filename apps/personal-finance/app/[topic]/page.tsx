import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Band } from "@/app/_components/band";
import { ResourceItem } from "@/app/_components/resource-item";
import { Sticker } from "@/app/_components/sticker";
import { Tile } from "@/app/_components/topic-tile";
import { PAGES } from "@/src/content/pages";
import { RESOURCES } from "@/src/content/resources";
import { TOPICS } from "@/src/content/topics";
import { pageMetadata } from "@/src/seo";

type TopicPageProps = { params: Promise<{ topic: string }> };

export function generateStaticParams(): { topic: string }[] {
  return TOPICS.map((t) => ({ topic: t.slug }));
}

function findTopic(slug: string) {
  return TOPICS.find((t) => t.slug === slug);
}

export async function generateMetadata({
  params,
}: TopicPageProps): Promise<Metadata> {
  const topic = findTopic((await params).topic);
  if (!topic) return {};
  return pageMetadata({
    title: topic.name,
    description: topic.line,
    path: `/${topic.slug}`,
  });
}

export default async function TopicPage({ params }: TopicPageProps) {
  const topic = findTopic((await params).topic);
  if (!topic) notFound();

  const pages = PAGES.filter((p) => p.topic === topic.slug);
  const resources = RESOURCES.filter((r) => r.topics.includes(topic.slug));

  return (
    <>
      <Band
        look={topic.look}
        seed={topic.slug}
        art={
          topic.look.sticker && (
            <Sticker name={topic.look.sticker} width={96} lean="right" />
          )
        }
      >
        <h1 data-type="page-title" className="pt-2">
          {topic.name}
        </h1>
        <p>{topic.line}</p>
      </Band>

      <div className="space-y-10 px-6 pt-2 pb-10">
        {pages.length > 0 ? (
          <ul className="space-y-3.5">
            {pages.map((page, index) => (
              <li key={page.slug}>
                <Tile
                  href={`/${page.slug}`}
                  look={page.look}
                  title={page.title}
                  line={page.summary}
                  lean={index % 2 === 0 ? "left" : "right"}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p>
            We haven&apos;t written our own guide to this yet. These are the
            best free ones we know.
          </p>
        )}

        <section
          aria-labelledby={`${topic.slug}-go-further`}
          className="space-y-4"
        >
          <h2 id={`${topic.slug}-go-further`} data-type="section-title">
            {pages.length > 0 ? "Go further" : "Good places to start"}
          </h2>
          <ul className="space-y-4">
            {resources.map((resource) => (
              <ResourceItem key={resource.title} resource={resource} />
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
