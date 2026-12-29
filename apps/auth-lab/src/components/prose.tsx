import { Fragment } from "react";

// Lesson text is plain, except that `backticks` mark code.
export function Prose({ text }: { text: string }) {
  let at = 0;
  return text.split("`").map((part, index) => {
    const key = at;
    at += part.length + 1;
    return index % 2 === 1 ? (
      <code
        key={key}
        className="rounded-sm bg-muted px-1 font-mono text-foreground"
      >
        {part}
      </code>
    ) : (
      <Fragment key={key}>{part}</Fragment>
    );
  });
}
