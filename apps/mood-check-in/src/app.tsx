import { useState } from "react";
import { Axes } from "./components/axes";
import { CheckInDialog } from "./components/check-in-dialog";
import { Meter } from "./components/meter";
import { PicksTray } from "./components/picks-tray";
import type { CheckIn } from "./model/check-in";
import type { Feeling } from "./model/feelings";
import { maxPicks, togglePick } from "./model/picks";

export function App() {
  const [picks, setPicks] = useState<readonly Feeling[]>([]);
  const [notice, setNotice] = useState("");
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);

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
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-6 pb-3 md:gap-5 md:pt-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            How are you feeling?
          </h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Pick up to three words. Nothing here asks who you are, and nothing
            is saved.
          </p>
        </header>

        <Axes>
          <Meter
            picks={picks}
            full={picks.length >= maxPicks}
            onPress={press}
          />
        </Axes>
      </main>

      <PicksTray
        picks={picks}
        notice={notice}
        onRemove={press}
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
