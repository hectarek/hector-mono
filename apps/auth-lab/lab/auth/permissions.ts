import type { Notebook } from "../world";

export type Action = "read" | "add" | "delete";

// Authorization, in full: given who someone is, may they do this to that?
//
// Nothing here knows about passwords, cookies or tokens. Those answer the
// question before this one (who is it?). Lesson 9 is about how rules like these
// grow, and lesson 10 moves them out of the code.
export function mayDo(
  userId: string,
  action: Action,
  notebook: Notebook,
): boolean {
  if (userId === notebook.owner) return true;
  if (notebook.teammates.includes(userId)) return action !== "delete";
  return false;
}
