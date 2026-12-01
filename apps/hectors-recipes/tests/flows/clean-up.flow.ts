import { expect, type Page, test } from "@playwright/test";
import { signUp } from "@/tests/flows/sign-up";

// P33.7 with the real AI, a few cents a run: `FLOWS_AI=1 bun run test:flows`. Two recipes write
// onions two ways, and one uses sea salt where the other uses salt. One has "salt & pepper" with
// no amount. Clean up puts the onions together as one row, keeps the two salts apart (D109), and
// splits "salt & pepper" into the salt and pepper rows with an estimate added (D111); Undo puts
// the list back.
test.use({ viewport: { width: 375, height: 812 } });

async function addRecipe(
  page: Page,
  title: string,
  lines: [amount: string, unit: string | null, name: string][],
) {
  await page.goto("/recipes/new/manual");
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  for (const [index, [amount, unit, name]] of lines.entries()) {
    const n = index + 1;
    if (n > 1)
      await page.getByRole("button", { name: "Add ingredient" }).click();
    await page
      .getByRole("textbox", { name: `Amount, ingredient ${n}` })
      .fill(amount);
    if (unit) {
      await page
        .getByRole("combobox", { name: `Unit, ingredient ${n}` })
        .selectOption(unit);
    }
    await page
      .getByRole("textbox", { name: `Ingredient ${n}`, exact: true })
      .fill(name);
  }
  await page.getByRole("textbox", { name: "Step 1" }).fill("Cook it.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.getByRole("button", { name: "Add to groceries" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    sheet.getByRole("button", { name: "Open groceries" }),
  ).toBeVisible();
}

const row = (page: Page, text: string | RegExp) =>
  page.getByText(text, { exact: true }).filter({ visible: true });

test("@ai cleans up like items into one row each, and undoes", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await signUp(page);
  await addRecipe(page, "Chili", [
    ["1", null, "yellow onion"],
    ["1", "tsp", "sea salt"],
    ["", null, "salt & pepper"],
  ]);
  await addRecipe(page, "Soup", [
    ["1", null, "onion"],
    ["0.5", "tsp", "salt"],
    ["0.25", "tsp", "black pepper"],
  ]);

  await page.goto("/groceries");
  await expect(row(page, "1 yellow onion")).toBeVisible();
  await expect(row(page, "1 tsp sea salt")).toBeVisible();
  await expect(row(page, "salt & pepper")).toBeVisible();

  await page.getByRole("button", { name: "Clean up" }).click();
  await expect(
    page.getByText(/^(Combined|Sorted) .* items?/).filter({ visible: true }),
  ).toBeVisible({ timeout: 150_000 });
  await expect(row(page, "2 onions")).toBeVisible();
  await expect(row(page, "1 yellow onion")).toHaveCount(0);
  // Two kinds of salt are two products.
  await expect(row(page, "1 tsp sea salt")).toBeVisible();
  // "salt & pepper" went into the salt and pepper rows, each with more than its recipe said.
  await expect(row(page, "salt & pepper")).toHaveCount(0);
  await expect(row(page, /^\S+ tsp salt$/)).toBeVisible();
  await expect(row(page, "½ tsp salt")).toHaveCount(0);
  await expect(row(page, /^\S+ tsp black pepper$/)).toBeVisible();
  await expect(row(page, "¼ tsp black pepper")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo clean-up" }).click();
  await expect(row(page, "1 yellow onion")).toBeVisible();
  await expect(row(page, "1 onion")).toBeVisible();
  await expect(row(page, "salt & pepper")).toBeVisible();
  await expect(row(page, "2 onions")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Clean up" })).toBeVisible();
});
