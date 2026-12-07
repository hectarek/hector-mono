import { useState } from "react";
import { Axes } from "./components/axes";
import { CheckInDialog } from "./components/check-in-dialog";
import { Meter } from "./components/meter";
import { PicksTray } from "./components/picks-tray";
import { QuadrantMap } from "./components/quadrant-map";
import type { CheckIn } from "./model/check-in";
import type { Feeling, Quadrant } from "./model/feelings";
import { maxPicks, togglePick } from "./model/picks";

export function App() {
  const [picks, setPicks] = useState<readonly Feeling[]>([]);
  const [shownOnPhone, setShownOnPhone] = useState<Quadrant | null>(null);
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
    setShownOnPhone(null);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-8 pb-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            How are you feeling?
          </h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Pick up to three words. Nothing here asks who you are, and nothing
            is saved.
          </p>
        </header>

        <section
          aria-label="Parts of the meter"
          className="flex flex-col gap-2 md:hidden"
        >
          <p className="text-sm font-medium">
            {shownOnPhone
              ? "Words for this part of the meter are below."
              : "Start with where you are: how much energy, and how pleasant?"}
          </p>
          <Axes>
            <QuadrantMap
              picks={picks}
              shown={shownOnPhone}
              onShow={setShownOnPhone}
            />
          </Axes>
        </section>

        <Axes labels="wide-only">
          <Meter
            picks={picks}
            full={picks.length >= maxPicks}
            shownOnPhone={shownOnPhone}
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
