import { beforeEach, describe, expect, it } from "bun:test";
import { OWNER, postgresRepositories } from "@/tests/_support/app";
import { resetDatabase } from "@/tests/_support/database";
import { groceryFixture } from "@/tests/_support/grocery";

// On Postgres: the mock has no catalog, so no aisles of its own to come first.
describe("getGroceryList (Postgres)", () => {
  beforeEach(resetDatabase);

  // D112: an item whose ingredient has no aisle, or that has no ingredient, is shown in the
  // aisle its words say; the catalog's own aisle comes first, and nothing is stored.
  it("shows each item in its catalog aisle, or the one its words say", async () => {
    const g = await groceryFixture(postgresRepositories());
    const recipeId = (await g.app.newRecipe(g.bookId, { title: "Bowl" })).id;
    const line = (raw: string, name: string, aisle: "frozen" | null) => ({
      raw,
      quantity: null,
      unit: null,
      name,
      note: null,
      optional: false,
      catalogName: name,
      aisle,
    });
    await g.app.repos.recipes.update(recipeId, {
      ingredients: [
        // The catalog says frozen, and the catalog wins over the words.
        line("1 bag spinach", "spinach", "frozen"),
        line("baby spinach", "baby spinach", null),
        line(
          "boneless skinless chicken breast",
          "boneless skinless chicken breast",
          null,
        ),
        line("water", "water", null),
      ],
    });
    await g.app.addRecipesToList(g.planId, [{ recipeId }], OWNER);
    await g.app.addGroceryItem(g.planId, "cream cheese", OWNER);
    await g.app.addGroceryItem(g.planId, "paper towels", OWNER);

    expect(
      (await g.app.getGroceryList(g.planId, OWNER)).map((item) => [
        item.text,
        item.aisle,
      ]),
    ).toEqual([
      ["spinach", "frozen"],
      ["baby spinach", "produce"],
      ["boneless skinless chicken breast", "meat-and-seafood"],
      ["water", null],
      ["cream cheese", "dairy-and-eggs"],
      ["paper towels", null],
    ]);
    // The guess isn't written to the catalog.
    const [spinach] = (await g.app.getGroceryList(g.planId, OWNER)).filter(
      (item) => item.text === "baby spinach",
    );
    const [facts] = await g.app.repos.recipes.getIngredientFacts([
      spinach?.ingredientId ?? "",
    ]);
    expect(facts?.aisle).toBeNull();
  });
});
