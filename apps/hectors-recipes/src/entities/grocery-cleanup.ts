import { z } from "zod";
import { guessAisle } from "./aisle-guess";
import { AISLES, type Aisle } from "./aisles";
import { formatGroceryText } from "./grocery-merge";
import type { Unit } from "./ingredient-line";
import type { GroceryItem } from "./models/grocery-item.model";
import {
  AMOUNT_UNITS,
  type Amount,
  type AmountUnit,
  amountIn,
  type Conversions,
  dimensionOf,
  largestMeasure,
  sumInto,
} from "./units";

// Clean up for Groceries (docs/ux-plan.md D107–D111): like items become one row, under the aisle
// they belong in, with their amounts added up in one unit. The AI says what each ingredient is
// (which other one it's the same as, its aisle, the unit it's bought in, what its other units
// are in that one), and what each item with no amount or no ingredient is, with an estimate
// where an amount is missing (D111); code checks the answer and does every merge and sum (D108).

// An item still to buy, as a clean-up reads it and as it's kept for Undo (D110).
export type CleanUpItem = {
  id: string;
  text: string;
  quantity: number | null;
  unit: string | null;
  ingredientId: string | null;
  // ISO time: the list's order, kept through a merge and an Undo.
  createdAt: string;
  recipes: { recipeId: string; quantity: number | null }[];
};

// The list still to buy, as a clean-up reads it: checked items are left out and left alone.
export function toBuy(items: GroceryItem[]): CleanUpItem[] {
  return items
    .filter((item) => !item.checked)
    .map((item) => ({
      id: item.id,
      text: item.text,
      quantity: item.quantity,
      unit: item.unit,
      ingredientId: item.ingredientId,
      createdAt: item.createdAt.toISOString(),
      recipes: item.recipes.map(({ recipeId, quantity }) => ({
        recipeId,
        quantity,
      })),
    }));
}

// What the catalog knows about an ingredient (D109).
export type IngredientFacts = {
  id: string;
  name: string;
  aisle: Aisle | null;
  sameAsId: string | null;
  shoppingUnit: AmountUnit | null;
  conversions: Conversions;
};

// The recipe an item is for, as the AI needs it to judge an amount the recipe didn't give.
export type RecipeServings = { title: string; servings: number | null };

// What's sent to the AI: each ingredient on the list with what's already known, and the units
// its items use, so it answers only what's missing. Then the items it's asked about one by one
// (D111): those with no amount ("salt, to taste"), and those with no ingredient, with the
// recipes they're for.
export type CleanUpRequest = {
  ingredients: (IngredientFacts & { unitsOnList: AmountUnit[] })[];
  items: {
    id: string;
    text: string;
    ingredientId: string | null;
    recipes: RecipeServings[];
  }[];
};

export const cleanUpAnswerSchema = z.object({
  ingredients: z.array(
    z.object({
      id: z.string().describe("The ingredient's id, as given."),
      sameAs: z
        .string()
        .nullable()
        .describe(
          "The id of another ingredient given here that is the same thing to buy, or null.",
        ),
      aisle: z
        .enum(AISLES)
        .describe("The grocery aisle it's usually found in."),
      shoppingUnit: z
        .enum(AMOUNT_UNITS)
        .describe("The unit it's bought in; `each` for a count."),
      conversions: z
        .array(
          z.object({
            unit: z.enum(AMOUNT_UNITS),
            inShoppingUnit: z
              .number()
              .positive()
              .describe("How much of the shopping unit one of this unit is."),
          }),
        )
        .describe(
          "One entry for each unit on the list that isn't a volume or weight convertible to the shopping unit.",
        ),
    }),
  ),
  items: z.array(
    z.object({
      id: z.string().describe("The item's id, as given."),
      parts: z
        .array(
          z.object({
            ingredient: z
              .string()
              .describe("The id of an ingredient given here."),
            quantity: z.number().positive(),
            unit: z.enum(AMOUNT_UNITS),
          }),
        )
        .describe(
          "The ingredients given here that the item is, each with an amount; empty when any part isn't one of them.",
        ),
    }),
  ),
});
export type CleanUpAnswer = z.infer<typeof cleanUpAnswerSchema>;

