import { expect, it } from "bun:test";
import { CleanUpError, UnauthorizedError } from "@/src/entities/errors/common";
import type { CleanUpRequest } from "@/src/entities/grocery-cleanup";
import {
  describeEachBackend,
  makeApp,
  OWNER,
  PARTNER,
} from "@/tests/_support/app";

// A plan whose list has onions and olive oil written two ways each, from two recipes.
async function onionsAndOil() {
  const app = makeApp();
  const planId = await app.newSpace("meal-plan", OWNER, "My Plan");
  const bookId = await app.newSpace("recipe-book");
  const chili = await app.newRecipe(bookId, {
    title: "Chili",
    ingredients: [{ raw: "1 yellow onion" }, { raw: "2 tbsp olive oil" }],
  });
  const soup = await app.newRecipe(bookId, {
    title: "Soup",
    ingredients: [{ raw: "1 onion" }, { raw: "1 tsp extra virgin olive oil" }],
  });
  await app.addRecipesToList(planId, [{ recipeId: chili.id }], OWNER);
  await app.addRecipesToList(planId, [{ recipeId: soup.id }], OWNER);
  // The AI's answer: yellow onions are onions, bought each; extra virgin is olive oil, by the
  // tablespoon.
  app.cleaner.answerFor = (request: CleanUpRequest) => {
    const id = (name: string) =>
      request.ingredients.find((i) => i.name === name)?.id ?? null;
    return {
      ingredients: request.ingredients.map((i) => ({
        id: i.id,
        sameAs:
          i.name === "yellow onion"
            ? id("onion")
            : i.name === "extra virgin olive oil"
              ? id("olive oil")
              : null,
        aisle: i.name.includes("onion") ? "produce" : "pantry",
        shoppingUnit: i.name.includes("onion") ? "each" : "tbsp",
        conversions: [],
      })),
      items: [],
    };
  };
  const list = async () =>
    (await app.getGroceryList(planId, OWNER)).map((item) => item.text);
  return { app, planId, bookId, chili, soup, list };
}

