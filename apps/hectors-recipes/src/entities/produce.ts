import { singularize } from "./ingredient-line";

// The produce drawings (docs/ux-plan.md D118): a recipe with no photo shows one, and empty
// screens show a few.
export const PRODUCE = [
  "tomato",
  "carrot",
  "lemon",
  "basil",
  "plum",
  "chili",
  "garlic",
  "avocado",
  "eggplant",
  "mushroom",
  "broccoli",
  "onion",
  "pepper",
] as const;
export type Produce = (typeof PRODUCE)[number];

// The words in a title that name each drawing, singular.
const NAMED_BY: Record<Produce, string[]> = {
  tomato: ["tomato", "marinara"],
  carrot: ["carrot"],
  lemon: ["lemon", "lime", "citrus"],
  basil: ["basil", "pesto", "herb"],
  plum: ["plum", "cherry", "berry"],
  chili: ["chili", "chile", "jalapeno"],
  garlic: ["garlic"],
  avocado: ["avocado", "guacamole"],
  eggplant: ["eggplant", "aubergine"],
  mushroom: ["mushroom"],
  broccoli: ["broccoli", "broccolini"],
  onion: ["onion", "shallot"],
  pepper: ["pepper"],
};
const BY_WORD = new Map(
  PRODUCE.flatMap((produce) =>
    NAMED_BY[produce].map((word) => [word, produce] as const),
  ),
);

// The drawing for a recipe: the first one its title names ("Weeknight Chili" is the chili),
// or else one by chance that stays the same for that recipe. By the title alone, so a card
// and its recipe page always agree, and lists of onion and garlic don't all look alike.
export function produceFor(recipe: { id: string; title: string }): Produce {
  const words = recipe.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .match(/\p{L}+/gu);
  for (const word of words ?? []) {
    const named = BY_WORD.get(singularize(word));
    if (named) return named;
  }
  let hash = 0;
  for (const char of recipe.id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return PRODUCE[hash % PRODUCE.length] ?? "basil";
}
