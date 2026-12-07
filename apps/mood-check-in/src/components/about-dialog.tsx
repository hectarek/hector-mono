import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "./button";

type AboutDialogProps = {
  open: boolean;
  onClose: () => void;
};

const link =
  "font-medium text-foreground underline underline-offset-4 outline-none hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring";

/**
 * What the site is, what it does with data, that it isn't care, and where the meter comes from
 * (Hector, 2026-12-07: an About and privacy note rather than terms of service). The same native
 * dialog as the check-in's: Escape, Close and a tap outside the panel close it.
 */
export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-0 h-full max-h-none w-full max-w-none flex-col overflow-y-auto border-0 bg-transparent p-4 backdrop:bg-foreground/40 open:flex"
    >
      {open && (
        <>
          {/* Fills the screen behind the panel, so a tap outside the panel closes it. Escape
              and Close do the same from the keyboard, so it stays out of the tab order. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => dialog.current?.close()}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative m-auto flex w-full max-w-lg flex-col gap-4 rounded-panel border border-border bg-background p-5 text-sm text-foreground shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h2 id={titleId} className="text-lg leading-none font-semibold">
                About
              </h2>
              <Button
                look="icon"
                aria-label="Close"
                onClick={() => dialog.current?.close()}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </div>
            <p>
              Mood Right Now helps you find the words for how you feel. Each
              word sits on the meter by how pleasant the feeling is and how much
              energy it carries. Pick up to three, and share them with the time
              if you like.
            </p>
            <section className="flex flex-col gap-1">
              <h3 className="font-semibold">Privacy</h3>
              <p className="text-muted-foreground">
                Nothing here asks who you are. The site sets no cookies, keeps
                nothing, and sends your picks nowhere: they go only where you
                share them. Like any website, its host, Vercel, sees your IP
                address in order to send you the page (
                <a
                  className={link}
                  href="https://vercel.com/legal/privacy-policy"
                  target="_blank"
                  rel="noreferrer"
                >
                  Vercel&apos;s privacy policy
                </a>
                ).
              </p>
            </section>
            <section className="flex flex-col gap-1">
              <h3 className="font-semibold">Not medical care</h3>
              <p className="text-muted-foreground">
                This is a way to name feelings, not medical or mental-health
                care. If you&apos;re in crisis in the US, call or text 988 to
                reach the{" "}
                <a
                  className={link}
                  href="https://988lifeline.org/"
                  target="_blank"
                  rel="noreferrer"
                >
                  988 Suicide &amp; Crisis Lifeline
                </a>
                . Elsewhere, call your local emergency number.
              </p>
            </section>
            <section className="flex flex-col gap-1">
              <h3 className="font-semibold">Credit</h3>
              <p className="text-muted-foreground">
                The meter follows the mood meter from{" "}
                <a
                  className={link}
                  href="https://rulerapproach.org/"
                  target="_blank"
                  rel="noreferrer"
                >
                  RULER
                </a>
                , developed at the Yale Center for Emotional Intelligence. The
                fuller meter&apos;s added words were placed using an AI
                model&apos;s ratings of how pleasant and energetic each one is.
              </p>
            </section>
          </div>
        </>
      )}
    </dialog>
  );
}
