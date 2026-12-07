import type { Aisle } from "./aisles";
import { parseIngredientLine, singularize } from "./ingredient-line";

// An aisle for a grocery item the catalog has none for (docs/ux-plan.md D112), guessed from its
// words with no AI. The catalog's own aisle, from the import reader (D25) or Clean up (D109),
// always comes first: this only fills the gap, each time the list is read, and is never stored.
// The words follow the aisles the AI gave the catalog, so a guess and a later clean-up agree.
export function guessAisle(text: string): Aisle | null {
  const { name, unit } = parseIngredientLine(text);
  const named = plain(name ?? text);
  // The whole name first, so "avocado or olive oil" is oil; then each option, so "chicken stock
  // or water" is stock; then the text as written, for a count the parser took for a unit
  // ("4 whole cloves").
  const guess = [named, ...named.split(OPTIONS), plain(text)]
    .map((part) => aisleOfWords(wordsOf(part.split(/ (?:in|with) /)[0] ?? "")))
    .find((aisle) => aisle !== null);
  if (unit === "can" && (!guess || guess === "produce" || guess === "frozen")) {
    return "canned-and-jarred";
  }
  return guess ?? null;
}

function plain(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

const OPTIONS = / or | and\/or | and | & |\//;

// Read from the end, as an English name puts its main word last ("boneless skinless chicken
// breast" is chicken, "pistachios roughly chopped" pistachios), a phrase before its last word
// ("peanut butter" isn't dairy). Words the list doesn't know, such as brands, are passed over.
function aisleOfWords(words: string[]): Aisle | null {
  if (words.includes("frozen")) return "frozen";
  if (words.includes("canned")) return "canned-and-jarred";
  for (let end = words.length - 1; end >= 0; end--) {
    for (const length of [3, 2]) {
      const phrase = words.slice(end - length + 1, end + 1);
      const aisle =
        phrase.length === length ? ENTRIES.get(phrase.join(" ")) : undefined;
      if (aisle) return aisle;
    }
    const word = words[end] ?? "";
    // Water from the tap isn't bought ("ice water", "water for sautéing").
    if (word === "water") return null;
    // A plural the parser leaves alone ("zucchinis", "chilis": it keeps words ending in
    // "is") is tried without its "s" too.
    const aisle =
      ENTRIES.get(word) ??
      (word.endsWith("s") ? ENTRIES.get(word.slice(0, -1)) : undefined);
    if (!aisle) continue;
    // A pepper or chile takes its kind from the word before it: "poblano pepper" is produce,
    // "ancho chile" a spice.
    const kind = SORTED_BY_KIND.has(word)
      ? ENTRIES.get(words[end - 1] ?? "")
      : undefined;
    return kind ?? kindOf(word, aisle, words);
  }
  return null;
}

// "Dried" or "ground" makes an herb a spice and fresh fruit or canned beans dry goods; "fresh"
// makes a dried herb fresh.
function kindOf(word: string, aisle: Aisle, words: string[]): Aisle {
  const dried = words.some((w) => DRIED.has(w));
  if (HERBS.has(word)) {
    if (dried && !words.includes("fresh")) return "spices-and-seasonings";
    if (words.includes("fresh")) return "produce";
    return aisle;
  }
  const dry = words.includes("dried") || words.includes("dry");
  if (dry && (aisle === "produce" || aisle === "canned-and-jarred")) {
    return "pantry";
  }
  return aisle;
}

function wordsOf(text: string): string[] {
  return (text.match(/\p{L}+/gu) ?? []).map(singularize);
}

const SORTED_BY_KIND = new Set(["pepper", "chile", "chili", "chily"]);

const DRIED = new Set(["dried", "dry", "ground", "granulated", "powdered"]);

const HERBS = new Set(
  "basil cilantro coriander dill mint parsley chive rosemary sage thyme tarragon oregano marjoram lemongrass ginger garlic turmeric chili chile chily"
    .split(" ")
    .map(singularize),
);

// Each aisle's words and phrases, singular or plural, comma-separated.
const WORDS: Record<Aisle, string> = {
  produce:
    "apple, apricot, artichoke, arugula, asparagus, avocado, banana, basil, bean sprout, beet, bell pepper, berry, blackberry, blueberry, bok choy, broccoli, broccolini, brussels sprout, cabbage, cantaloupe, carrot, cassava, cauliflower, cauliflower rice, celery, chard, cherry, chili, chilies, chile, chili pepper, chive, cilantro, clementine, coconut, collard, corn on the cob, cranberry, cucumber, curry leaf, dill, ear of corn, eggplant, endive, fennel, fig, fruit, garlic, garlic clove, ginger, grape, grapefruit, green, green bean, greens, habanero, green onion, green pepper, guacamole, herb, jalapeno, jalapeno pepper, jicama, kale, kiwi, leek, lemon, lemongrass, lettuce, lime, mango, melon, microgreen, mint, mushroom, nectarine, okra, onion, orange, orange pepper, papaya, parsley, parsnip, peach, pear, pico de gallo, pineapple, plantain, plum, poblano, pomegranate, potato, pumpkin, radish, raspberry, red pepper, romaine, rosemary, rutabaga, sage, salad, scallion, serrano, shallot, slaw, snap pea, snow pea, spinach, sprout, squash, strawberry, sweet pepper, tarragon, tempeh, thyme, tofu, tomatillo, tomato, turnip, watercress, watermelon, yam, yellow pepper, yuca, zucchini",
  "meat-and-seafood":
    "bacon, beef, brisket, chicken, chorizo, clam, cod, crab, duck, fish, halibut, ham, hot dog, lamb, lobster, meat, meatball, mussel, pancetta, pepperoni, pork, prawn, prosciutto, salami, salmon, sausage, scallop, shrimp, sirloin, steak, tenderloin, tilapia, trout, turkey, veal, venison",
  "dairy-and-eggs":
    "brie, burrata, butter, buttermilk, cheddar, cheese, cotija, cream, creamer, creme fraiche, egg, feta, fontina, gouda, gruyere, half and half, hummus, kefir, margarine, mascarpone, milk, mozzarella, parmesan, parmigiano, pecorino, pepper jack, provolone, ricotta, tortellini, yogurt, yolk",
  bakery:
    "bagel, baguette, bread, brioche, bun, ciabatta, cornbread, croissant, dinner roll, english muffin, flatbread, focaccia, naan, pita, sourdough, tortilla, tostada",
  pantry:
    "almond butter, apple butter, barley, bread crumb, breadcrumb, bulgur, cashew, cashew butter, cereal, chia seed, chip, cooking spray, couscous, cracker, crouton, date, dried fruit, farro, fettuccine, flaxseed, ghee, gnocchi, goji berry, granola, hazelnut, hemp seed, jam, jelly, lasagna, lentil, linguine, macadamia, macaroni, noodle, nori, nut, nut butter, nutritional yeast, oat, oatmeal, oats, oil, orzo, panko, pasta, peanut, peanut butter, pecan, penne, pepita, pigeon pea, pine nut, pistachio, popcorn, preserves, pretzel, protein powder, prune, pumpkin seed, quinoa, raisin, ramen, rice, rice paper, rigatoni, rotini, seaweed, seed, soba, spaghetti, split pea, spray, sunflower seed, tortilla chip, udon, walnut, wheat berry, wonton, ziti",
  "canned-and-jarred":
    "adobo, alfredo sauce, anchovy, applesauce, artichoke heart, bamboo, bean, cannellini, bouillon, bouillon powder, broth, caper, chickpea, chipotle, chipotle chile, chipotle pepper, coconut cream, coconut milk, condensed milk, crushed tomato, diced tomato, enchilada sauce, evaporated milk, garbanzo, marinara, marinara sauce, olive, pasta sauce, pizza sauce, pumpkin puree, refried bean, ro tel, roasted red pepper, sardine, soup, spaghetti sauce, stock, sun dried tomato, tomato paste, tomato puree, tomato sauce, tuna, water chestnut",
  baking:
    "almond, arrowroot, baking powder, baking soda, cacao, cacao powder, candy, caramel, chocolate, chocolate chip, cocoa, cocoa butter, cocoa powder, coconut flake, cornmeal, cornstarch, corn syrup, cream of tartar, extract, flour, food coloring, frosting, gelatin, graham cracker, icing, marshmallow, masa, meringue, milk chocolate, molasses, rose water, shortening, shredded coconut, sprinkle, starch, sugar, tartar, toffee, vanilla, vanilla bean, xanthan gum, yeast",
  "spices-and-seasonings":
    "allspice, ancho, anise, arbol, asafoetida, bay leaf, black pepper, caraway seed, cardamom, cayenne, cayenne pepper, celery seed, chili flake, cinnamon, clove, coriander, coriander seed, crushed red pepper, cumin, cumin seed, curry, fennel seed, fenugreek, five spice, garam masala, guajillo, herbes de provence, lemon pepper, mace, marjoram, masala, msg, mustard powder, mustard seed, dry mustard, ground mustard, nutmeg, old bay, oregano, paprika, pasilla, pepper, pepper flake, peppercorn, poppy seed, powder, red pepper flake, saffron, salt, sazon, seasoning, sesame seed, spice, star anise, sumac, turmeric, white pepper, za atar",
  "condiments-and-sauces":
    "agave, amino, balsamic, bbq sauce, chutney, curry paste, dijon, dip, dressing, gochujang, harissa, hoisin, honey, hot sauce, ketchup, marmite, mayo, mayonnaise, mirin, miso, mustard, pesto, pickle, relish, salad dressing, salsa, sauce, sofrito, soy sauce, sriracha, syrup, tabasco, tahini, tamari, teriyaki, vinaigrette, vinegar, worcestershire",
  frozen: "ice, ice cream, pea, puff pastry, edamame, corn",
  drinks:
    "amaro, apple cider, apple juice, arrack, beer, bourbon, brandy, champagne, cider, club soda, coconut water, coffee, coffee bean, cola, cranberry juice, espresso, gin, ginger ale, kombucha, lemonade, liqueur, mezcal, orange juice, pineapple juice, port, prosecco, rum, sake, seltzer, sherry, soda, soda water, sparkling water, tea, tequila, tonic, tonic water, vermouth, vodka, whiskey, whisky, wine",
};

const ENTRIES = new Map(
  (Object.entries(WORDS) as [Aisle, string][]).flatMap(([aisle, entries]) =>
    entries
      .split(",")
      .map((entry) => [wordsOf(entry).join(" "), aisle] as const),
  ),
);