// The items asked about one by one (D111): no amount, or no ingredient.
export function askedAbout(item: CleanUpItem): boolean {
  return item.quantity === null || item.ingredientId === null;
}

export function cleanUpRequest(
  items: CleanUpItem[],
  facts: IngredientFacts[],
  recipes: Map<string, RecipeServings> = new Map(),
): CleanUpRequest {
  return {
    items: items.filter(askedAbout).map((item) => ({
      id: item.id,
      text: item.text,
      ingredientId: item.ingredientId,
      recipes: item.recipes.flatMap((link) => recipes.get(link.recipeId) ?? []),
    })),
    ingredients: facts.map((ingredient) => ({
      ...ingredient,
      unitsOnList: [
        ...new Set(
          items
            .filter(
              (item) =>
                item.ingredientId === ingredient.id && item.quantity !== null,
            )
            .map((item) => amountUnit(item.unit)),
        ),
      ],
    })),
  };
}

// The catalog after the answer, or null when the answer doesn't hold together: an ingredient
// missing or answered twice, a `sameAs` that isn't another one sent, a loop, a conversion that
// isn't a positive number. What the catalog already knows stays as it is (an ingredient is
// asked about once); the answer only fills what's missing.
export function learnedFacts(
  request: CleanUpRequest,
  answer: CleanUpAnswer,
): IngredientFacts[] | null {
  const sent = new Map(request.ingredients.map((facts) => [facts.id, facts]));
  const answered = new Map(answer.ingredients.map((a) => [a.id, a]));
  if (
    answered.size !== answer.ingredients.length ||
    answered.size !== sent.size ||
    [...sent.keys()].some((id) => !answered.has(id))
  ) {
    return null;
  }
  for (const a of answer.ingredients) {
    if (a.sameAs !== null && (a.sameAs === a.id || !sent.has(a.sameAs))) {
      return null;
    }
    if (a.conversions.some((c) => !Number.isFinite(c.inShoppingUnit))) {
      return null;
    }
  }

  const learned = request.ingredients.map((facts): IngredientFacts => {
    const a = answered.get(facts.id);
    if (!a) return facts;
    const conversions: Conversions = Object.fromEntries(
      a.conversions.map((c) => [c.unit, c.inShoppingUnit]),
    );
    const shoppingUnit = facts.shoppingUnit ?? a.shoppingUnit;
    return {
      id: facts.id,
      name: facts.name,
      aisle: facts.aisle ?? a.aisle,
      sameAsId: facts.sameAsId ?? a.sameAs,
      shoppingUnit,
      // A conversion is in the shopping unit: one the catalog already had wins, and the
      // answer's count only when the shopping unit is the one it was answered in.
      conversions:
        facts.shoppingUnit === null || facts.shoppingUnit === a.shoppingUnit
          ? { ...conversions, ...facts.conversions }
          : facts.conversions,
    };
  });
  // One step to what it's the same as: a pointer to one that points on goes to the end, and a
  // loop refuses the answer.
  const byId = new Map(learned.map((facts) => [facts.id, facts]));
  for (const facts of learned) {
    const seen = new Set([facts.id]);
    let target = facts.sameAsId;
    while (target !== null) {
      if (seen.has(target)) return null;
      seen.add(target);
      const next = byId.get(target)?.sameAsId ?? null;
      if (next === null) break;
      target = next;
    }
    facts.sameAsId = target;
  }
  return learned;
}

// What the answer says each item asked about one by one is (D111), as far as it holds together:
// parts that name ingredients sent, each once, with a positive amount. An item's first answer
// counts; one with nothing usable is left out, and that item stays as it is.
export type ItemParts = Map<string, { ingredientId: string; amount: Amount }[]>;

