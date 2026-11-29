"use client";

import { ToggleGroup, ToggleGroupItem } from "@repo/ui/components/toggle-group";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { TOPICS, type TopicSlug } from "@/src/content/topics";
import { WORDS, type WordSlug, wordsInOrder } from "@/src/content/words";

type Pick = TopicSlug | "all";

const ALL_WORDS = wordsInOrder();

// Only topics with words get a button.
const TOPICS_WITH_WORDS = TOPICS.filter((topic) =>
  ALL_WORDS.some(({ entry }) => entry.topics.includes(topic.slug)),
);

const isWord = (slug: string): slug is WordSlug => Object.hasOwn(WORDS, slug);

const isPick = (value: unknown): value is Pick =>
  value === "all" || TOPICS.some((topic) => topic.slug === value);

// The glossary, A to Z, with a button per topic that shows only that topic's words (U13). It
// opens on every word, so a link to /words#slug lands on its word; a link followed after a
// topic was picked, by Back or a typed address, goes back to every word first.
export function WordList() {
  const [picked, setPicked] = useState<Pick>("all");

  useEffect(() => {
    const showLinkedWord = () => {
      const slug = decodeURIComponent(window.location.hash.slice(1));
      if (!isWord(slug)) return;
      // The word is drawn before the scroll, since the browser's own jump found it hidden.
      flushSync(() =>
        setPicked((current) =>
          current === "all" || WORDS[slug].topics.includes(current)
            ? current
            : "all",
        ),
      );
      document.getElementById(slug)?.scrollIntoView();
    };
    window.addEventListener("hashchange", showLinkedWord);
    return () => window.removeEventListener("hashchange", showLinkedWord);
  }, []);

  const shown =
    picked === "all"
      ? ALL_WORDS
      : ALL_WORDS.filter(({ entry }) => entry.topics.includes(picked));
  const topicName = TOPICS.find((topic) => topic.slug === picked)?.name;

  return (
    <div className="space-y-6 px-6 pt-2 pb-10">
      <ToggleGroup
        aria-label="Show words about"
        variant="choice"
        size="lg"
        className="flex-wrap"
        value={[picked]}
        onValueChange={(values) => {
          const next = values[0];
          if (isPick(next)) setPicked(next);
        }}
      >
        <ToggleGroupItem value="all" className="min-h-11">
          All words
        </ToggleGroupItem>
        {TOPICS_WITH_WORDS.map((topic) => (
          <ToggleGroupItem
            key={topic.slug}
            value={topic.slug}
            className="min-h-11"
          >
            <span
              aria-hidden="true"
              data-field={topic.look.field}
              className="size-4 shrink-0 rounded-full border-2 border-foreground"
            />
            {topic.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <p aria-live="polite" className="text-base text-muted-foreground">
        {picked === "all"
          ? `All ${shown.length} words, A to Z.`
          : `${shown.length} words about ${topicName?.toLowerCase()}.`}
      </p>

      <dl className="space-y-4">
        {shown.map(({ slug, entry }) => (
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
    </div>
  );
}
