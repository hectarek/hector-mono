import { notebookModel, relationFor } from "../auth/notebook-model";
import { askOpenFga } from "../auth/openfga";
import { type Action, mayDo } from "../auth/permissions";
import { findPath } from "../auth/relationships";
import type { Party } from "../events";
import { check, type Notebook, type World } from "../world";
import { reply } from "./replies";

// A GET only ever reads, whatever the address says. SameSite=Lax sends the
// cookie along when someone follows a link, so if a GET could delete, a link on
// any site could too.
export function readAction(request: Request): Action {
  if (request.method !== "POST") return "read";
  return new URL(request.url).pathname.endsWith("/delete") ? "delete" : "add";
}

// The notes themselves. Fieldnotes serves them in lessons 1 and 2, and the
// Notes API from lesson 3. Both work out who is asking first, each in its own
// way, and then call this.
export async function answerNotebookRequest(
  world: World,
  by: Party,
  request: Request,
  userId: string,
): Promise<Response> {
  const [, , notebookId, , noteId] = new URL(request.url).pathname.split("/");
  const notebook = world.notebooks.find(({ id }) => id === notebookId);
  if (!notebook) return reply(404, { error: "No such notebook" });
  const action = readAction(request);

  // Knowing who someone is doesn't settle what they may do. Leave this check
  // out and any signed-in person can read any notebook by changing the URL.
  if (!world.mistakes.has("skip-permission-check")) {
    const allowed = check(
      world,
      by,
      await isAllowed(world, by, userId, action, notebook),
      `May ${userId} ${action} notes in “${notebook.name}”?`,
    );
    // 403: you're known, and the answer is no. Signing in again won't help.
    // A server that wants to hide that the notebook exists can say 404 here.
    if (!allowed) return reply(403, { error: `${userId} may not ${action}` });
  }

  if (action === "read") {
    return reply(200, { signedInAs: userId, notes: notebook.notes });
  }
  if (action === "delete") {
    const found = notebook.notes.some(({ id }) => id === noteId);
    notebook.notes = notebook.notes.filter(({ id }) => id !== noteId);
    return found
      ? reply(200, { deleted: noteId, by: userId })
      : reply(404, { error: "No such note" });
  }
  const text = new URLSearchParams(await request.text()).get("text") ?? "";
  const id = String(Number(notebook.notes.at(-1)?.id ?? 0) + 1);
  notebook.notes.push({ id, text });
  return reply(201, { added: id, by: userId });
}

// Where the answer comes from. The rest of the server doesn't change, which is
// the reason to keep this question in one place.
async function isAllowed(
  world: World,
  by: Party,
  userId: string,
  action: Action,
  notebook: Notebook,
): Promise<boolean> {
  const question = {
    user: `user:${userId}`,
    relation: relationFor[action],
    object: `notebook:${notebook.id}`,
  };
  switch (world.settings.permissionsFrom) {
    case "code":
      return mayDo(userId, action, notebook);
    case "relationships":
      return findPath(notebookModel, world.tuples, question) !== null;
    case "openfga":
      return askOpenFga(world, by, question);
  }
}
