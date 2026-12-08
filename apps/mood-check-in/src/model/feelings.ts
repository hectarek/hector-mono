// The meter: feeling words placed by energy (up) and pleasantness (right), in four quadrants.
// There are two: the printed meter below, 5 x 5 per quadrant, and the fuller one "Need more
// feelings?" shows, 8 x 8, in more-feelings.ts.
//
// To add words to the printed meter, edit `printedWords` below. Each quadrant is a list of rows, the most energy first,
// and each row runs from the least pleasant word to the most. Add a whole row or column at a
// time: quadrants side by side keep the same number of rows, and quadrants above and below
// each other the same number of columns, so the meter stays one grid
// (tests/model/feelings.test.ts checks it). Colors and strength follow from the position.
//
// A tile is never narrower than 64px, so a word longer than about eight letters marks where it
// may break across two lines, with "·" between syllables: "Dis·ap·point·ed". The tile shows a
// hyphen there only if the word doesn't fit; shared text and ids never have the marks.

import { moreWords } from "./more-feelings";

export type Quadrant = "red" | "yellow" | "blue" | "green";

/** 1 sits next to the meter's center, 5 in its far corner: how strong the feeling is. */
export type Strength = 1 | 2 | 3 | 4 | 5;

export type Feeling = {
  id: string;
  word: string;
  /** The word with soft hyphens where the list marks a break, for the tile. */
  breakable: string;
  quadrant: Quadrant;
  strength: Strength;
};

export type MeterQuadrant = {
  quadrant: Quadrant;
  /** "High energy" or "Low energy". */
  energy: string;
  /** "Unpleasant" or "Pleasant". */
  pleasantness: string;
  /** Both together, for screen readers: "High energy, unpleasant". */
  label: string;
  rows: readonly (readonly Feeling[])[];
};

type Words = Record<Quadrant, readonly (readonly string[])[]>;

const printedWords: Words = {
  red: [
    ["Enraged", "Panicked", "Stressed", "Jittery", "Shocked"],
    ["Livid", "Furious", "Frus·trat·ed", "Tense", "Stunned"],
    ["Fuming", "Fright·ened", "Angry", "Nervous", "Restless"],
    ["Anxious", "Ap·pre·hen·sive", "Worried", "Ir·ri·tat·ed", "Annoyed"],
    ["Repulsed", "Troubled", "Con·cerned", "Uneasy", "Peeved"],
  ],
  yellow: [
    ["Sur·prised", "Upbeat", "Festive", "Ex·hil·a·rat·ed", "Ecstatic"],
    ["Hyper", "Cheerful", "Mo·ti·vat·ed", "Inspired", "Elated"],
    ["En·er·gized", "Lively", "En·thu·si·as·tic", "Op·ti·mis·tic", "Excited"],
    ["Pleased", "Happy", "Focused", "Proud", "Thrilled"],
    ["Pleasant", "Joyful", "Hopeful", "Playful", "Blissful"],
  ],
  blue: [
    ["Dis·gust·ed", "Glum", "Dis·ap·point·ed", "Down", "Ap·a·thet·ic"],
    ["Pes·si·mis·tic", "Morose", "Dis·cour·aged", "Sad", "Bored"],
    ["Al·ien·at·ed", "Mis·er·a·ble", "Lonely", "Dis·heart·ened", "Tired"],
    ["De·spond·ent", "De·pressed", "Sullen", "Ex·haust·ed", "Fatigued"],
    ["Despair", "Hopeless", "Desolate", "Spent", "Drained"],
  ],
  green: [
    ["At ease", "Easy·go·ing", "Content", "Loving", "Ful·filled"],
    ["Calm", "Secure", "Sat·is·fied", "Grateful", "Touched"],
    ["Relaxed", "Chill", "Restful", "Blessed", "Balanced"],
    ["Mellow", "Thought·ful", "Peaceful", "Comfy", "Carefree"],
    ["Sleepy", "Com·pla·cent", "Tranquil", "Cozy", "Serene"],
  ],
};

const isTop = (quadrant: Quadrant) =>
  quadrant === "red" || quadrant === "yellow";
const isLeft = (quadrant: Quadrant) =>
  quadrant === "red" || quadrant === "blue";

/** How far a position sits from the meter's center, from 0 (next to it) to 1 (the edge). */
function distance(
  index: number,
  count: number,
  awayFromCenter: boolean,
): number {
  if (count < 2) return 1;
  return (awayFromCenter ? count - 1 - index : index) / (count - 1);
}

function strengthAt(
  quadrant: Quadrant,
  row: number,
  column: number,
  rowCount: number,
  columnCount: number,
): Strength {
  // Top quadrants grow stronger upward, left ones leftward. The larger of the two distances
  // makes rings around the center, as on the printed meter.
  const vertical = distance(row, rowCount, isTop(quadrant));
  const horizontal = distance(column, columnCount, isLeft(quadrant));
  return (1 + Math.round(Math.max(vertical, horizontal) * 4)) as Strength;
}

const toId = (word: string) => word.toLowerCase().replaceAll(" ", "-");

function buildQuadrant(
  quadrant: Quadrant,
  grid: Words[Quadrant],
): MeterQuadrant {
  const energy = isTop(quadrant) ? "High energy" : "Low energy";
  const pleasantness = isLeft(quadrant) ? "Unpleasant" : "Pleasant";
  return {
    quadrant,
    energy,
    pleasantness,
    label: `${energy}, ${pleasantness.toLowerCase()}`,
    rows: grid.map((row, rowIndex) =>
      row.map((marked, column) => {
        const word = marked.replaceAll("·", "");
        return {
          id: toId(word),
          word,
          breakable: marked.replaceAll("·", "\u00ad"),
          quadrant,
          strength: strengthAt(
            quadrant,
            rowIndex,
            column,
            grid.length,
            row.length,
          ),
        };
      }),
    ),
  };
}

/** The four quadrants in reading order: red and yellow on top, blue and green below. */
export type Meter = readonly MeterQuadrant[];

const buildMeter = (words: Words): Meter =>
  (["red", "yellow", "blue", "green"] as const).map((quadrant) =>
    buildQuadrant(quadrant, words[quadrant]),
  );

/** The printed meter's 100 feelings. */
export const printedMeter = buildMeter(printedWords);

/** The fuller meter "Need more feelings?" shows: the printed 100 and more, placed by rating. */
export const fullMeter = buildMeter(moreWords);

const printedIds = new Set(
  printedMeter.flatMap((quadrant) => quadrant.rows.flat()).map((f) => f.id),
);

/** The smaller meter that holds every one of these feelings: the printed one when it can. */
export function meterFor(feelings: readonly Feeling[]): Meter {
  return feelings.every((feeling) => printedIds.has(feeling.id))
    ? printedMeter
    : fullMeter;
}
