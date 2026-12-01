"use client";

import { Button } from "@repo/ui/components/button";
import { Sparkles, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { ReadingWait } from "@/app/_components/reading-wait";
import { callAction, callResultAction } from "@/app/_lib/call-action";
import { cleanUpGroceries, undoGroceryCleanUp } from "@/app/actions/grocery";

// Clean up and Undo, over the list on Groceries (docs/ux-plan.md D107), for editors. Clean up
// shows while it can run (once, until something new is added, or after Undo); while the AI
// answers, the produce row hops as it does for a recipe read. Undo shows while the list is as the
// clean-up left it. After a clean-up, a line says what changed.
export function CleanUpButton({
  spaceId,
  canCleanUp,
  canUndo,
}: {
  spaceId: string;
  canCleanUp: boolean;
  canUndo: boolean;
}) {
  const [done, setDone] = useState<string>();
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function cleanUp() {
    setError(undefined);
    setDone(undefined);
    startTransition(async () => {
      const state = await callResultAction(() => cleanUpGroceries(spaceId));
      if (state?.ok) setDone(cleanedUpText(state.result));
      else setError(state?.error);
    });
  }

  function undo() {
    setError(undefined);
    setDone(undefined);
    startTransition(async () => {
      setError(await callAction(() => undoGroceryCleanUp(spaceId)));
    });
  }

  if (isPending && !canUndo) {
    return (
      <ReadingWait>Cleaning up your list. This can take a minute.</ReadingWait>
    );
  }
  if (!canCleanUp && !canUndo && !error) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {canCleanUp && (
          <Button
            variant="secondary"
            size="lg"
            onClick={cleanUp}
            disabled={isPending}
          >
            <Sparkles data-icon="inline-start" />
            Clean up
          </Button>
        )}
        {canUndo && (
          <Button
            variant="secondary"
            size="lg"
            onClick={undo}
            disabled={isPending}
          >
            <Undo2 data-icon="inline-start" />
            Undo clean-up
          </Button>
        )}
      </div>
      {done && (
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {done}
        </p>
      )}
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// What a clean-up changed, in a line: "Combined 9 items and sorted 12 into aisles."
export function cleanedUpText({
  combined,
  sorted,
}: {
  combined: number;
  sorted: number;
}): string {
  const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;
  if (combined && sorted) {
    return `Combined ${items(combined)} and sorted ${items(sorted)} into aisles.`;
  }
  if (combined) return `Combined ${items(combined)}.`;
  if (sorted) return `Sorted ${items(sorted)} into aisles.`;
  return "The list was already tidy.";
}
