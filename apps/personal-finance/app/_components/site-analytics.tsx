"use client";

import { Analytics } from "@vercel/analytics/next";

// Page counts only (D5). A shared calculator link carries its numbers after a # (R25 as
// changed), so every event's URL is cut back to its path before it leaves the browser: the
// numbers never reach Vercel.
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => ({
        ...event,
        url: event.url.split(/[?#]/)[0] ?? "",
      })}
    />
  );
}
