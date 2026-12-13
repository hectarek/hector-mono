"use client";

import Image from "next/image";
import { type ReactNode, useCallback, useState } from "react";

// A recipe's photo, or its tile when the photo's link no longer loads (docs/ux-plan.md D118).
// Photos come from any recipe site, served as they are (no remotePatterns, no
// image-optimization quota), so a site can drop one at any time.
export function RecipePhoto({
  src,
  width,
  height,
  eager = false,
  className,
  fallback,
}: {
  src: string;
  width: number;
  height: number;
  eager?: boolean;
  className: string;
  fallback: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  // onError misses an error that fired before the page's code loaded: a photo the browser has
  // finished with and that has no size is one that failed. A photo not loaded yet (a lazy one
  // below the fold) isn't complete, so it's left alone until it loads or fails. Not decode():
  // Firefox rejects it at once for a photo that hasn't started loading, which turned every
  // photo past the first screen into its tile (2026-12-13).
  const watch = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return fallback;
  return (
    <Image
      src={src}
      alt=""
      width={width}
      height={height}
      unoptimized
      loading={eager ? "eager" : undefined}
      className={className}
      onError={() => setFailed(true)}
      ref={watch}
    />
  );
}
