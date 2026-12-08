import { expect, test } from "@playwright/test";
import { signUp } from "@/tests/flows/sign-up";
import { swipe } from "@/tests/flows/touch";

// P15.7: the week's loop as a person does it, in a real browser, against the test project
// (playwright.config.ts). Each run signs up a new account, so runs never share data.
test("sign up, add a recipe, plan it, shop for it, start the list over", async ({
  page,
}) => {
  await signUp(page);

  await page.getByRole("button", { name: "Add recipe" }).click();
  await page.getByRole("link", { name: /Add manually/ }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("Chili");
  await page.getByRole("textbox", { name: "Amount, ingredient 1" }).fill("1");
  await page
    .getByRole("combobox", { name: "Unit, ingredient 1" })
    .selectOption("lb");
  await page
    .getByRole("textbox", { name: "Ingredient 1", exact: true })
    .fill("ground turkey");
  await page.getByRole("button", { name: "Add ingredient" }).click();
  await page.getByRole("textbox", { name: "Amount, ingredient 2" }).fill("1");
  await page
    .getByRole("textbox", { name: "Ingredient 2", exact: true })
    .fill("onion");
  await page
    .getByRole("textbox", { name: "Step 1" })
    .fill("Brown the turkey, then simmer.");
  // D55: a new tag made with its group. New to the shared catalog each run, as the account is.
  const cuisine = `texmex ${crypto.randomUUID().slice(0, 6)}`;
  await page.getByRole("button", { name: "New tag" }).click();
  await page.getByRole("textbox", { name: "New tag" }).fill(cuisine);
  await page
    .getByRole("combobox", { name: "New tag's group" })
    .selectOption("Cuisine");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { name: "Chili" })).toBeVisible();
  await page.getByRole("button", { name: "Add to meal plan" }).click();
  const dialog = page.getByRole("dialog", { name: "Add to meal plan" });
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog.getByText(/^Planned: /)).toBeVisible();
  await dialog.getByRole("button", { name: "Open meal plan" }).click();
  await page.waitForURL(/\/plan/);

  // D51: a swipe across the week, with real touches, goes to the next week and back.
  const week = page.getByRole("navigation", { name: "Week" });
  await expect(week).toContainText("This week");
  const firstDay = page.getByRole("heading", { level: 2 }).first();
  await swipe(page, firstDay, "left");
  await expect(week).not.toContainText("This week");
  await swipe(page, firstDay, "right");
  await expect(week).toContainText("This week");

  await page.getByRole("button", { name: "Add 1 meal to groceries" }).click();
  // Items, not meals: the turkey and the onion.
  await expect(page.getByRole("status")).toHaveText("2 added.");
  await page.getByRole("button", { name: "Open groceries" }).click();
  await page.waitForURL(/\/groceries/);

  // A row is a label around a hidden checkbox (the design system's pattern): tap its words.
  // The recipe page, kept hidden by Next.js (D88), lists the same words, so only what shows.
  const row = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true });
  // D112: an item typed in has no catalog ingredient, so its aisle is the one its words say.
  await page.getByRole("textbox", { name: "Add an item" }).fill("cream cheese");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Dairy & eggs" })
      .getByText("cream cheese"),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Produce" }).getByText("1 onion"),
  ).toBeVisible();
  await row("1 lb ground turkey").click();
  await row("1 onion").click();
  await row("cream cheese").click();
  const gotIt = page.getByRole("group").getByText("Got it", { exact: true });
  await expect(page.getByText("Everything's in the cart.")).toBeVisible();
  await expect(gotIt).toBeVisible();

  // Saved, not only shown: the same after a reload, in Got it (closed until tapped). It's found
  // within its section because for a moment during a reload the page has its text twice.
  await page.reload();
  await gotIt.click();
  await expect(
    page.getByRole("checkbox", { name: "1 lb ground turkey for Chili" }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "1 onion for Chili" }),
  ).toBeChecked();

  // D52: start the list over from the ⋯ sheet, after it asks, and Plan can add the meal again.
  await page.getByRole("button", { name: /^More for / }).click();
  await page.getByRole("button", { name: "Clear groceries" }).click();
  const question = page.getByRole("group", { name: "Clear all groceries?" });
  await expect(question).toContainText("all 3 items");
  await question.getByRole("button", { name: "Clear groceries" }).click();
  await expect(page.getByText("List cleared.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/^Nothing in groceries yet/)).toBeVisible();
  await page.getByRole("link", { name: "Meal plan" }).click();
  await expect(
    page.getByRole("button", { name: "Add 1 meal to groceries" }),
  ).toBeVisible();

  // D56, on Neon: Recipes finds the recipe by an ingredient, and every word typed counts.
  await page.getByRole("link", { name: "Recipes", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search recipes" });
  await search.fill("turkey");
  await expect(page.getByRole("link", { name: /Chili/ })).toBeVisible();
  await search.fill("turkey beef");
  await expect(page.getByText("No recipes match")).toBeVisible();

  // D57: grouped by cuisine, it's under the tag made for it.
  await search.fill("");
  await page
    .getByRole("combobox", { name: "Sort and group" })
    .selectOption("By cuisine");
  await expect(
    page
      .getByRole("region", { name: cuisine })
      .getByRole("link", { name: /Chili/ }),
  ).toBeVisible();

  // D88: Next.js keeps the pages you leave. Coming back finds Recipes as it was left, grouped
  // by cuisine, with the ⋯ sheet left open already gone: counted once, not waited for, since
  // a sheet that only closes after you're back is the bug.
  const grouped = page
    .getByRole("region", { name: cuisine })
    .getByRole("link", { name: /Chili/ });
  await page.getByRole("button", { name: /^More for / }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "All books" })
    .click();
  await page.waitForURL(/\/books$/);
  await page.goBack();
  await expect(grouped).toBeVisible();
  expect(await page.getByRole("dialog").count()).toBe(0);

  await page.getByRole("button", { name: /^More for / }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await page.waitForURL(/\/plan/);
  await page.goForward();
  await expect(grouped).toBeVisible();
  expect(await page.getByRole("dialog").count()).toBe(0);
});
