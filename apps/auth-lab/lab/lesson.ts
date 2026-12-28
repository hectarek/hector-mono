import type { Holding } from "./events";
import type { World } from "./world";

// What a lesson is made of. The words and the code that runs sit side by side
// in lab/lessons, and the page draws whatever is there.

export type Step = {
  title: string;
  // Read before pressing the button, and after.
  before: string;
  after: string;
  // The function doing the work, shown on request: a file in lab/ and a name.
  code?: { file: string; name: string };
  run: (world: World) => Promise<void>;
};

export type Flow = {
  id: string;
  title: string;
  intro: string;
  // Asked before a break runs, so you commit to an answer first.
  question?: { ask: string; options: string[]; answer: number };
  // Gets the world to the starting point. The page doesn't show these requests.
  prepare?: (world: World) => Promise<void>;
  steps: Step[];
  takeaway: string;
};

type Table = { title: string; columns: string[]; rows: string[][] };

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  problem: string[];
  terms: { term: string; meaning: string }[];
  // The first flow is the lesson. The rest are ways to break it.
  flows: Flow[];
  // Something to try in your own browser, where one adds something.
  inYourBrowser?: { intro: string; steps: string[]; url: string };
  compare: Table[];
  production: string[];
  sources: { label: string; url: string; about: string }[];
  // What each party has, for this lesson's side panel.
  holdings: (world: World) => Holding[];
};
