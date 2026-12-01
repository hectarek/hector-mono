import { describe, expect, it } from "bun:test";
import {
  type CleanUpAnswer,
  type CleanUpItem,
  canCleanUp,
  canUndo,
  cleanUpRequest,
  type IngredientFacts,
  learnedFacts,
  planCleanUp,
  sameList,
} from "@/src/entities/grocery-cleanup";

let order = 0;
const item = (
  text: string,
  quantity: number | null,
  unit: string | null,
  ingredientId: string | null,
  recipes: CleanUpItem["recipes"] = [],
): CleanUpItem => ({
  id: `item-${++order}`,
  text,
  quantity,
  unit,
  ingredientId,
  createdAt: new Date(Date.UTC(2026, 11, 1, 0, 0, order)).toISOString(),
  recipes,
});
const facts = (
  id: string,
  name: string,
  more: Partial<IngredientFacts> = {},
): IngredientFacts => ({
  id,
  name,
  aisle: null,
  sameAsId: null,
  shoppingUnit: null,
  conversions: {},
  ...more,
});
const texts = (items: CleanUpItem[]) => items.map((i) => i.text);

// D107–D109: like items become one row in the ingredient's shopping unit; code does the sums.
describe("planCleanUp", () => {
  const garlic = facts("garlic", "garlic", {
    aisle: "produce",
    shoppingUnit: "head",
    conversions: { clove: 0.1, tsp: 0.05 },
  });
  const minced = facts("minced", "minced garlic", { sameAsId: "garlic" });

  it("merges like items into one row in the shopping unit, with each recipe's share", () => {
    const list = [
      item("2 cloves garlic", 2, "clove", "garlic", [
        { recipeId: "chili", quantity: 2 },
      ]),
      item("1 tsp minced garlic", 1, "tsp", "minced", [
        { recipeId: "tacos", quantity: 1 },
      ]),
    ];
    const plan = planCleanUp(list, [garlic, minced]);
    // A head is bought whole: ¼ of one rounds up, and each recipe's share stays exact.
    expect(texts(plan.items)).toEqual(["1 head garlic"]);
    expect(plan.items[0]?.id).toBe(list[0]?.id);
    expect(plan.items[0]?.ingredientId).toBe("garlic");
    expect(plan.items[0]?.recipes).toEqual([
      { recipeId: "chili", quantity: 0.2 },
      { recipeId: "tacos", quantity: 0.05 },
    ]);
    expect(plan.combined).toBe(1);
  });

  it("adds counts, and volumes by their fixed factors", () => {
    const onion = facts("onion", "onion", { shoppingUnit: "each" });
    const yellow = facts("yellow", "yellow onion", { sameAsId: "onion" });
    const oil = facts("oil", "olive oil", { shoppingUnit: "tbsp" });
    const evoo = facts("evoo", "extra virgin olive oil", { sameAsId: "oil" });
    const plan = planCleanUp(
      [
        item("1 yellow onion", 1, null, "yellow"),
        item("3 tbsp olive oil", 3, "tbsp", "oil"),
        item("2 onions", 2, null, "onion"),
        item("1 tsp extra virgin olive oil", 1, "tsp", "evoo"),
      ],
      [onion, yellow, oil, evoo],
    );
    expect(texts(plan.items)).toEqual(["3 onions", "3⅓ tbsp olive oil"]);
  });

  it("rounds up what's bought whole, and keeps a measure exact", () => {
    const onion = facts("onion", "red onion", {
      shoppingUnit: "each",
      conversions: { tbsp: 0.0625 },
    });
    const oil = facts("oil", "olive oil", { shoppingUnit: "fl-oz" });
    const plan = planCleanUp(
      [
        item("1 red onion", 1, null, "onion", [
          { recipeId: "chili", quantity: 1 },
        ]),
        item("2 tbsp olive oil", 2, "tbsp", "oil"),
        item("2 tbsp chopped red onion", 2, "tbsp", "onion", [
          { recipeId: "salsa", quantity: 2 },
        ]),
        item("1 tsp olive oil", 1, "tsp", "oil"),
      ],
      [onion, oil],
    );
    // Spoons stay spoons, whatever the shopping unit (fl oz here).
    expect(texts(plan.items)).toEqual(["2 red onions", "2⅓ tbsp olive oil"]);
    expect(plan.items[0]?.recipes).toEqual([
      { recipeId: "chili", quantity: 1 },
      { recipeId: "salsa", quantity: 0.125 },
    ]);
  });

  it("adds spoons and cups in the largest one the recipes used, never a weight", () => {
    const salt = facts("salt", "salt", { shoppingUnit: "oz" });
    const broth = facts("broth", "vegetable broth", { shoppingUnit: "fl-oz" });
    const plan = planCleanUp(
      [
        item("1½ tsp salt", 1.5, "tsp", "salt"),
        item("1 cup vegetable broth", 1, "cup", "broth"),
        item("¾ tsp salt", 0.75, "tsp", "salt"),
        item("4 tbsp vegetable broth", 4, "tbsp", "broth"),
      ],
      [salt, broth],
    );
    expect(texts(plan.items)).toEqual([
      "2¼ tsp salt",
      "1¼ cups vegetable broth",
    ]);
  });

  it("keeps rows apart, side by side, when an amount can't be converted", () => {
    const greens = facts("greens", "green onion", { shoppingUnit: "bunch" });
    const scallion = facts("scallion", "scallion", { sameAsId: "greens" });
    const list = [
      item("1 bunch green onions", 1, "bunch", "greens"),
      item("Milk", null, null, null),
      item("2 scallions", 2, null, "scallion"),
    ];
    const plan = planCleanUp(list, [greens, scallion]);
    expect(texts(plan.items)).toEqual([
      "1 bunch green onions",
      "2 scallions",
      "Milk",
    ]);
    expect(plan.items.map((i) => i.ingredientId)).toEqual([
      "greens",
      "greens",
      null,
    ]);
    expect(plan.combined).toBe(0);
  });

  it("folds items with no amount into one row, and leaves a lone item's words alone", () => {
    const salt = facts("salt", "salt", { shoppingUnit: "each" });
    const chicken = facts("chicken", "chicken breast", { shoppingUnit: "lb" });
    const plan = planCleanUp(
      [
        item("Salt, to taste", null, null, "salt", [
          { recipeId: "chili", quantity: null },
        ]),
        item("1½ lb chicken breasts (about 3)", 1.5, "lb", "chicken"),
        item("Salt", null, null, "salt", [
          { recipeId: "tacos", quantity: null },
        ]),
      ],
      [salt, chicken],
    );
    expect(texts(plan.items)).toEqual([
      "Salt, to taste",
      "1½ lb chicken breasts (about 3)",
    ]);
    expect(plan.items[0]?.recipes.map((r) => r.recipeId)).toEqual([
      "chili",
      "tacos",
    ]);
  });

  it("counts the items that leave Other for an aisle", () => {
    const tortilla = facts("tortilla", "corn tortilla", {
      aisle: "bakery",
      shoppingUnit: "package",
    });
    const milk = facts("milk", "milk", { aisle: "dairy-and-eggs" });
    const list = [
      item("12 corn tortillas", 12, null, "tortilla"),
      item("1 cup milk", 1, "cup", "milk"),
      item("Paper towels", null, null, null),
    ];
    // Before: corn tortillas under Other, milk already in its aisle.
    const known = [{ ...tortilla, aisle: null }, milk];
    expect(planCleanUp(list, [tortilla, milk], known).sorted).toBe(1);
  });
});

