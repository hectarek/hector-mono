import { useState } from "react";

const storageKey = "auth-lab-finished";

function readFinished(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
}

// Which flows you've finished, kept in this browser.
export function useProgress() {
  const [finished, setFinished] = useState(readFinished);
  return {
    isDone: (lessonId: string, flowId: string) =>
      finished.includes(`${lessonId}/${flowId}`),
    markDone: (lessonId: string, flowId: string) => {
      const next = [...new Set([...finished, `${lessonId}/${flowId}`])];
      setFinished(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
    },
  };
}
