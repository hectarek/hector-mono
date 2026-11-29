// The URL a page count records: the address cut back to its path. A shared calculator link
// carries its numbers after a # (R25 as changed), so they never reach the analytics service (D5).
export function countedUrl(url: string): string {
  return url.split(/[?#]/)[0] ?? "";
}
