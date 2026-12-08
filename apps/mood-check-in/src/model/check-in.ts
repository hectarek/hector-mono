import type { Feeling } from "./feelings";

/** The picks and the moment they were shared. Nothing about the person. */
export type CheckIn = {
  feelings: readonly Feeling[];
  at: Date;
};

/** "Sunday, December 6, 2026 at 2:41 PM" in the visitor's own language and time zone. */
export function formatTime(at: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
  }).format(at);
}

/**
 * "I'm feeling calm, hopeful, and tired." with the time on the next line, and the site's address
 * after it when one is given, so whoever gets the check-in can try it too. The sentence is
 * English, so its list is too; the time follows the visitor's locale.
 */
export function checkInText(
  checkIn: CheckIn,
  locale?: string,
  site?: string,
): string {
  const words = checkIn.feelings.map((feeling) => feeling.word.toLowerCase());
  const list = new Intl.ListFormat("en", { type: "conjunction" }).format(words);
  const lines = [`I'm feeling ${list}.`, formatTime(checkIn.at, locale)];
  if (site) lines.push(site);
  return lines.join("\n");
}

/** "check-in-2026-12-06-1441.png", in local time. */
export function imageFileName(at: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const date = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `check-in-${date}-${two(at.getHours())}${two(at.getMinutes())}.png`;
}
