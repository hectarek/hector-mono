import { Copy, Download, Share, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { drawCard } from "../card";
import type { CheckIn } from "../model/check-in";
import { checkInText, imageFileName } from "../model/check-in";
import { canShare, copyText, saveImage, share } from "../share";
import { Button } from "./button";

type CheckInDialogProps = {
  checkIn: CheckIn | null;
  onClose: () => void;
  onStartOver: () => void;
};

export function CheckInDialog({
  checkIn,
  onClose,
  onStartOver,
}: CheckInDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [image, setImage] = useState<File | null>(null);
  const [status, setStatus] = useState("");

  // The canvas is the preview: draw into it once it's on screen, then keep its PNG to share.
  const drawInto = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas || !checkIn) return;
      let cancelled = false;
      setImage(null);
      setStatus("");
      drawCard(canvas, checkIn)
        .then((blob) => {
          if (cancelled) return;
          setImage(
            new File([blob], imageFileName(checkIn.at), { type: "image/png" }),
          );
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("The picture couldn't be made. Copy the text instead.");
          }
        });
      return () => {
        cancelled = true;
      };
    },
    [checkIn],
  );

  // The native dialog opens with the check-in: showModal puts it above the page, moves focus
  // into it and closes it on Escape, and closing gives focus back to Check in.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (checkIn && !element.open) element.showModal();
    if (!checkIn && element.open) element.close();
  }, [checkIn]);

  // What's shared ends with the site's address; the picture's description doesn't need it.
  const text = checkIn ? checkInText(checkIn, undefined, location.origin) : "";
  const description = checkIn ? checkInText(checkIn) : "";

  async function onShare() {
    if (!image) return;
    try {
      const result = await share(image, text);
      setStatus(result === "shared" ? "Shared." : "");
    } catch {
      setStatus(
        "Sharing didn't work here. Copy the text or save the picture instead.",
      );
    }
  }

  async function onCopy() {
    try {
      await copyText(text);
      setStatus("Copied. Paste it wherever you like.");
    } catch {
      setStatus("Copying didn't work here. Save the picture instead.");
    }
  }

  function onSave() {
    if (!image) return;
    saveImage(image);
    setStatus("Saving the picture.");
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      className="m-0 h-full max-h-none w-full max-w-none flex-col overflow-y-auto border-0 bg-transparent p-4 backdrop:bg-foreground/40 open:flex"
    >
      {checkIn && (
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
          <div className="relative m-auto flex w-full max-w-lg flex-col gap-4 rounded-panel border border-border bg-background p-5 text-foreground shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5">
                <h2 id={titleId} className="text-lg leading-none font-semibold">
                  Your check-in
                </h2>
                <p id={descriptionId} className="text-sm text-muted-foreground">
                  Share it, copy it or save the picture. It goes only where you
                  send it.
                </p>
              </div>
              <Button
                look="icon"
                aria-label="Close"
                onClick={() => dialog.current?.close()}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </div>
            <canvas
              ref={drawInto}
              role="img"
              aria-label={description}
              className="aspect-3/2 h-auto w-full rounded-tile border border-border bg-muted"
            />
            {/* The ways to send it, together: Share across the top where the browser offers it,
                then Copy text and Save picture splitting a row. */}
            <div className="grid grid-cols-2 gap-2">
              {canShare() && (
                <div className="col-span-2 grid">
                  <Button disabled={!image} onClick={onShare}>
                    <Share aria-hidden className="size-4" />
                    Share
                  </Button>
                </div>
              )}
              <Button look="secondary" onClick={onCopy}>
                <Copy aria-hidden className="size-4" />
                Copy text
              </Button>
              <Button look="secondary" disabled={!image} onClick={onSave}>
                <Download aria-hidden className="size-4" />
                Save picture
              </Button>
              {/* Always in the page, so a screen reader hears it change; empty, it takes no height. */}
              <p
                role="status"
                className="col-span-2 text-center text-sm text-muted-foreground"
              >
                {status}
              </p>
            </div>
            {/* Leaving is apart from sending: below a rule, across the panel's width. */}
            <div className="grid border-t border-border pt-4">
              <Button look="secondary" onClick={onStartOver}>
                Start over
              </Button>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
