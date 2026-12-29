import { transformer } from "@openfga/syntax-transformer";
import type { Notebook } from "../world";
import type { Action } from "./permissions";
import type { Model, Tuple } from "./relationships";

// The rules for notebooks, in OpenFGA's own language. The small checker in
// relationships.ts and the real server both work from this text.
//
// Read `define` as "who counts as". A name in [brackets] has to be written down
// as a tuple. Everything else is worked out from other lines.
export const modelText = `model
  schema 1.1

type user

type team
  relations
    define member: [user, team#member]

type notebook
  relations
    define owner: [user]
    define team: [team]
    define viewer: [user]
    define can_read: viewer or can_add
    define can_add: owner or member from team
    define can_delete: owner
`;

// The same thing as JSON, which is what the server takes.
export const modelJson = transformer.transformDSLToJSON(modelText);
export const notebookModel: Model = JSON.parse(modelJson);

export const relationFor: Record<Action, string> = {
  read: "can_read",
  add: "can_add",
  delete: "can_delete",
};

// The facts, for the notebooks the app has now. The app has to keep these in
// step with its own data, which lesson 10 forgets to do on purpose.
export function tuplesFor(notebooks: Notebook[]): Tuple[] {
  return notebooks.flatMap(({ id, owner, team, teammates }) => [
    { user: `user:${owner}`, relation: "owner", object: `notebook:${id}` },
    { user: `team:${team}`, relation: "team", object: `notebook:${id}` },
    ...teammates.map((teammate) => ({
      user: `user:${teammate}`,
      relation: "member",
      object: `team:${team}`,
    })),
  ]);
}