export function itemParts(
  request: CleanUpRequest,
  answer: CleanUpAnswer,
): ItemParts {
  const asked = new Set(request.items.map((item) => item.id));
  const ingredients = new Set(request.ingredients.map((i) => i.id));
  const seen = new Set<string>();
  const parts: ItemParts = new Map();
  for (const a of answer.items) {
    if (!asked.has(a.id) || seen.has(a.id)) continue;
    seen.add(a.id);
    const named = new Set(a.parts.map((part) => part.ingredient));
    const usable =
      a.parts.length > 0 &&
      named.size === a.parts.length &&
      a.parts.every(
        (part) =>
          ingredients.has(part.ingredient) &&
          Number.isFinite(part.quantity) &&
          part.quantity > 0,
      );
    if (!usable) continue;
    parts.set(
      a.id,
      a.parts.map((part) => ({
        ingredientId: part.ingredient,
        amount: { quantity: part.quantity, unit: part.unit },
      })),
    );
  }
  return parts;
}

// How a run that asked the AI ended (D110): applied, or why it wasn't.
export const CLEAN_UP_OUTCOMES = [
  "applied",
  "list-changed",
  "no-answer",
  "budget-paused",
  "service-unavailable",
] as const;
export type CleanUpOutcome = (typeof CLEAN_UP_OUTCOMES)[number];

// What a clean-up did, as Groceries says it (D107).
export type CleanUpResult = { combined: number; sorted: number };

export type CleanUpPlan = {
  // The list still to buy after the clean-up, in its order.
  items: CleanUpItem[];
  // Items gone into another row.
  combined: number;
  // Items that were under Other and now have an aisle.
  sorted: number;
};

// The list still to buy after a clean-up, from the catalog's facts and what the answer says of
// the items asked about one by one (D111). Items of one ingredient (by what it's the same as)
// become one row, the first of them, with each recipe's share converted; when any amount can't
// be converted, they stay apart but point to the one ingredient, so they sit together under its
// aisle. An item with no amount joins a row that has one, with its estimate added in when it
// converts. An item that names several products, or none, goes into the rows of what it is
// when every part lands in one; otherwise it stays as it is, as other items with no ingredient
// do.
export function planCleanUp(
  toBuy: CleanUpItem[],
  facts: IngredientFacts[],
  // What the catalog knew before this clean-up, for counting the items it sorted.
  known: IngredientFacts[] = facts,
  parts: ItemParts = new Map(),
): CleanUpPlan {
  const byId = new Map(facts.map((f) => [f.id, f]));
  const root = (id: string | null) =>
    id === null ? undefined : byId.get(byId.get(id)?.sameAsId ?? id);

  // One part that's the item's own ingredient is an estimate for an item with no amount. Two
  // or more parts, or any for an item with no ingredient, split it.
  const estimates = new Map<string, Amount>();
  let splits = new Map<string, Planned[]>();
  for (const item of toBuy) {
    const given = parts.get(item.id);
    const [only] = given ?? [];
    if (!given || !only) continue;
    const own = root(item.ingredientId);
    if (own && given.length === 1) {
      if (item.quantity === null && root(only.ingredientId) === own) {
        estimates.set(item.id, only.amount);
      }
      continue;
    }
    splits.set(
      item.id,
      given.map((part, n) => pieceOf(item, part, n, given.length)),
    );
  }

  // A split with a part that doesn't land in a row is undone, and the list arranged again.
  for (;;) {
    const { items, stranded } = arrange(toBuy, splits, estimates, root);
    if (stranded.size > 0) {
      splits = new Map([...splits].filter(([id]) => !stranded.has(id)));
      continue;
    }
    // Sorted: moved to another aisle than the list showed, its own or the one guessed (D112).
    const knownById = new Map(known.map((f) => [f.id, f]));
    const sorted = toBuy.filter((item) => {
      if (splits.has(item.id) || item.ingredientId === null) return false;
      const learned = root(item.ingredientId)?.aisle ?? null;
      const shown =
        knownById.get(item.ingredientId)?.aisle ?? guessAisle(item.text);
      return learned !== null && learned !== shown;
    }).length;
    return { items, combined: toBuy.length - items.length, sorted };
  }
}

// An item as a clean-up arranges it: an estimate for one with no amount (D111), and for a part
// of a split item, the item it came from.
type Planned = CleanUpItem & {
  estimate: Amount | null;
  splitFrom: string | null;
};

