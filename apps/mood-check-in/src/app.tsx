import { Info } from "lucide-react";
import { useState } from "react";
import { AboutDialog } from "./components/about-dialog";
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
  const [about, setAbout] = useState(false);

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
        <header className="flex flex-col gap-1">
          {/* The buttons sit in the title's row, so on a phone they take no height of their own.
              About is an icon at the corner: there for anyone who wants it, out of the way. */}
          <div className="flex items-center justify-between gap-3">
            <h1 className="min-w-0 text-xl font-semibold tracking-tight text-balance sm:text-2xl md:text-3xl">
              What is your mood right now?
            </h1>
            <div className="flex shrink-0 items-center gap-1">
              <Button look="compact" onClick={() => setMore(!more)}>
                {more ? (
                  "Fewer feelings"
                ) : (
                  <>
                    <span className="md:hidden">More feelings</span>
                    <span className="hidden md:inline">
                      Need more feelings?
                    </span>
                  </>
                )}
              </Button>
              <Button
                look="icon"
                aria-label="About Mood Right Now"
                title="About"
                onClick={() => setAbout(true)}
              >
                <Info aria-hidden className="size-5" />
              </Button>
            </div>
          </div>
          <p className="text-sm text-muted-foreground md:text-base">
            Find up to three words for how you feel.
          </p>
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

      <AboutDialog open={about} onClose={() => setAbout(false)} />

      <CheckInDialog
        checkIn={checkIn}
        onClose={() => setCheckIn(null)}
        onStartOver={startOver}
      />
    </div>
  );
}
