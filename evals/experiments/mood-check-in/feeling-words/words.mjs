// How words from different lists are compared: a normal form for "the same word" and a stem for
// "a form of the same word" (amused and amusement). Plain functions, tested in words.test.ts.

// Spellings that differ between lists for the same word
const SPELLINGS = { burnt: "burned" };

/**
 * The same word, whatever its list's spelling: lower case, no syllable marks ("·"), no
 * qualifier in brackets ("relaxed (physically)"), hyphens as spaces ("fed-up" is "fed up"), and
 * one spelling where lists differ ("burnt out" is "burned out").
 * @param {string} word
 */
export function normalize(word) {
  return word
    .toLowerCase()
    .replaceAll("·", "")
    .replace(/\(.*?\)/g, " ")
    .replace(/[-‐‑]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map(
      (part) => SPELLINGS[/** @type {keyof typeof SPELLINGS} */ (part)] ?? part,
    )
    .join(" ");
}

// Porter's stemmer (Porter, 1980, "An algorithm for suffix stripping"), after his own JavaScript
// version: it strips suffixes so that a word's forms share a stem (amused, amusement: "amus").
const consonant = "[^aeiou]";
const vowel = "[aeiouy]";
const consonants = `${consonant}[^aeiouy]*`;
const vowels = `${vowel}[aeiou]*`;
const measureAbove0 = new RegExp(`^(${consonants})?${vowels}${consonants}`);
const measureIs1 = new RegExp(
  `^(${consonants})?${vowels}${consonants}(${vowels})?$`,
);
const measureAbove1 = new RegExp(
  `^(${consonants})?${vowels}${consonants}${vowels}${consonants}`,
);
const hasVowel = new RegExp(`^(${consonants})?${vowel}`);
const endsCvc = new RegExp(`^${consonants}${vowel}[^aeiouwxy]$`);

/** @type {Record<string, string>} */
const step2 = {
  ational: "ate",
  tional: "tion",
  enci: "ence",
  anci: "ance",
  izer: "ize",
  bli: "ble",
  alli: "al",
  entli: "ent",
  eli: "e",
  ousli: "ous",
  ization: "ize",
  ation: "ate",
  ator: "ate",
  alism: "al",
  iveness: "ive",
  fulness: "ful",
  ousness: "ous",
  aliti: "al",
  iviti: "ive",
  biliti: "ble",
  logi: "log",
};
/** @type {Record<string, string>} */
const step3 = {
  icate: "ic",
  ative: "",
  alize: "al",
  iciti: "ic",
  ical: "ic",
  ful: "",
  ness: "",
};

/** @param {string} w */
function step1(w) {
  const plural = /^(.+?)(ss|i)es$/.exec(w) ?? /^(.+?)([^s])s$/.exec(w);
  let out = plural ? plural[1] + plural[2] : w;
  const eed = /^(.+?)eed$/.exec(out);
  const edOrIng = /^(.+?)(ed|ing)$/.exec(out);
  if (eed) {
    if (measureAbove0.test(eed[1])) out = out.slice(0, -1);
  } else if (edOrIng && hasVowel.test(edOrIng[1])) {
    out = edOrIng[1];
    if (/(at|bl|iz)$/.test(out)) out += "e";
    else if (/([^aeiouylsz])\1$/.test(out)) out = out.slice(0, -1);
    else if (endsCvc.test(out)) out += "e";
  }
  const y = /^(.+?)y$/.exec(out);
  return y && hasVowel.test(y[1]) ? `${y[1]}i` : out;
}

/** @param {string} w */
function steps2And3(w) {
  const two =
    /^(.+?)(ational|tional|enci|anci|izer|bli|alli|entli|eli|ousli|ization|ation|ator|alism|iveness|fulness|ousness|aliti|iviti|biliti|logi)$/.exec(
      w,
    );
  const out = two && measureAbove0.test(two[1]) ? two[1] + step2[two[2]] : w;
  const three = /^(.+?)(icate|ative|alize|iciti|ical|ful|ness)$/.exec(out);
  return three && measureAbove0.test(three[1])
    ? three[1] + step3[three[2]]
    : out;
}

/** @param {string} w */
function steps4And5(w) {
  const four =
    /^(.+?)(al|ance|ence|er|ic|able|ible|ant|ement|ment|ent|ou|ism|ate|iti|ous|ive|ize)$/.exec(
      w,
    );
  const ion = /^(.+?)(s|t)(ion)$/.exec(w);
  let out = w;
  if (four) {
    if (measureAbove1.test(four[1])) out = four[1];
  } else if (ion && measureAbove1.test(ion[1] + ion[2])) {
    out = ion[1] + ion[2];
  }
  const e = /^(.+?)e$/.exec(out);
  if (
    e &&
    (measureAbove1.test(e[1]) || (measureIs1.test(e[1]) && !endsCvc.test(e[1])))
  ) {
    out = e[1];
  }
  return /ll$/.test(out) && measureAbove1.test(out) ? out.slice(0, -1) : out;
}

/** @param {string} word one lower-case word */
function stemWord(word) {
  if (word.length < 3) return word;
  const startsWithY = word.startsWith("y");
  const w = steps4And5(
    steps2And3(step1(startsWithY ? `Y${word.slice(1)}` : word)),
  );
  return startsWithY ? `y${w.slice(1)}` : w;
}

/**
 * The word's stem, each part of a phrase stemmed on its own ("left out" is "left out").
 * @param {string} word
 */
export function stem(word) {
  return normalize(word).split(" ").map(stemWord).join(" ");
}

/**
 * The stem without a closing particle, so a phrase such as "stressed out" is a form of
 * "stressed".
 * @param {string} word
 */
const core = (word) => stem(word).replace(/ (out|up|off|down)$/, "");

/**
 * A passive word against an active form: "loved" isn't a form of "loving", nor "protected" of
 * "protective" or "comforted" of "comfortable". What someone feels toward others and what others
 * do for them are different words here.
 * @param {string} word
 * @param {string} entry
 */
const activeForPassive = (word, entry) =>
  /ed$/.test(normalize(word)) && /(ing|ive|able|ible)$/.test(normalize(entry));

/**
 * Where a list has the word: the list's own spelling when it has the same word or a form of
 * it, the same word first, or null.
 * @param {string} word
 * @param {string[]} list
 * @returns {{ form: string, same: boolean } | null}
 */
export function findIn(word, list) {
  const same = list.find((entry) => normalize(entry) === normalize(word));
  if (same) return { form: same, same: true };
  const related = list.find(
    (entry) => core(entry) === core(word) && !activeForPassive(word, entry),
  );
  return related ? { form: related, same: false } : null;
}