// One part of a split item, in its ingredient's row. An item with an amount that is one part
// keeps its amount; otherwise the part's amount is an estimate.
function pieceOf(
  item: CleanUpItem,
  part: { ingredientId: string; amount: Amount },
  n: number,
  count: number,
): Planned {
  const own = count === 1 && item.quantity !== null;
  return {
    ...item,
    id: `${item.id}:${n}`,
    ingredientId: part.ingredientId,
    quantity: own ? item.quantity : null,
    unit: own ? item.unit : null,
    estimate: own ? null : part.amount,
    splitFrom: item.id,
  };
}

function arrange(
  toBuy: CleanUpItem[],
  splits: Map<string, Planned[]>,
  estimates: Map<string, Amount>,
  root: (id: string | null) => IngredientFacts | undefined,
): { items: CleanUpItem[]; stranded: Set<string> } {
  const groups = new Map<
    string,
    { ingredient: IngredientFacts; items: Planned[] }
  >();
  const add = (ingredient: IngredientFacts, item: Planned) => {
    const group = groups.get(ingredient.id);
    if (group) group.items.push(item);
    else groups.set(ingredient.id, { ingredient, items: [item] });
  };
  for (const item of toBuy) {
    const ingredient = root(item.ingredientId);
    if (!ingredient || splits.has(item.id)) continue;
    add(ingredient, {
      ...item,
      estimate: estimates.get(item.id) ?? null,
      splitFrom: null,
    });
  }
  // Parts come after the list's own items, so a row is always one of those.
  const stranded = new Set<string>();
  for (const [id, pieces] of splits) {
    for (const piece of pieces) {
      const ingredient = root(piece.ingredientId);
      if (ingredient) add(ingredient, piece);
      else stranded.add(id);
    }
  }

  const replaced = new Map<string, CleanUpItem[]>();
  for (const { ingredient, items } of groups.values()) {
    const [first] = items;
    if (!first) continue;
    const merged = mergeGroup(items, ingredient);
    if (first.splitFrom !== null || merged.length !== 1) {
      for (const item of items) {
        if (item.splitFrom !== null) stranded.add(item.splitFrom);
      }
    }
    replaced.set(first.id, merged);
  }
  const items = toBuy.flatMap((item) => {
    if (splits.has(item.id)) return [];
    if (!root(item.ingredientId)) return [item];
    return replaced.get(item.id) ?? [];
  });
  return { items, stranded };
}

function mergeGroup(
  group: Planned[],
  ingredient: IngredientFacts,
): CleanUpItem[] {
  const pointed = group.map((item) => ({
    ...item,
    ingredientId: ingredient.id,
  }));
  const [first] = pointed;
  // A lone item keeps its own words ("1½ lb chicken breasts (about 3)"): only a merge rewrites.
  if (!first || pointed.length === 1) return pointed.map(listItem);
  const measured = pointed.filter((item) => item.quantity !== null);
  // A row whose items all have no amount keeps the first one's words, estimates or not.
  if (measured.length === 0)
    return [{ ...listItem(first), recipes: allRecipes(pointed) }];
  const unitOf = (item: CleanUpItem) => amountUnit(item.unit);

  // All spoons and cups, or all weights: added up in the largest one the recipes used, by fixed
  // factors ("2¼ tsp salt", never "½ oz salt"; D108). Only a group that mixes a count with a
  // measure ("1 red onion", "2 tbsp red onion") goes by the ingredient's shopping unit and the
  // conversions the AI gave. Estimates don't choose the unit.
  const measure = largestMeasure(measured.map(unitOf));
  const into = measure ?? ingredient.shoppingUnit;
  const conversions = measure ? {} : ingredient.conversions;
  if (into === null) return pointed.map(listItem);
  const given = sumInto(
    measured.map((item) => ({
      quantity: item.quantity ?? 0,
      unit: unitOf(item),
    })),
    into,
    conversions,
  );
  if (given === null) return pointed.map(listItem);
  // An estimate (D111) counts when it converts into the row's unit, and is left out otherwise.
  const estimateOf = (item: Planned) =>
    item.quantity === null && item.estimate
      ? amountIn(item.estimate, into, conversions)
      : null;
  const total = pointed.reduce(
    (sum, item) => sum + (estimateOf(item) ?? 0),
    given,
  );

  const unit: Unit | null = into === "each" ? null : into;
  // Something bought whole (a count, a can, a bunch, a head) is bought in whole ones: the total
  // rounds up (Hector, 2026-12-01). Each recipe's share stays exact.
  const quantity = dimensionOf(into) === null ? Math.ceil(total - 1e-9) : total;
  const shares = new Map<string, number | null>();
  for (const item of pointed) {
    const estimate = estimateOf(item);
    for (const link of item.recipes) {
      // An estimate is its recipe's share when the item is for one recipe.
      const share =
        estimate !== null
          ? item.recipes.length === 1
            ? estimate
            : null
          : link.quantity === null
            ? null
            : amountIn(
                { quantity: link.quantity, unit: unitOf(item) },
                into,
                conversions,
              );
      const before = shares.get(link.recipeId);
      shares.set(
        link.recipeId,
        before === undefined
          ? share
          : before === null || share === null
            ? null
            : before + share,
      );
    }
  }
  return [
    {
      ...listItem(first),
      quantity,
      unit,
      text: formatGroceryText({ quantity, unit, name: ingredient.name }),
      recipes: [...shares].map(([recipeId, quantity]) => ({
        recipeId,
        quantity,
      })),
    },
  ];
}

