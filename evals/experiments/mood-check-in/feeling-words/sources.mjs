// The published lists of feeling words the pool gathers (apps/mood-check-in/docs/feeling-words-plan.md,
// D3), and how each one is read from its copy in .cache/. README.md says where each copy comes from.
// Each reader takes the copy's text and returns the list's words as the list spells them.

/**
 * @typedef {{ id: string, name: string, cite: string, url: string, file: string }} Source
 * @type {Source[]}
 */
export const SOURCES = [
  {
    id: "nvc",
    name: "NVC feelings inventory",
    cite: "Center for Nonviolent Communication, Feelings Inventory (2005)",
    url: "https://www.cnvc.org/store/feelings-and-needs-inventory",
    file: "nvc/feelings-inventory.pdf",
  },
  {
    id: "feeling-wheel",
    name: "The Feeling Wheel",
    cite: "Willcox, G. (1982). The feeling wheel. Transactional Analysis Journal, 12(4), 274-276",
    url: "https://doi.org/10.1177/036215378201200411",
    file: "feeling-wheel/the-feeling-wheel.pdf",
  },
  {
    id: "shaver-parrott",
    name: "Shaver et al.'s emotion tree, as Parrott (2001) lists it",
    cite: "Shaver, P., Schwartz, J., Kirson, D., & O'Connor, C. (1987). Emotion knowledge. JPSP, 52(6), 1061-1086; Parrott, W. G. (2001). Emotions in Social Psychology",
    url: "https://doi.org/10.1037/0022-3514.52.6.1061",
    file: "parrott/emotion-classification.wikitext",
  },
  {
    id: "clore-ortony-foss",
    name: "The affective lexicon",
    cite: "Clore, G. L., Ortony, A., & Foss, M. A. (1987). The psychological foundations of the affective lexicon. JPSP, 53(4), 751-766",
    url: "https://doi.org/10.1037/0022-3514.53.4.751",
    file: "clore-ortony-foss/foundations.pdf",
  },
  {
    id: "cowen-keltner",
    name: "Categories of emotion",
    cite: "Cowen, A. S., & Keltner, D. (2017). Self-report captures 27 distinct categories of emotion bridged by continuous gradients. PNAS, 114(38), E7900-E7909",
    url: "https://doi.org/10.1073/pnas.1702247114",
    file: "cowen-keltner/PMC5617253.html",
  },
];

/** @param {string} text */
const lines = (text) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * The CNVC inventory: every word under both headings, the group names included (they're
 * feelings too: AFFECTIONATE, HOPEFUL). Words are lines of lower-case letters, or the capitals of
 * a group name; the title, the notes and the two headings are not.
 * @param {string} text
 */
export function readNvc(text) {
  const body = text.slice(
    text.indexOf("Feelings when your needs are satisfied"),
  );
  return lines(body)
    .map((line) => line.replace(/‐/g, "-"))
    .filter(
      (line) => /^[a-z][a-z -]*$/.test(line) || /^[A-Z][A-Z -]*$/.test(line),
    )
    .map((line) => line.toLowerCase());
}

// The copy's typos, against the wheel's own words
const WHEEL_TYPOS = {
  PEACERFUL: "PEACEFUL",
  SELFFISH: "SELFISH",
  SUCCESFUL: "SUCCESSFUL",
};

/**
 * The Feeling Wheel: the capitalized words after the figure's title, its six core feelings
 * and the 72 around them. The copy's text runs two of them together on one line.
 * @param {string} text
 */
export function readFeelingWheel(text) {
  const figure = text.slice(text.lastIndexOf("The Feeling Wheel"));
  return figure
    .split(/\s+/)
    .filter((token) => /^[A-Z]{3,}$/.test(token))
    .map((token) =>
      (
        WHEEL_TYPOS[/** @type {keyof typeof WHEEL_TYPOS} */ (token)] ?? token
      ).toLowerCase(),
    );
}

/**
 * Parrott's table of Shaver et al.'s tree, from the Wikipedia article's wikitext: every
 * emotion in its three columns, links and italics stripped. "Lust/Sexual desire" is two.
 * @param {string} wikitext
 */
export function readParrott(wikitext) {
  const start = wikitext.indexOf("=== Parrott's emotions by groups ===");
  const table = wikitext.slice(
    wikitext.indexOf("{|", start),
    wikitext.indexOf("|}", start),
  );
  const words = lines(table)
    .filter(
      (line) =>
        line.startsWith("|") &&
        !line.startsWith("|-") &&
        !line.startsWith("|}"),
    )
    .map((line) => line.replace(/^\|\s*(rowspan="\d+"\s*\|)?/, ""))
    .flatMap((cell) =>
      cell
        .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
        .replaceAll("''", "")
        .split(/\{\{·\}\}|\//),
    )
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(words)];
}

