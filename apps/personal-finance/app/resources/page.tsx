import { Band } from "@/app/_components/band";
import { ResourceItem } from "@/app/_components/resource-item";
import { sitePage } from "@/src/content/pages";
import { resourcesByTopic } from "@/src/content/resources";
import { metadataForPage } from "@/src/seo";

export const metadata = metadataForPage("resources");

const RESOURCES_PAGE = sitePage("resources");

export default function ResourcesPage() {
  return (
    <>
      <Band look={RESOURCES_PAGE.look} seed="resources">
        <h1 data-type="page-title-sm" className="pt-2">
          {RESOURCES_PAGE.title}
        </h1>
        <p>
          Free courses and calculators, a few good books, and why each is worth
          your time. Links open on the other site, and your Back button brings
          you here.
        </p>
      </Band>
      <div className="space-y-10 px-6 pt-2 pb-10">
        {resourcesByTopic().map(({ topic, resources }) => (
          <section
            key={topic.slug}
            aria-labelledby={`about-${topic.slug}`}
            className="space-y-4"
          >
            <h2 id={`about-${topic.slug}`} data-type="section-title">
              {topic.name}
            </h2>
            <ul className="space-y-4">
              {resources.map((resource) => (
                <ResourceItem key={resource.title} resource={resource} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
