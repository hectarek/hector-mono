import { describe, expect, it } from "bun:test";
import {
  type CleanUpAnswer,
  type CleanUpItem,
  canCleanUp,
  canUndo,
  cleanUpRequest,
  type IngredientFacts,
  itemParts,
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

  it("counts the items that move to another aisle than the list showed", () => {
    const tortilla = facts("tortilla", "corn tortilla", {
      aisle: "bakery",
      shoppingUnit: "package",
    });
    const corn = facts("corn", "corn", { aisle: "produce" });
    const tostone = facts("tostone", "tostones", { aisle: "frozen" });
    const milk = facts("milk", "milk", { aisle: "dairy-and-eggs" });
    const list = [
      item("12 corn tortillas", 12, null, "tortilla"),
      item("1 cup corn", 1, "cup", "corn"),
      item("1 bag tostones", 1, null, "tostone"),
      item("1 cup milk", 1, "cup", "milk"),
      item("Paper towels", null, null, null),
    ];
    // Before, only milk had an aisle in the catalog. The rule showed the tortillas in the bakery
    // and the corn under frozen, and knew no aisle for tostones (D112): the corn and the tostones
    // moved.
    const known = [
      { ...tortilla, aisle: null },
      { ...corn, aisle: null },
      { ...tostone, aisle: null },
      milk,
    ];
    expect(
      planCleanUp(list, [tortilla, corn, tostone, milk], known).sorted,
    ).toBe(2);
  });
});

// D111: the items asked about one by one. An item that names several products goes into their
// rows, and an amount a recipe left out is estimated into the row's total.
describe("planCleanUp with what the items are", () => {
  const salt = facts("salt", "salt", { aisle: "spices-and-seasonings" });
  const pepper = facts("pepper", "black pepper");
  const ground = facts("ground", "ground pepper", { sameAsId: "pepper" });
  const fresh = facts("fresh", "fresh ground pepper", { sameAsId: "pepper" });
  const tsp = (quantity: number) => ({ quantity, unit: "tsp" as const });
  const part = (ingredientId: string, amount: ReturnType<typeof tsp>) => ({
    ingredientId,
    amount,
  });

  it("splits an item into the rows of what it names, with estimates in the totals and shares", () => {
    const list = [
      item("¾ tsp salt", 0.75, "tsp", "salt", [
        { recipeId: "kofta", quantity: 0.75 },
      ]),
      item("½ tsp ground pepper", 0.5, "tsp", "ground", [
        { recipeId: "bowl", quantity: 0.5 },
      ]),
      item("salt & pepper", null, null, null, [
        { recipeId: "kofta", quantity: null },
      ]),
      item("fresh ground pepper (to taste)", null, null, "fresh", [
        { recipeId: "bowl", quantity: null },
      ]),
    ];
    const [, , saltAndPepper, toTaste] = list;
    const parts = new Map([
      [
        saltAndPepper?.id ?? "",
        [part("salt", tsp(0.5)), part("pepper", tsp(0.25))],
      ],
      [toTaste?.id ?? "", [part("fresh", tsp(0.25))]],
    ]);
    const plan = planCleanUp(
      list,
      [salt, pepper, ground, fresh],
      undefined,
      parts,
    );
    expect(texts(plan.items)).toEqual(["1¼ tsp salt", "1 tsp black pepper"]);
    expect(plan.items.map((i) => i.recipes)).toEqual([
      [{ recipeId: "kofta", quantity: 1.25 }],
      [
        { recipeId: "bowl", quantity: 0.75 },
        { recipeId: "kofta", quantity: 0.25 },
      ],
    ]);
    expect(plan.combined).toBe(2);
  });

  it("splits an item whose own ingredient names several products", () => {
    const both = facts("both", "salt & pepper");
    const list = [
      item("1 tsp salt", 1, "tsp", "salt"),
      item("Salt & pepper", null, null, "both"),
      item("¼ tsp black pepper", 0.25, "tsp", "pepper"),
    ];
    const parts = new Map([
      [list[1]?.id ?? "", [part("salt", tsp(0.5)), part("pepper", tsp(0.25))]],
    ]);
    const plan = planCleanUp(list, [salt, pepper, both], undefined, parts);
    expect(texts(plan.items)).toEqual(["1½ tsp salt", "½ tsp black pepper"]);
  });

  it("keeps an item whole when one of its parts has no row to go into", () => {
    const list = [
      item("¾ tsp salt", 0.75, "tsp", "salt"),
      item("salt & pepper", null, null, null),
    ];
    const parts = new Map([
      [list[1]?.id ?? "", [part("salt", tsp(0.5)), part("pepper", tsp(0.25))]],
    ]);
    const plan = planCleanUp(list, [salt, pepper], undefined, parts);
    expect(texts(plan.items)).toEqual(["¾ tsp salt", "salt & pepper"]);
    expect(plan.combined).toBe(0);
  });

  it("leaves out an estimate the row can't convert", () => {
    const basil = facts("basil", "basil");
    const list = [
      item("4 tbsp basil", 4, "tbsp", "basil", [
        { recipeId: "pesto", quantity: 4 },
      ]),
      item("Fresh basil leaves", null, null, "basil", [
        { recipeId: "pasta", quantity: null },
      ]),
    ];
    const parts = new Map([
      [
        list[1]?.id ?? "",
        [
          {
            ingredientId: "basil",
            amount: { quantity: 1, unit: "bunch" as const },
          },
        ],
      ],
    ]);
    const plan = planCleanUp(list, [basil], undefined, parts);
    expect(texts(plan.items)).toEqual(["4 tbsp basil"]);
    expect(plan.items[0]?.recipes).toEqual([
      { recipeId: "pesto", quantity: 4 },
      { recipeId: "pasta", quantity: null },
    ]);
  });

  it("keeps the words of a lone item, and of a row with no amounts, estimates or not", () => {
    const list = [
      item("Fine salt", null, null, "salt"),
      item("Pepper, to taste", null, null, "pepper"),
      item("Ground pepper", null, null, "ground"),
    ];
    const parts = new Map(
      list.map((i) => [i.id, [part(i.ingredientId ?? "", tsp(0.25))]]),
    );
    const plan = planCleanUp(list, [salt, pepper, ground], undefined, parts);
    expect(texts(plan.items)).toEqual(["Fine salt", "Pepper, to taste"]);
  });

  it("puts an item with no ingredient and its own amount into the row it names", () => {
    const lemon = facts("lemon", "lemon", { shoppingUnit: "each" });
    const list = [
      item("1 lemon", 1, null, "lemon"),
      item("2 lemons", 2, null, null),
    ];
    // The item's own amount, not the part's.
    const parts = new Map([
      [
        list[1]?.id ?? "",
        [
          {
            ingredientId: "lemon",
            amount: { quantity: 5, unit: "each" as const },
          },
        ],
      ],
    ]);
    const plan = planCleanUp(list, [lemon], undefined, parts);
    expect(texts(plan.items)).toEqual(["3 lemons"]);
  });
});

