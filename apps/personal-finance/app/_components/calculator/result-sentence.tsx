import { useEffect, useState } from "react";

// How long typing must pause before the sentence is announced, so a screen reader speaks the
// settled result once rather than a figure per keystroke.
const SETTLE_MS = 500;

// The result's headline sentence (R14), or the message that names a field's fix (R16). Sighted
// readers see it change as they type; a screen reader hears it once, politely, after typing
// pauses (R23, KTD12). The visible copy is hidden from screen readers, so they read the
// announced one in its place and never hear the sentence twice.
// With `shown` false the sentence is only announced: a picture with labels already says it.
// `spoken` is what's announced when it says more than the visible sentence, such as what a
// chart's marks show.
export function ResultSentence({
  message,
  shown = true,
  spoken = message,
}: {
  message: string;
  shown?: boolean;
  spoken?: string;
}) {
  const announced = useSettled(spoken);
  return (
    <div>
      {shown && (
        <p aria-hidden="true" className="font-extrabold text-xl">
          {message}
        </p>
      )}
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announced}
      </p>
    </div>
  );
}

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
