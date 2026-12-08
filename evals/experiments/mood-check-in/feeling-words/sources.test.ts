import { describe, expect, it } from "bun:test";
import {
  readCloreClasses,
  readCloreWords,
  readCowenKeltner,
  readFeelingWheel,
  readNvc,
  readParrott,
} from "./sources.mjs";

// Short excerpts in each copy's own layout, as the readers get them from .cache/.

describe("readNvc", () => {
  it("reads both halves' words and group names, not the notes", () => {
    const text = [
      "Feelings Inventory",
      "There are two parts to this list: feelings we may have when our needs are being met.",
      "Feelings when your needs are satisfied",
      "AFFECTIONATE",
      "compassionate",
      "open hearted",
      "Feelings when your needs are not satisfied",
      "TENSE",
      "stressed out",
      "self‐conscious",
    ].join("\n");
    expect(readNvc(text)).toEqual([
      "affectionate",
      "compassionate",
      "open hearted",
      "tense",
      "stressed out",
      "self-conscious",
    ]);
  });
});

describe("readFeelingWheel", () => {
  it("reads the figure's words, two on a line included, and fixes the copy's typos", () => {
    const text =
      "The Feeling Wheel\nInstructions\nThe Feeling Wheel\nSAD\nPEACERFUL\nASHAMED DEPRESSED\nSUCCESFUL";
    expect(readFeelingWheel(text)).toEqual([
      "sad",
      "peaceful",
      "ashamed",
      "depressed",
      "successful",
    ]);
  });
});

describe("readParrott", () => {
  it("reads every column of the table, without links, italics or repeats", () => {
    const wikitext = [
      "=== Parrott's emotions by groups ===",
      '{| class="wikitable"',
      "!Primary emotion",
      "|-",
      '| rowspan="3" |Love',
      "|''Affection''",
      "|''Adoration{{·}}[[Fondness]]{{·}}[[Reciprocal liking|Liking]]''",
      "|-",
      "|''[[Lust]]/[[Sexual desire]]''",
      "|''Longing{{·}}Longing''",
      "|}",
    ].join("\n");
    expect(readParrott(wikitext)).toEqual([
      "love",
      "affection",
      "adoration",
      "fondness",
      "liking",
      "lust",
      "sexual desire",
      "longing",
    ]);
  });
});

describe("readCowenKeltner", () => {
  it("reads Table S1's names, two-word names included, without their references", () => {
    const html =
      "<p>Table S1. Category information</p><table><tr><td>Category</td><td>Refs.</td></tr>" +
      "<tr><td>Admiration</td><td>81</td></tr><tr><td>Aesthetic appreciation</td><td>81, 102</td></tr>" +
      "<tr><td>Excitement</td><td>68–70</td></tr></table><a>Open in a new tab</a>";
    expect(readCowenKeltner(html)).toEqual([
      "admiration",
      "aesthetic appreciation",
      "excitement",
    ]);
  });
});

const clore = [
  "Appendix A",
  "Stimulus Words From the Affective Lexicon",
  "763",
  "abandoned",
  "admire*",
  "heartbroken",
  "hurl",
  "relaxed (physically)",
  "self-conscious",
  "Note. The 21 items marked with an asterisk are the noncausative verbs.",
  "Appendix B",
  "Affective Conditions",
  "The following 3 words were classified preexperimentally as Affective Conditions.",
  "The 2 words (66.7%) empirically classified as Affective Conditions",
  "(.809, .648). Heartbro-",
  "ken, and self-",
  "conscious.",
  "The 1 words (33.3%) empirically classified as External Conditions",
  "(.737, .402). Hurl.",
  "External Conditions",
  "The 1 words (100%) empirically classified as External Conditions",
  "(.684, .276). Abandoned.",
].join("\n");

describe("readCloreWords", () => {
  it("reads Appendix A without verb marks, fixing the text layer's misreadings", () => {
    expect(readCloreWords(clore)).toEqual([
      "abandoned",
      "admire",
      "heartbroken",
      "hurt",
      "relaxed (physically)",
      "self-conscious",
    ]);
  });
});

describe("readCloreClasses", () => {
  it("reads each word's class before the study and from its ratings, joining words broken across lines", () => {
    expect(Object.fromEntries(readCloreClasses(clore))).toEqual({
      heartbroken: {
        rational: "Affective Conditions",
        empirical: "Affective Conditions",
      },
      "self-conscious": {
        rational: "Affective Conditions",
        empirical: "Affective Conditions",
      },
      hurt: {
        rational: "Affective Conditions",
        empirical: "External Conditions",
      },
      abandoned: {
        rational: "External Conditions",
        empirical: "External Conditions",
      },
    });
  });
});