// The item as the list keeps it, without what the clean-up worked with.
function listItem(item: Planned): CleanUpItem {
  return {
    id: item.id,
    text: item.text,
    quantity: item.quantity,
    unit: item.unit,
    ingredientId: item.ingredientId,
    createdAt: item.createdAt,
    recipes: item.recipes,
  };
}

function allRecipes(items: CleanUpItem[]): CleanUpItem["recipes"] {
  const seen = new Map<string, number | null>();
  for (const item of items) {
    for (const link of item.recipes) {
      if (!seen.has(link.recipeId)) seen.set(link.recipeId, link.quantity);
    }
  }
  return [...seen].map(([recipeId, quantity]) => ({ recipeId, quantity }));
}

function amountUnit(unit: string | null): AmountUnit {
  return (AMOUNT_UNITS as readonly string[]).includes(unit ?? "")
    ? (unit as AmountUnit)
    : "each";
}

// The latest clean-up of a list, as the rules below need it.
export type LastCleanUp = {
  after: CleanUpItem[];
  undoneAt: Date | null;
} | null;

// Whether two lists still to buy are the same: the same items with the same words, amounts,
// ingredients and recipes, in any order.
export function sameList(a: CleanUpItem[], b: CleanUpItem[]): boolean {
  if (a.length !== b.length) return false;
  const key = (item: CleanUpItem) => JSON.stringify(normalized(item));
  const keys = new Set(a.map(key));
  return b.every((item) => keys.has(key(item)));
}

// Clean up runs once per list until something new is added (D107): an item that wasn't there
// after the last one, or one whose words, amount or recipes changed. Checking an item off or
// removing one isn't new. Undo lets it run again.
export function canCleanUp(last: LastCleanUp, toBuy: CleanUpItem[]): boolean {
  if (!toBuy.some((item) => item.ingredientId !== null)) return false;
  if (last === null || last.undoneAt !== null) return true;
  const after = new Set(
    last.after.map((item) => JSON.stringify(normalized(item))),
  );
  return toBuy.some((item) => !after.has(JSON.stringify(normalized(item))));
}

// Undo puts the list back while it's as the clean-up left it.
export function canUndo(last: LastCleanUp, toBuy: CleanUpItem[]): boolean {
  return last !== null && last.undoneAt === null && sameList(last.after, toBuy);
}

function normalized(item: CleanUpItem) {
  return {
    id: item.id,
    text: item.text,
    quantity: item.quantity,
    unit: item.unit,
    ingredientId: item.ingredientId,
    recipes: [...item.recipes]
      .map((link) => ({ recipeId: link.recipeId, quantity: link.quantity }))
      .sort((x, y) => x.recipeId.localeCompare(y.recipeId)),
  };
}
