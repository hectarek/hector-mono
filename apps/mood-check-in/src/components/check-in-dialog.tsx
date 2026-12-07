import { Button } from "@repo/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import { Copy, Download, Share } from "lucide-react";
import { useCallback, useState } from "react";
import { drawCard } from "../card";
import type { CheckIn } from "../model/check-in";
import { checkInText, imageFileName } from "../model/check-in";
import { canShare, copyText, saveImage, share } from "../share";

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

  const text = checkIn ? checkInText(checkIn) : "";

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
    <Dialog open={checkIn !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Your check-in</DialogTitle>
          <DialogDescription>
            Share it, copy it or save the picture. It goes only where you send
            it.
          </DialogDescription>
        </DialogHeader>
        <canvas
          ref={drawInto}
          role="img"
          aria-label={text}
          className="aspect-3/2 h-auto w-full rounded-lg border border-border bg-muted"
        />
        <div className="flex flex-wrap gap-2">
          {canShare() && (
            <Button size="lg" disabled={!image} onClick={onShare}>
              <Share aria-hidden />
              Share
            </Button>
          )}
          <Button size="lg" variant="outline" onClick={onCopy}>
            <Copy aria-hidden />
            Copy text
          </Button>
          <Button
            size="lg"
            variant="outline"
            disabled={!image}
            onClick={onSave}
          >
            <Download aria-hidden />
            Save picture
          </Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p role="status" className="text-sm text-muted-foreground">
            {status}
          </p>
          <Button variant="quiet" onClick={onStartOver}>
            Start over
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
