import { describe, expect, it } from "bun:test";
import {
  checkInText,
  formatTime,
  imageFileName,
} from "../../src/model/check-in";
import { printedMeter } from "../../src/model/feelings";

const feelings = printedMeter.flatMap((quadrant) => quadrant.rows.flat());
const pick = (...words: string[]) =>
  words.map((word) => {
    const feeling = feelings.find((f) => f.word === word);
    if (!feeling) throw new Error(`No ${word} on the meter`);
    return feeling;
  });

// Built from local parts, so the expected text holds in any time zone.
const at = new Date(2026, 11, 6, 14, 41);

describe("formatTime", () => {
  it("gives the full date and the time", () => {
    expect(formatTime(at, "en-US")).toBe("Sunday, December 6, 2026 at 2:41 PM");
  });
});

describe("checkInText", () => {
  it("lists one feeling", () => {
    expect(checkInText({ feelings: pick("Calm"), at }, "en-US")).toBe(
      "I'm feeling calm.\nSunday, December 6, 2026 at 2:41 PM",
    );
  });

  it("lists three in the order picked, lower-cased", () => {
    expect(
      checkInText({ feelings: pick("Calm", "At ease", "Tired"), at }, "en-US"),
    ).toBe(
      "I'm feeling calm, at ease, and tired.\nSunday, December 6, 2026 at 2:41 PM",
    );
  });

  it("ends with the site's address when given one", () => {
    expect(
      checkInText(
        { feelings: pick("Calm"), at },
        "en-US",
        "https://example.com",
      ),
    ).toBe(
      "I'm feeling calm.\nSunday, December 6, 2026 at 2:41 PM\nhttps://example.com",
    );
  });
});

describe("imageFileName", () => {
  it("names the picture by its local date and time", () => {
    expect(imageFileName(at)).toBe("check-in-2026-12-06-1441.png");
  });

  it("pads single digits", () => {
    expect(imageFileName(new Date(2027, 0, 2, 3, 4))).toBe(
      "check-in-2027-01-02-0304.png",
    );
  });
});
