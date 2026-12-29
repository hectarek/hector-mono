import type { Action } from "./permissions";
import type { Tuple } from "./relationships";

// Lesson 9: one set of facts, and three ways to decide from them. Relationships,
// the fourth way in the lesson, have a file of their own.

export type Person = { id: string; team: string | null };
export type Book = {
  id: string;
  name: string;
  owner: string;
  team: string | null;
  archived: boolean;
};

export const people = {
  maya: { id: "maya", team: null },
  leo: { id: "leo", team: "shore" },
  priya: { id: "priya", team: null },
  sam: { id: "sam", team: "interns" },
} satisfies Record<string, Person>;

export const books = {
  tidePools: {
    id: "tide-pools",
    name: "Tide pools",
    owner: "maya",
    team: "shore",
    archived: false,
  },
  nightHerons: {
    id: "night-herons",
    name: "Night herons",
    owner: "priya",
    team: null,
    archived: false,
  },
} satisfies Record<string, Book>;

// What a role lets you do. Everyone who has the role gets exactly this.
const roles: Record<string, Action[]> = {
  owner: ["read", "add", "delete"],
  member: ["read", "add"],
};

// RBAC at its simplest: a person has a role, and the role has permissions. The
// question never mentions which notebook, and that's what goes wrong.
export const roleOf: Record<string, string> = {
  maya: "owner",
  leo: "member",
  priya: "owner",
};

export function mayByRole(person: Person, action: Action): boolean {
  return roles[roleOf[person.id] ?? ""]?.includes(action) ?? false;
}

// RBAC with the role given for one notebook at a time. Most products that say
// "roles" and let you share things work like this.
export const assignments = [
  { person: "maya", role: "owner", book: "tide-pools" },
  { person: "leo", role: "member", book: "tide-pools" },
  { person: "priya", role: "owner", book: "night-herons" },
];

export function mayByRoleHere(
  person: Person,
  action: Action,
  book: Book,
): boolean {
  return assignments.some(
    (item) =>
      item.person === person.id &&
      item.book === book.id &&
      roles[item.role]?.includes(action),
  );
}

// ABAC: a rule that compares facts about the person, the thing, the action and
// the moment. Nobody is assigned anything.
export function mayByAttributes(
  person: Person,
  action: Action,
  book: Book,
  hour = 7,
): boolean {
  if (book.archived && action !== "read") return false;
  // Surveys happen in the morning, and notes come from surveys.
  if (action === "add" && (hour < 5 || hour >= 9)) return false;
  if (person.id === book.owner) return true;
  return person.team === book.team && book.team !== null && action !== "delete";
}

// ReBAC: the same facts as relationships, one line each.
export const shoreTuples: Tuple[] = [
  { user: "user:maya", relation: "owner", object: "notebook:tide-pools" },
  { user: "team:shore", relation: "team", object: "notebook:tide-pools" },
  { user: "user:leo", relation: "member", object: "team:shore" },
  { user: "user:priya", relation: "owner", object: "notebook:night-herons" },
];

// Every yes-or-no fact that changes what a role may do doubles the roles, since
// a role can't look anything up. It can only be a different role.
export function rolesNeededFor(conditions: string[]): string[] {
  let names = Object.keys(roles);
  for (const condition of conditions) {
    names = names.flatMap((name) => [name, `${name} (${condition})`]);
  }
  return names;
}
