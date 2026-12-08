import { describe, expect, it } from "bun:test";
import { guessAisle } from "@/src/entities/aisle-guess";

// D112: the aisle an item's words say, for an item the catalog has none for.
const guesses = (texts: string[]) => texts.map(guessAisle);

describe("guessAisle", () => {
  it("reads the name's main word, last, past prep words and brands", () => {
    expect(
      guesses([
        "boneless skinless chicken breast",
        "pistachios, roughly chopped",
        "2 tbsp chopped parsley",
        "1 cup Land O Lakes® butter, softened",
        "Simply Nature organic white rice",
        "1 lb salmon fillet",
        "2 cups baby spinach",
      ]),
    ).toEqual([
      "meat-and-seafood",
      "pantry",
      "produce",
      "dairy-and-eggs",
      "pantry",
      "meat-and-seafood",
      "produce",
    ]);
  });

  it("knows a phrase before its last word", () => {
    expect(
      guesses([
        "2 tbsp peanut butter",
        "1 tbsp butter",
        "1 can coconut milk",
        "1 cup milk",
        "2 tbsp lemon juice",
        "1 cup orange juice",
        "1 tbsp apple cider vinegar",
        "½ tsp cream of tartar",
      ]),
    ).toEqual([
      "pantry",
      "dairy-and-eggs",
      "canned-and-jarred",
      "dairy-and-eggs",
      "produce",
      "drinks",
      "condiments-and-sauces",
      "baking",
    ]);
  });

  it("makes a dried or ground herb a spice, and dried fruit or beans dry goods", () => {
    expect(
      guesses([
        "1 tsp dried oregano",
        "2 tbsp fresh oregano",
        "1 tsp ground ginger",
        "1 tbsp fresh ginger",
        "½ cup dried cranberries",
        "1 lb dried black beans",
        "1 can black beans",
      ]),
    ).toEqual([
      "spices-and-seasonings",
      "produce",
      "spices-and-seasonings",
      "produce",
      "pantry",
      "pantry",
      "canned-and-jarred",
    ]);
  });

  it("takes a pepper's or a chile's kind from the word before it", () => {
    expect(
      guesses([
        "1 red bell pepper",
        "1 poblano pepper",
        "½ tsp black pepper",
        "2 ancho chiles",
        "1 tsp crushed red pepper flakes",
      ]),
    ).toEqual([
      "produce",
      "produce",
      "spices-and-seasonings",
      "spices-and-seasonings",
      "spices-and-seasonings",
    ]);
  });

  it("reads the whole name, then each option", () => {
    expect(
      guesses([
        "2 tbsp avocado or olive oil",
        "1 cup chicken stock or water",
        "salt & pepper",
        "1 cup half and half",
        "1 can tuna in olive oil",
      ]),
    ).toEqual([
      "pantry",
      "canned-and-jarred",
      "spices-and-seasonings",
      "dairy-and-eggs",
      "canned-and-jarred",
    ]);
  });

  it("leaves water and what it doesn't know under Other", () => {
    expect(guesses(["2 cups water", "ice water", "paper towels"])).toEqual([
      null,
      null,
      null,
    ]);
    expect(guessAisle("1 bag ice")).toBe("frozen");
  });

  it("goes by a can or by frozen when the words say so", () => {
    expect(
      guesses(["1 can corn", "1 cup corn", "1 bag frozen spinach"]),
    ).toEqual(["canned-and-jarred", "frozen", "frozen"]);
  });

  it("reads a plural the parser leaves as it is", () => {
    expect(guesses(["2 zucchinis", "3 chilis"])).toEqual([
      "produce",
      "produce",
    ]);
  });

  it("reads a count the parser took for a unit", () => {
    expect(guesses(["4 whole cloves", "4 garlic cloves"])).toEqual([
      "spices-and-seasonings",
      "produce",
    ]);
  });
});