/**
 * Cowen and Keltner's 34 category names (their Table S1), from the PMC article's page. Their
 * study found 27 of them distinct; the rest are the categories people were offered.
 * @param {string} html
 */
export function readCowenKeltner(html) {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const start = text.indexOf("Category Refs.") + "Category Refs.".length;
  const table = text.slice(start, text.indexOf("Open in a new tab", start));
  const tokens = table
    .replace(/[\d,–-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  /** @type {string[]} */
  const names = [];
  for (const token of tokens) {
    if (/^[A-Z]/.test(token)) names.push(token.toLowerCase());
    else names[names.length - 1] += ` ${token}`;
  }
  return names;
}

// Where the publisher's text layer misreads a word in the appendices
const CLORE_MISREADINGS = {
  hurl: "hurt",
  ovejoyed: "overjoyed",
  "sick-at-heatt": "sick-at-heart",
  "pissed-oft": "pissed-off",
  "hate'": "hate",
  lingly: "tingly",
  "vigcn;": "vigor",
  vigcn: "vigor",
  uncaredfor: "uncared-for",
  // Appendix A's own spelling; Appendix B spells it right
  curiousity: "curiosity",
};

/** @param {string} word */
const cloreWord = (word) => {
  const lower = word.toLowerCase().replace(/\*$/, "");
  return (
    CLORE_MISREADINGS[/** @type {keyof typeof CLORE_MISREADINGS} */ (lower)] ??
    lower
  );
};

/**
 * Clore, Ortony and Foss's Appendix A: the 585 words their subjects rated, without the
 * asterisk that marks a noncausative verb. Some appear twice, as a word and as a verb.
 * @param {string} text
 */
export function readCloreWords(text) {
  const start = text.indexOf("Stimulus Words From the Affective Lexicon");
  const appendix = text.slice(
    start,
    text.indexOf("Note. The 21 items marked", start),
  );
  return lines(appendix)
    .filter((line) => /^[a-z][a-z' *;-]*( \([a-z ]+\))?$/i.test(line))
    .filter(
      (line) => !/^(Appendix A|AFFECTIVE LEXICON|Stimulus Words)/.test(line),
    )
    .map(cloreWord);
}

const CLORE_CLASSES = [
  "Affective Conditions",
  "Cognitive Conditions",
  "Physical and Bodily States",
  "External Conditions",
];

/**
 * Clore, Ortony and Foss's Appendix B: for each of the 564 words, the class the authors gave
 * it before the study ("rational") and the class its ratings fell nearest ("empirical").
 * A word broken across lines is joined with its hyphen only when Appendix A spells it so.
 * @param {string} text
 * @returns {Map<string, { rational: string, empirical: string }>}
 */
export function readCloreClasses(text) {
  const known = new Set(readCloreWords(text));
  const appendix = text.slice(
    text.indexOf("Appendix B", text.indexOf("Note. The 21 items marked")),
  );
  /** @type {Map<string, { rational: string, empirical: string }>} */
  const classes = new Map();
  let rational = "";
  let paragraph = "";
  const flush = () => {
    const found =
      /empirically classified as (.+?) \(\.\d+, \.\d+\)\. (.+)\.$/.exec(
        paragraph,
      );
    if (found) {
      const empirical =
        CLORE_CLASSES.find((name) => found[1].startsWith(name.split(" ")[0])) ??
        found[1];
      for (const raw of found[2].split(/[,;]\s*(?:and\s+)?|\s+and\s+/)) {
        const word = cloreWord(raw.trim());
        if (word) classes.set(word, { rational, empirical });
      }
    }
    paragraph = "";
  };
  for (const line of lines(appendix)) {
    if (
      /^(=== page|\d+ G\. CLORE|AFFECTIVE LEXICON \d+|Received|Revision|Accepted)/.test(
        line,
      )
    )
      continue;
    const heading = CLORE_CLASSES.find((name) => line === name);
    if (heading) {
      flush();
      rational = heading;
    } else if (/^(The \d+ words|No words|The following)/.test(line)) {
      flush();
      paragraph = line;
    } else if (paragraph.endsWith("-")) {
      const head = /([a-z]+)-$/i.exec(paragraph)?.[1] ?? "";
      const tail = /^([a-z]+)/i.exec(line)?.[1] ?? "";
      const hyphenated = `${head}-${tail}`.toLowerCase();
      paragraph = known.has(hyphenated)
        ? paragraph + line
        : paragraph.slice(0, -1) + line;
    } else {
      paragraph += ` ${line}`;
    }
  }
  flush();
  return classes;
}
