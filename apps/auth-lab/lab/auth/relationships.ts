// A small version of what OpenFGA does with a check: start at the thing, and
// look for a chain of relationships that reaches the person. It follows the
// idea of Google's Zanzibar. A real server adds storage, caching, conditions
// and exclusions, and searches many branches at once.

// One fact: this user has this relation to this object. `user` can also be a
// group, written "team:shore#member": everyone who is a member of that team.
export type Tuple = { user: string; relation: string; object: string };

// How a relation is satisfied, in the JSON that OpenFGA uses.
type Rule = {
  // [user] in the text: someone wrote a tuple.
  this?: Record<string, never>;
  // `define can_delete: owner`: have that other relation to the same object.
  computedUserset?: { relation: string };
  // `member from team`: go to the object's team, and be a member there.
  tupleToUserset?: {
    tupleset: { relation: string };
    computedUserset: { relation: string };
  };
  // `a or b`: any of these.
  union?: { child: Rule[] };
};

export type Model = {
  type_definitions: { type: string; relations?: Record<string, Rule> }[];
};

export type Question = Tuple;

export const writeTuple = ({ user, relation, object }: Tuple) =>
  `${user} is ${relation} of ${object}`;

// Teams can hold teams, and a mistake can make two hold each other. OpenFGA
// also gives up at a depth of 25 by default.
const deepest = 25;

// Returns the chain of tuples that makes the answer yes, or null for no. The
// chain is the reason, so "why can Leo read this?" has an answer you can show.
export function findPath(
  model: Model,
  tuples: Tuple[],
  { user, relation, object }: Question,
  depth = 0,
): Tuple[] | null {
  if (depth > deepest) return null;
  const type = object.split(":")[0];
  const rule = model.type_definitions.find((item) => item.type === type)
    ?.relations?.[relation];
  if (!rule) return null;

  const ask = (question: Question) =>
    findPath(model, tuples, question, depth + 1);
  const tuplesWith = (name: string) =>
    tuples.filter((item) => item.object === object && item.relation === name);

  const satisfy = (part: Rule): Tuple[] | null => {
    if (part.this) {
      return firstPath(tuplesWith(relation), (tuple) => {
        if (tuple.user === user) return [tuple];
        // The tuple names a group, so the question becomes "are they in it?"
        const [group = "", groupRelation] = tuple.user.split("#");
        if (!groupRelation) return null;
        const inside = ask({ user, relation: groupRelation, object: group });
        return inside && [tuple, ...inside];
      });
    }
    if (part.computedUserset) {
      return ask({ user, relation: part.computedUserset.relation, object });
    }
    if (part.tupleToUserset) {
      const { tupleset, computedUserset } = part.tupleToUserset;
      return firstPath(tuplesWith(tupleset.relation), (tuple) => {
        const beyond = ask({
          user,
          relation: computedUserset.relation,
          object: tuple.user,
        });
        return beyond && [tuple, ...beyond];
      });
    }
    return firstPath(part.union?.child ?? [], satisfy);
  };
  return satisfy(rule);
}

function firstPath<Item>(
  items: Item[],
  find: (item: Item) => Tuple[] | null,
): Tuple[] | null {
  for (const item of items) {
    const path = find(item);
    if (path) return path;
  }
  return null;
}
