import { SITE_NAME } from "@/src/site";
import type { Look } from "./look";
import { STEPS } from "./steps";
import { TOPICS, type TopicSlug } from "./topics";

type PageKind =
  | "walkthrough"
  | "explainer"
  | "calculator"
  | "glossary"
  | "resources"
  | "legal";

type SitePage = {
  slug: string;
  title: string;
  summary: string;
  kind: PageKind;
  topic: TopicSlug | null;
  readFirst: readonly string[];
  look: Look;
};

// Every page of the site's own, each at its own top-level link (/mortgage). Adding a page means
// an entry here, its folder under app/, and its preview (bun scripts/render-previews.ts).
// A slug is a link people have been sent, so it never changes or gets reused.
export const PAGES: readonly SitePage[] = [
  {
    slug: "start",
    title: "Start here",
    summary: "A short walk through how money works, one idea at a time.",
    kind: "walkthrough",
    topic: "basics",
    readFirst: [],
    look: { field: "ink", sticker: "flag" },
  },
  {
    slug: "compound-growth",
    title: "Watch your money grow",
    summary:
      "Put in a little at a time and see what it turns into, with the math shown.",
    kind: "calculator",
    topic: "investing",
    readFirst: [],
    look: { field: "deep", sticker: "coins" },
  },
  {
    slug: "mortgage",
    title: "What a home really costs each month",
    summary:
      "The payment, plus the costs people miss: tax, insurance, PMI and HOA, with every year's schedule.",
    kind: "calculator",
    topic: "housing",
    readFirst: [],
    look: { field: "green", sticker: "house" },
  },
  {
    slug: "rent-or-buy",
    title: "Is it cheaper to rent or buy?",
    summary:
      "What renting and buying each cost over the years you'd stay, with the costs people miss on both sides.",
    kind: "calculator",
    topic: "housing",
    readFirst: [],
    look: { field: "gold", sticker: "key" },
  },
  {
    slug: "words",
    title: "Money words, in plain English",
    summary:
      "The money words this site uses, each explained in a sentence or two.",
    kind: "glossary",
    topic: null,
    readFirst: [],
    look: { field: "kraft", sticker: null },
  },
  {
    slug: "resources",
    title: "Where to learn more",
    summary:
      "Free courses and calculators, a few good books, and why each is worth your time.",
    kind: "resources",
    topic: null,
    readFirst: [],
    look: { field: "kraft", sticker: null },
  },
  {
    slug: "terms",
    title: "Terms of use",
    summary: "What this site is, what it isn't, and the deal for using it.",
    kind: "legal",
    topic: null,
    readFirst: [],
    look: { field: "kraft", sticker: null },
  },
  {
    slug: "privacy",
    title: "Privacy",
    summary:
      "What this site keeps about you: page counts, and nothing you type.",
    kind: "legal",
    topic: null,
    readFirst: [],
    look: { field: "kraft", sticker: null },
  },
];

// A page by its slug, for the page's own title, line and look. A renamed slug fails the build.
export function sitePage(slug: string): SitePage {
  const page = PAGES.find((p) => p.slug === slug);
  if (!page) throw new Error(`No page "${slug}" in src/content/pages.ts`);
  return page;
}

// When the terms and the privacy page last changed: a constant, so a prerender reads no clock.
export const LEGAL_UPDATED = "2026-11-29";

export const HOME_LINE =
  "Money, explained in plain words, with tools to try the numbers.";

// What each link preview shows: the home page, every topic and every page (KTD5).
// The home page's look: the kraft band its title sits on, with the jar on its card.
export const HOME_LOOK: Look = { field: "kraft", sticker: "jar" };

// What each link preview shows: the home page, every topic and every page (KTD5), each on its
// own band's colour with its sticker.
export const PREVIEW_CARDS: readonly {
  slug: string;
  title: string;
  line: string;
  look: Look;
}[] = [
  { slug: "home", title: SITE_NAME, line: HOME_LINE, look: HOME_LOOK },
  ...TOPICS.map((t) => ({
    slug: t.slug,
    title: t.name,
    line: t.line,
    look: t.look,
  })),
  ...PAGES.map((p) => ({
    slug: p.slug,
    title: p.title,
    line: p.summary,
    look: p.look,
  })),
];

// The name the tab title shows for a path, or null for the home page and unknown paths.
export function pageNameFor(path: string): string | null {
  const [, slug = "", step, ...rest] = path.split("/");
  if (rest.length > 0) {
    return null;
  }
  if (slug === "start") {
    const shown =
      step === undefined ? STEPS[0] : STEPS.find((s) => s.slug === step);
    return shown?.title ?? null;
  }
  if (step !== undefined) {
    return null;
  }
  return (
    TOPICS.find((t) => t.slug === slug)?.name ??
    PAGES.find((p) => p.slug === slug)?.title ??
    null
  );
}