describe("learnedFacts", () => {
  const list = [
    item("2 cloves garlic", 2, "clove", "garlic"),
    item("1 tsp minced garlic", 1, "tsp", "minced"),
  ];
  const sent = cleanUpRequest(list, [
    facts("garlic", "garlic", { aisle: "produce" }),
    facts("minced", "minced garlic"),
  ]);
  const answer = (
    ingredients: Partial<CleanUpAnswer["ingredients"][number]>[],
  ): CleanUpAnswer => ({
    ingredients: ingredients.map((a) => ({
      id: "",
      sameAs: null,
      aisle: "produce",
      shoppingUnit: "head",
      conversions: [],
      ...a,
    })),
  });

  it("sends the units each ingredient's items use", () => {
    expect(sent.ingredients.map((i) => i.unitsOnList)).toEqual([
      ["clove"],
      ["tsp"],
    ]);
  });

  it("fills what's missing and keeps what the catalog knows", () => {
    const learned = learnedFacts(
      sent,
      answer([
        {
          id: "garlic",
          aisle: "spices-and-seasonings",
          conversions: [{ unit: "clove", inShoppingUnit: 0.1 }],
        },
        { id: "minced", sameAs: "garlic" },
      ]),
    );
    expect(learned?.[0]).toEqual(
      facts("garlic", "garlic", {
        aisle: "produce",
        shoppingUnit: "head",
        conversions: { clove: 0.1 },
      }),
    );
    expect(learned?.[1]?.sameAsId).toBe("garlic");
  });

  it("refuses an answer that doesn't hold together", () => {
    const refused = [
      answer([{ id: "garlic" }]),
      answer([{ id: "garlic" }, { id: "garlic" }]),
      answer([{ id: "garlic" }, { id: "minced", sameAs: "onion" }]),
      answer([{ id: "garlic" }, { id: "minced", sameAs: "minced" }]),
      answer([
        { id: "garlic", sameAs: "minced" },
        { id: "minced", sameAs: "garlic" },
      ]),
    ];
    for (const bad of refused) expect(learnedFacts(sent, bad)).toBeNull();
  });
});

describe("canCleanUp and canUndo", () => {
  const list = [
    item("2 cloves garlic", 2, "clove", "garlic"),
    item("Milk", null, null, null),
  ];

  it("runs once until something new is added, and again after Undo", () => {
    expect(canCleanUp(null, list)).toBe(true);
    const done = { after: list, undoneAt: null };
    expect(canCleanUp(done, list)).toBe(false);
    // Checking one off isn't new.
    expect(canCleanUp(done, list.slice(0, 1))).toBe(false);
    expect(canCleanUp(done, [...list, item("1 onion", 1, null, "onion")])).toBe(
      true,
    );
    const changed = [{ ...list[0], quantity: 4, text: "4 cloves garlic" }];
    expect(canCleanUp(done, changed as CleanUpItem[])).toBe(true);
    expect(canCleanUp({ after: list, undoneAt: new Date() }, list)).toBe(true);
  });

  it("has nothing to clean on a list with no ingredients", () => {
    expect(canCleanUp(null, [item("Milk", null, null, null)])).toBe(false);
  });

  it("undoes only while the list is as the clean-up left it", () => {
    const done = { after: list, undoneAt: null };
    expect(canUndo(done, [...list].reverse())).toBe(true);
    expect(canUndo(done, list.slice(0, 1))).toBe(false);
    expect(canUndo({ ...done, undoneAt: new Date() }, list)).toBe(false);
    expect(canUndo(null, list)).toBe(false);
    expect(sameList(list, [...list].reverse())).toBe(true);
  });
});
