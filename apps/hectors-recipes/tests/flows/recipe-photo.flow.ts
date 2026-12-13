import { expect, type Locator, type Page, test } from "@playwright/test";
import { signUp } from "@/tests/flows/sign-up";

// D118: a recipe's photo shows on its card and its page; only a recipe with no photo, or whose
// photo no longer loads, shows its produce tile. Engines differ in how they load a photo below
// the fold (lazily, as it scrolls near), so this flow also runs in Firefox (playwright.config.ts):
// a check that asked each photo to decode before it loaded turned every photo past the first
// dozen into its tile in Firefox and Safari, while Chrome waited (2026-12-13). WebKit can't sign
// in here: it keeps the `__Secure-` session cookie only over HTTPS, and the dev server is plain
// http://localhost. The photo is one the dev server itself serves (the app icon as a PNG), so
// the run needs no other site.
async function addRecipe(page: Page, title: string, photo: string) {
  await page.goto("/recipes/new/manual");
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page
    .getByRole("textbox", { name: "Ingredient 1", exact: true })
    .fill("onion");
  await page.getByRole("textbox", { name: "Step 1" }).fill("Cook it.");
  await page.locator("#imageUrl").fill(photo);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

const card = (page: Page, title: string) =>
  page.getByRole("link", { name: title, exact: true });

const loaded = (image: Locator) =>
  expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth), {
      timeout: 15_000,
    })
    .toBeGreaterThan(0);

test("recipe photos show on their cards and pages, below the fold too, and a broken one shows its tile", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300_000);
  await signUp(page);
  const photo = `${baseURL}/pwa-icon/512`;
  // The broken one first and the photos after, so the library (most recently viewed first) has
  // it at the bottom, with thirty photos above it: on a phone, far more than the dozen in and near
  // the first screen that an engine loads straight away.
  await addRecipe(
    page,
    "Broken Stew",
    `${baseURL}/no-such-photo-${crypto.randomUUID()}.jpg`,
  );
  const titles = Array.from({ length: 30 }, (_, n) => `Photo Soup ${n + 1}`);
  // Each its own address: one the browser has already loaded shows at once, lazy or not.
  const photoOf = (title: string) =>
    `${photo}?for=${encodeURIComponent(title)}`;
  for (const title of titles) await addRecipe(page, title, photoOf(title));

  // The recipe page's cover is the photo, loaded.
  const cover = page.locator(`main img[src="${photoOf(titles.at(-1) ?? "")}"]`);
  await expect(cover).toBeVisible();
  await loaded(cover);

  // Every card with a photo keeps it, including the ones far below the fold, which load only
  // as they scroll near: reached by the tab bar (drawn in the browser) and by a full load
  // (drawn on the server, then taken over).
  const checkLibrary = async () => {
    await expect(card(page, "Photo Soup 30")).toBeVisible();
    for (const title of [...titles].reverse()) {
      const image = card(page, title).locator(`img[src="${photoOf(title)}"]`);
      await image.scrollIntoViewIfNeeded();
      await loaded(image);
    }
    // The broken one, at the bottom, falls back to its tile: its initial, and no image.
    const broken = card(page, "Broken Stew");
    await broken.scrollIntoViewIfNeeded();
    await expect(broken.locator("img")).toHaveCount(0);
    await expect(broken.getByText("B", { exact: true })).toBeVisible();
  };
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Recipes" })
    .click();
  await page.waitForURL((url) => url.pathname === "/");
  await checkLibrary();
  await page.goto("/");
  await checkLibrary();
});
