import { describe, expect, it } from "bun:test";
import { PRODUCE, produceFor } from "@/src/entities/produce";

// D118: a recipe's drawing is the first its title names, or one by chance that stays the same.
describe("produceFor", () => {
  const recipe = (
    title: string,
    id = "68fd1b27-ce76-4f18-ba9c-a102874a186f",
  ) => ({
    id,
    title,
  });

  it("takes the first drawing the title names", () => {
    expect(
      [
        "Weeknight Chili",
        "Mushroom Risotto",
        "Garlic Bread with Tomatoes",
        "Lemon Bars",
        "Roasted Red Peppers",
        "Chiles Rellenos",
        "Shrimp Tacos with Guacamole",
        "Spaghetti alla Marinara",
      ].map((title) => produceFor(recipe(title))),
    ).toEqual([
      "chili",
      "mushroom",
      "garlic",
      "lemon",
      "pepper",
      "chili",
      "avocado",
      "tomato",
    ]);
  });

  it("gives a title that names none the same one every time", () => {
    expect(produceFor(recipe("Sunday Dinner"))).toBe(
      produceFor(recipe("Sunday Dinner")),
    );
    // The same recipe, renamed to another that names none, keeps its drawing.
    expect(produceFor(recipe("Sunday Dinner"))).toBe(
      produceFor(recipe("Family Supper")),
    );
  });

  it("uses every drawing across recipes", () => {
    const seen = new Set(
      Array.from({ length: 400 }, (_, index) =>
        produceFor(recipe("Sunday Dinner", `recipe-${index}`)),
      ),
    );
    expect([...seen].sort()).toEqual([...PRODUCE].sort());
  });
});
