import { useState } from "react";
import { Button } from "./components/button";
import { CheckInDialog } from "./components/check-in-dialog";
import { Meter } from "./components/meter";
import { PicksTray } from "./components/picks-tray";
import type { CheckIn } from "./model/check-in";
import type { Feeling } from "./model/feelings";
import { fullMeter, printedMeter } from "./model/feelings";
import { maxPicks, togglePick } from "./model/picks";

export function App() {
  const [picks, setPicks] = useState<readonly Feeling[]>([]);
  const [notice, setNotice] = useState("");
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  // "Need more feelings?" swaps the printed meter for the fuller one; picks stay either way.
  const [more, setMore] = useState(false);

  function press(feeling: Feeling) {
    const next = togglePick(picks, feeling);
    if (next === picks) {
      setNotice("That’s three. Remove one to pick another.");
      return;
    }
    setPicks(next);
    setNotice("");
  }

  function startOver() {
    setPicks([]);
    setNotice("");
    setCheckIn(null);
  }

  return (
    <div className="flex h-dvh flex-col">
      {/* The meter can be 256 buttons long, so keyboard users can jump past it. */}
      <a
        href="#check-in"
        className="sr-only rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to check in
      </a>
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-4 px-4 pt-6 pb-3 md:gap-5 md:pt-8">
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              How are you feeling?
            </h1>
            <p className="text-sm text-muted-foreground md:text-base">
              Pick up to three words. Nothing here asks who you are, and nothing
              is saved.
            </p>
          </div>
          <Button look="secondary" onClick={() => setMore(!more)}>
            {more ? "Fewer feelings" : "Need more feelings?"}
          </Button>
        </header>

        <Meter
          key={more ? "full" : "printed"}
          meter={more ? fullMeter : printedMeter}
          picks={picks}
          full={picks.length >= maxPicks}
          onPress={press}
        />
      </main>

      <PicksTray
        picks={picks}
        notice={notice}
        onRemove={press}
        onStartOver={startOver}
        onCheckIn={() => setCheckIn({ feelings: picks, at: new Date() })}
      />

      <CheckInDialog
        checkIn={checkIn}
        onClose={() => setCheckIn(null)}
        onStartOver={startOver}
      />
    </div>
  );
}
