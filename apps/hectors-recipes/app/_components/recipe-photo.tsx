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
  // onError misses an error that fired before the page's code loaded; decode() rejects for a
  // photo that failed whenever it did, and waits for one still loading.
  const watch = useCallback((image: HTMLImageElement | null) => {
    image?.decode?.().catch(() => setFailed(true));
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
