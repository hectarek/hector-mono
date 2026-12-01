import { beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GroceriesPage from "@/app/(main)/groceries/page";
import { getInjection } from "@/di/container";
import { MockGroceryCleanerService } from "@/src/infrastructure/services/mock-grocery-cleaner.service";
import { signInAsNewUser } from "@/tests/_support/next";

// D107: Clean up over the list for editors, then Undo, on the page as the server renders it.
describe("Groceries' Clean up", () => {
  let userId: string;
  let plan: string;
  // The catalog is shared and outlives a test, so each test's ingredients are its own.
  let onion: string;

  beforeAll(() => {
    // Hidden, so the live updates don't try to connect.
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    // Reduced motion, so the produce row doesn't animate (happy-dom).
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: query.includes("reduce"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    });
  });

  beforeEach(async () => {
    userId = signInAsNewUser();
    const tag = `t${crypto.randomUUID().slice(0, 8)}`;
    onion = `1 ${tag} onion`;
    plan = (
      await getInjection("IEnsurePersonalSpaceController")("meal-plan", userId)
    ).id;
    const book = (
      await getInjection("IEnsurePersonalSpaceController")(
        "recipe-book",
        userId,
      )
    ).id;
    const recipe = await getInjection("ICreateRecipeController")(
      {
        spaceId: book,
        data: {
          title: "Stir-fry",
          ingredients: [
            { raw: `2 cloves ${tag} garlic` },
            { raw: `1 ${tag} onion` },
          ],
        },
      },
      userId,
    );
    await getInjection("IAddRecipesToListController")(
      { planId: plan, recipes: [{ recipeId: recipe.id }] },
      userId,
    );
  });

  const page = async (id = plan) =>
    GroceriesPage({ searchParams: Promise.resolve({ plan: id }) });

  it("cleans up once, says what changed, and undoes", async () => {
    const user = userEvent.setup();
    const view = render(await page());

    await user.click(view.getByRole("button", { name: "Clean up" }));
    // The mock AI puts each ingredient in the pantry: both items leave Other.
    await view.findByText("Sorted 2 items into aisles.");

    // The refresh after the action: Clean up has run, and Undo is offered.
    view.rerender(await page());
    expect(view.queryByRole("button", { name: "Clean up" })).toBeNull();
    await user.click(view.getByRole("button", { name: "Undo clean-up" }));
    view.rerender(await page());
    expect(view.getByRole("button", { name: "Clean up" })).toBeTruthy();
    expect(view.queryByRole("button", { name: "Undo clean-up" })).toBeNull();
  });

  it("locks and fades the list while the AI answers", async () => {
    const cleaner = getInjection("IGroceryCleanerService");
    if (!(cleaner instanceof MockGroceryCleanerService)) throw new Error();
    let answer = () => {};
    cleaner.answerAfter = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const user = userEvent.setup();
    const view = render(await page());
    const list = view.getByText(onion).closest("[aria-busy]");
    const addBox = view
      .getByRole("textbox")
      .closest("div[inert], form")?.parentElement;

    await user.click(view.getByRole("button", { name: "Clean up" }));
    await view.findByText("Cleaning up your list. This can take a minute.");
    expect(list?.hasAttribute("inert")).toBe(true);
    expect(list?.getAttribute("aria-busy")).toBe("true");
    expect(list?.className).toContain("opacity-50");
    expect(addBox?.hasAttribute("inert")).toBe(true);

    answer();
    await view.findByText("Sorted 2 items into aisles.");
    expect(list?.hasAttribute("inert")).toBe(false);
    cleaner.answerAfter = null;
  });

  it("isn't offered to someone who can only view the plan", async () => {
    const partner = crypto.randomUUID();
    const theirs = (
      await getInjection("IEnsurePersonalSpaceController")("meal-plan", partner)
    ).id;
    await getInjection("IAddGroceryItemController")(
      { spaceId: theirs, text: "2 onions" },
      partner,
    );
    const links = await getInjection("IEnsureInviteLinksController")(
      { spaceId: theirs },
      partner,
    );
    await getInjection("IAcceptInviteController")(
      { token: links.viewer.token },
      userId,
    );
    const view = render(await page(theirs));
    expect(view.queryByRole("button", { name: "Clean up" })).toBeNull();
  });
});
