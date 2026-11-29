"use client";

import { Analytics } from "@vercel/analytics/next";
import { countedUrl } from "@/src/lib/counted-url";

// Page counts only (D5). Every event's URL is cut back to its path before it leaves the
// browser (src/lib/counted-url.ts), so a shared link's numbers never reach Vercel.
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => ({
        ...event,
        url: countedUrl(event.url),
      })}
    />
  );
}