describeEachBackend("Clean up for Groceries", () => {
  it("puts like items together as one row, with their amounts added up", async () => {
    const { app, planId, list } = await onionsAndOil();
    expect(await list()).toEqual([
      "1 yellow onion",
      "2 tbsp olive oil",
      "1 onion",
      "1 tsp extra virgin olive oil",
    ]);

    const result = await app.cleanUpGroceryList(planId, OWNER);
    expect(result.combined).toBe(2);
    // The catalog knew no aisle for any of them, but the rule (D112) already showed each in the
    // aisle the AI gave, so none moved.
    expect(result.sorted).toBe(0);
    expect(await list()).toEqual(["2 onions", "2⅓ tbsp olive oil"]);
    const [onions] = await app.getGroceryList(planId, OWNER);
    expect(onions?.recipes.map((r) => [r.title, r.quantity])).toEqual([
      ["Chili", 1],
      ["Soup", 1],
    ]);
    // Others on the list hear of it (D21).
    expect(app.realtime.published.length).toBeGreaterThan(0);
  });

  it("runs once until something new is added", async () => {
    const { app, planId, bookId } = await onionsAndOil();
    await app.cleanUpGroceryList(planId, OWNER);
    expect(await app.getCleanUpState(planId, OWNER)).toEqual({
      canCleanUp: false,
      canUndo: true,
    });
    await expect(app.cleanUpGroceryList(planId, OWNER)).rejects.toEqual(
      new CleanUpError("already-clean"),
    );

    const stew = await app.newRecipe(bookId, {
      title: "Stew",
      ingredients: [{ raw: "2 carrots" }],
    });
    await app.addRecipesToList(planId, [{ recipeId: stew.id }], OWNER);
    expect(await app.getCleanUpState(planId, OWNER)).toEqual({
      canCleanUp: true,
      canUndo: false,
    });
    await expect(app.undoCleanUp(planId, OWNER)).rejects.toEqual(
      new CleanUpError("cannot-undo"),
    );
  });

  it("undoes, putting the list back as it was, and can run again after", async () => {
    const { app, planId, list } = await onionsAndOil();
    const before = await app.getGroceryList(planId, OWNER);
    await app.cleanUpGroceryList(planId, OWNER);
    await app.undoCleanUp(planId, OWNER);

    const after = await app.getGroceryList(planId, OWNER);
    expect(after.map((i) => [i.id, i.text, i.quantity, i.unit])).toEqual(
      before.map((i) => [i.id, i.text, i.quantity, i.unit]),
    );
    expect(after.map((i) => i.recipes.map((r) => r.recipeId))).toEqual(
      before.map((i) => i.recipes.map((r) => r.recipeId)),
    );
    expect(await app.getCleanUpState(planId, OWNER)).toEqual({
      canCleanUp: true,
      canUndo: false,
    });
    await app.cleanUpGroceryList(planId, OWNER);
    expect(await list()).toEqual(["2 onions", "2⅓ tbsp olive oil"]);
  });

  it("keeps what the catalog learned, and asks only about what it doesn't know", async () => {
    const { app, planId } = await onionsAndOil();
    await app.cleanUpGroceryList(planId, OWNER);
    const onionId =
      app.cleaner.requests[0]?.ingredients.find((i) => i.name === "onion")
        ?.id ?? "";
    const [facts] = await app.repos.recipes.getIngredientFacts([onionId]);
    expect(facts).toMatchObject({
      shoppingUnit: "each",
      sameAsId: null,
    });

    await app.undoCleanUp(planId, OWNER);
    await app.cleanUpGroceryList(planId, OWNER);
    const again = app.cleaner.requests[1]?.ingredients.find(
      (i) => i.name === "onion",
    );
    expect(again?.shoppingUnit).toBe("each");
  });

  it("changes nothing when the answer doesn't hold together, or the AI fails", async () => {
    const { app, planId, list } = await onionsAndOil();
    const before = await list();
    app.cleaner.answerFor = () => ({ ingredients: [], items: [] });
    await expect(app.cleanUpGroceryList(planId, OWNER)).rejects.toEqual(
      new CleanUpError("no-answer"),
    );
    app.cleaner.failWith = "budget-paused";
    await expect(app.cleanUpGroceryList(planId, OWNER)).rejects.toEqual(
      new CleanUpError("budget-paused"),
    );
    expect(await list()).toEqual(before);
    expect(await app.getCleanUpState(planId, OWNER)).toMatchObject({
      canCleanUp: true,
    });
  });

  it("records every run that asked the AI, a failed one too, and only applied ones count", async () => {
    const { app, planId } = await onionsAndOil();
    const answer = app.cleaner.answerFor;
    app.cleaner.answerFor = () => ({ ingredients: [], items: [] });
    await expect(app.cleanUpGroceryList(planId, OWNER)).rejects.toEqual(
      new CleanUpError("no-answer"),
    );
    app.cleaner.answerFor = answer;
    app.cleaner.failWith = "service-unavailable";
    await expect(app.cleanUpGroceryList(planId, OWNER)).rejects.toEqual(
      new CleanUpError("service-unavailable"),
    );
    app.cleaner.failWith = null;
    // Two failed runs don't stop it, and don't count as a clean-up to undo.
    expect(await app.getCleanUpState(planId, OWNER)).toEqual({
      canCleanUp: true,
      canUndo: false,
    });
    await app.cleanUpGroceryList(planId, OWNER);
    expect(await app.getCleanUpState(planId, OWNER)).toEqual({
      canCleanUp: false,
      canUndo: true,
    });

    const runs = await app.repos.groceryCleanups.list(planId);
    expect(
      runs.map((r) => [r.outcome, r.answer === null, r.after === null]),
    ).toEqual([
      ["no-answer", false, true],
      ["service-unavailable", true, true],
      ["applied", false, false],
    ]);
    expect(runs.every((r) => r.model === "mock" && r.before.length === 4)).toBe(
      true,
    );
  });

  it("puts salt & pepper into the salt and pepper rows, with what the recipe left out estimated", async () => {
    const app = makeApp();
    const planId = await app.newSpace("meal-plan", OWNER, "My Plan");
    const bookId = await app.newSpace("recipe-book");
    const kofta = await app.newRecipe(bookId, {
      title: "Kofta",
      yieldServings: 4,
      ingredients: [{ raw: "¾ tsp salt" }, { raw: "salt & pepper" }],
    });
    const bowl = await app.newRecipe(bookId, {
      title: "Salmon bowl",
      ingredients: [{ raw: "½ tsp black pepper" }],
    });
    await app.addRecipesToList(planId, [{ recipeId: kofta.id }], OWNER);
    await app.addRecipesToList(planId, [{ recipeId: bowl.id }], OWNER);
    app.cleaner.answerFor = (request: CleanUpRequest) => {
      const id = (name: string) =>
        request.ingredients.find((i) => i.name === name)?.id ?? "";
      return {
        ingredients: request.ingredients.map((i) => ({
          id: i.id,
          sameAs: null,
          aisle: "spices-and-seasonings",
          shoppingUnit: "tsp",
          conversions: [],
        })),
        items: request.items.map((item) => ({
          id: item.id,
          parts: [
            { ingredient: id("salt"), quantity: 0.5, unit: "tsp" },
            { ingredient: id("black pepper"), quantity: 0.25, unit: "tsp" },
          ],
        })),
      };
    };

    const result = await app.cleanUpGroceryList(planId, OWNER);
    // Asked about by itself, with its recipe.
    expect(app.cleaner.requests[0]?.items).toEqual([
      expect.objectContaining({
        text: "salt & pepper",
        recipes: [{ title: "Kofta", servings: 4 }],
      }),
    ]);
    const list = await app.getGroceryList(planId, OWNER);
    expect(
      list.map((i) => [i.text, i.recipes.map((r) => [r.title, r.quantity])]),
    ).toEqual([
      ["1¼ tsp salt", [["Kofta", 1.25]]],
      [
        "¾ tsp black pepper",
        [
          ["Salmon bowl", 0.5],
          ["Kofta", 0.25],
        ],
      ],
    ]);
    expect(result.combined).toBe(1);

    // Undo puts it back as it was.
    await app.undoCleanUp(planId, OWNER);
    expect(
      (await app.getGroceryList(planId, OWNER)).map((i) => i.text),
    ).toEqual(["¾ tsp salt", "salt & pepper", "½ tsp black pepper"]);
  });

  it("is for editors of the plan, and needs something to clean", async () => {
    const { app, planId } = await onionsAndOil();
    await app.join(planId, PARTNER, "viewer");
    await expect(
      app.cleanUpGroceryList(planId, PARTNER),
    ).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(app.undoCleanUp(planId, PARTNER)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );

    const empty = await app.newSpace("meal-plan", OWNER, "Empty");
    await expect(app.cleanUpGroceryList(empty, OWNER)).rejects.toEqual(
      new CleanUpError("nothing-to-clean"),
    );
    expect(await app.getCleanUpState(empty, OWNER)).toEqual({
      canCleanUp: false,
      canUndo: false,
    });
  });
});
