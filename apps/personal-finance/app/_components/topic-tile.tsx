import Link from "next/link";
import type { Look } from "@/src/content/look";
import type { TOPICS } from "@/src/content/topics";
import { TileSticker } from "./sticker";

// A row that opens a page or a topic (the design system's TopicTile): its field of colour, its
// sticker, its name and one line. Neighbours lean opposite ways. Start here is the ink tile,
// its name in gold.
export function Tile({
  href,
  look,
  title,
  line,
  lean,
  start = false,
}: {
  href: string;
  look: Look;
  title: string;
  line: string;
  lean: "left" | "right";
  start?: boolean;
}) {
  return (
    <Link
      href={href}
      data-field={look.field}
      data-raised
      className="flex min-h-26 items-center gap-1.5 rounded-xl py-2 pr-4 pl-1"
    >
      <span className="flex w-26 shrink-0 justify-center">
        {look.sticker && <TileSticker name={look.sticker} lean={lean} />}
      </span>
      <span>
        <span
          data-type={start ? "start-title" : "tile-title"}
          className="block"
        >
          {title}
        </span>
        <span className="mt-1 block text-base leading-snug">{line}</span>
      </span>
    </Link>
  );
}

export function TopicTile({
  topic,
  lean,
}: {
  topic: (typeof TOPICS)[number];
  lean: "left" | "right";
}) {
  return (
    <Tile
      href={`/${topic.slug}`}
      look={topic.look}
      title={topic.name}
      line={topic.line}
      lean={lean}
    />
  );
}