describe("itemParts", () => {
  const list = [
    item("1 tsp salt", 1, "tsp", "salt"),
    item("salt & pepper", null, null, null, [
      { recipeId: "kofta", quantity: null },
    ]),
    item("Pepper", null, null, "pepper"),
  ];
  const [, saltAndPepper, toTaste] = list;
  const request = cleanUpRequest(
    list,
    [facts("salt", "salt"), facts("pepper", "black pepper")],
    new Map([["kofta", { title: "Kofta", servings: 4 }]]),
  );
  const parts = (
    id: string,
    given: { ingredient: string; quantity: number }[],
  ) => ({
    id,
    parts: given.map((p) => ({ ...p, unit: "tsp" as const })),
  });

  it("sends the items with no amount or no ingredient, with their recipes", () => {
    expect(request.items).toEqual([
      {
        id: saltAndPepper?.id ?? "",
        text: "salt & pepper",
        ingredientId: null,
        recipes: [{ title: "Kofta", servings: 4 }],
      },
      {
        id: toTaste?.id ?? "",
        text: "Pepper",
        ingredientId: "pepper",
        recipes: [],
      },
    ]);
  });

  it("keeps the parts that hold together, and leaves an item out otherwise", () => {
    const answer = (items: CleanUpAnswer["items"]): CleanUpAnswer => ({
      ingredients: [],
      items,
    });
    const usable = itemParts(
      request,
      answer([
        parts(saltAndPepper?.id ?? "", [
          { ingredient: "salt", quantity: 0.5 },
          { ingredient: "pepper", quantity: 0.25 },
        ]),
        // A second answer for the same item doesn't count.
        parts(saltAndPepper?.id ?? "", []),
      ]),
    );
    expect(usable.get(saltAndPepper?.id ?? "")).toEqual([
      { ingredientId: "salt", amount: { quantity: 0.5, unit: "tsp" } },
      { ingredientId: "pepper", amount: { quantity: 0.25, unit: "tsp" } },
    ]);

    const refused = [
      parts(toTaste?.id ?? "", []),
      parts(toTaste?.id ?? "", [{ ingredient: "paprika", quantity: 1 }]),
      parts(toTaste?.id ?? "", [
        { ingredient: "pepper", quantity: 1 },
        { ingredient: "pepper", quantity: 1 },
      ]),
      parts(toTaste?.id ?? "", [{ ingredient: "pepper", quantity: 0 }]),
      // An item that wasn't asked about.
      parts(list[0]?.id ?? "", [{ ingredient: "salt", quantity: 1 }]),
    ];
    for (const bad of refused) {
      expect(itemParts(request, answer([bad])).size).toBe(0);
    }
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
    items: [],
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
