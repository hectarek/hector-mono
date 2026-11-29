import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { WordList } from "@/app/words/word-list";
import { WORDS, wordsInOrder } from "@/src/content/words";

function listedWords(): string[] {
  return [...document.querySelectorAll("dt")].map(
    (term) => term.textContent ?? "",
  );
}

afterEach(() => {
  window.history.replaceState(null, "", "/words");
});

describe("the money words page", () => {
  it("opens on every word, A to Z", () => {
    render(<WordList />);
    expect(listedWords()).toEqual(
      wordsInOrder().map(({ entry }) => entry.word),
    );
    expect(
      screen
        .getByRole("button", { name: "All words" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("shows only a topic's words when its button is picked, and every word again with All", () => {
    render(<WordList />);
    fireEvent.click(screen.getByRole("button", { name: "Housing" }));
    const housing = wordsInOrder()
      .filter(({ entry }) => entry.topics.includes("housing"))
      .map(({ entry }) => entry.word);
    expect(listedWords()).toEqual(housing);
    expect(
      screen.getByText(`${housing.length} words about housing.`),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "All words" }));
    expect(listedWords().length).toBe(Object.keys(WORDS).length);
  });

  it("counts one word as one word", () => {
    render(<WordList />);
    fireEvent.click(screen.getByRole("button", { name: "Taxes" }));
    const taxes = wordsInOrder().filter(({ entry }) =>
      entry.topics.includes("taxes"),
    ).length;
    expect(
      screen.getByText(
        `${taxes} ${taxes === 1 ? "word" : "words"} about taxes.`,
      ),
    ).toBeTruthy();
  });

  it("goes back to every word when a link lands on one the picked topic hides", async () => {
    render(<WordList />);
    fireEvent.click(screen.getByRole("button", { name: "Investing" }));
    expect(document.getElementById("budget")).toBeNull();

    window.history.pushState(null, "", "/words#budget");
    act(() => {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await waitFor(() =>
      expect(document.getElementById("budget")).not.toBeNull(),
    );
    expect(listedWords().length).toBe(Object.keys(WORDS).length);
  });
});
