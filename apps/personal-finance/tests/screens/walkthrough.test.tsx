import { describe, expect, it } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { GrowthExample } from "@/app/_components/walkthrough/growth-example";

// The talk's "starting at 35" example: $1,000 a year from 35 to 65, at 8%.
const STARTING_AT_35 = {
  id: "starting-at-35",
  deposit: 1000,
  frequency: "yearly",
  depositYears: 30,
  years: 30,
  yearlyReturn: 0.08,
  startAge: 35,
} as const;

// While the deposit works, the jars' labels show the amounts and the sentence is only
// announced. When it doesn't, the sentence shows the fix and the labels hide their numbers.
function visibleSentence(): string {
  return document.querySelector('p[aria-hidden="true"]')?.textContent ?? "";
}

function amounts(): { text: string; hidden: boolean }[] {
  return [...document.querySelectorAll('[data-type^="amount"]')].map((el) => ({
    text: el.textContent ?? "",
    hidden: el.classList.contains("invisible"),
  }));
}

describe("a walkthrough step's growth example", () => {
  it("opens on the talk's numbers", () => {
    render(<GrowthExample {...STARTING_AT_35} />);
    expect(amounts()).toEqual([
      { text: "$30,000", hidden: false },
      { text: "$122,346", hidden: false },
    ]);
    expect(visibleSentence()).toBe("");
  });

  it("follows a changed deposit through the same math as the growth calculator", () => {
    render(<GrowthExample {...STARTING_AT_35} />);
    fireEvent.change(screen.getByLabelText("Each year you put in"), {
      target: { value: "2,000" },
    });
    expect(amounts().map((a) => a.text)).toEqual(["$60,000", "$244,692"]);
  });

  it("names the fix when the deposit is cleared, with no stale figure", () => {
    render(<GrowthExample {...STARTING_AT_35} />);
    fireEvent.change(screen.getByLabelText("Each year you put in"), {
      target: { value: "" },
    });
    expect(visibleSentence()).toBe("Enter a deposit to see what it grows to");
    expect(amounts().every((a) => a.hidden)).toBe(true);
  });
});
