import { describe, expect, it } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { GrowthSlide } from "@/app/_components/walkthrough/growth-slide";

// The talk's "starting at 35" slide: $1,000 a year from 35 to 65, at 8%.
const STARTING_AT_35 = {
  id: "starting-at-35",
  deposit: 1000,
  frequency: "yearly",
  depositYears: 30,
  years: 30,
  yearlyReturn: 0.08,
  startAge: 35,
  reaction: "Not bad",
  footnote: "A footnote.",
} as const;

// While the deposit works, the totals beside the chart show and the sentence is only announced.
// When it doesn't, the sentence shows the fix and the totals hide.
function visibleSentence(): string {
  return document.querySelector('p[aria-hidden="true"]')?.textContent ?? "";
}

function totals(): { text: string; hidden: boolean }[] {
  return [...document.querySelectorAll('[data-type="amount-md"]')].map(
    (el) => ({
      text: el.textContent ?? "",
      hidden: el.closest(".invisible") !== null,
    }),
  );
}

describe("a walkthrough growth slide", () => {
  it("opens on the talk's numbers, with its reaction", () => {
    render(<GrowthSlide {...STARTING_AT_35} />);
    expect(totals()).toEqual([
      { text: "$122,346", hidden: false },
      { text: "$30,000", hidden: false },
    ]);
    expect(screen.getByText("Not bad")).toBeDefined();
    expect(visibleSentence()).toBe("");
  });

  it("follows a changed deposit through the same math as the growth calculator", () => {
    render(<GrowthSlide {...STARTING_AT_35} />);
    fireEvent.change(screen.getByLabelText("Each year you put in"), {
      target: { value: "2,000" },
    });
    expect(totals().map((t) => t.text)).toEqual(["$244,692", "$60,000"]);
  });

  it("names the fix when the deposit is cleared, with no stale figure", () => {
    render(<GrowthSlide {...STARTING_AT_35} />);
    fireEvent.change(screen.getByLabelText("Each year you put in"), {
      target: { value: "" },
    });
    expect(visibleSentence()).toBe("Enter a deposit to see what it grows to");
    expect(totals().every((t) => t.hidden)).toBe(true);
  });

  it("reads any age's numbers by keyboard, from 25, before the money starts going in", () => {
    render(<GrowthSlide {...STARTING_AT_35} />);
    const ages = screen.getByLabelText("Read an age's numbers");
    fireEvent.focus(ages);
    expect(ages.getAttribute("aria-valuetext")).toBe(
      "At 25: Total invested $0, What it earned $0, Total worth $0.",
    );
    fireEvent.change(ages, { target: { value: "40" } });
    expect(ages.getAttribute("aria-valuetext")).toBe(
      "At 65: Total invested $30,000, What it earned $92,346, Total worth $122,346.",
    );
  });
});
