import type { Holding } from "../events";
import type { World } from "../world";

// Shared pieces of the "who holds what" panel. Each lesson picks the ones that
// matter to it.

export function browserHoldings(world: World): Holding[] {
  return [...Object.values(world.browsers), world.attacker].flatMap(
    ({ party, cookies, tokens }) => [
      ...cookies.map(({ name, value, sameSite }) => ({
        party,
        name: `Cookie ${name} (SameSite=${sameSite})`,
        value,
      })),
      ...Object.entries(tokens).map(([name, value]) => ({
        party,
        name,
        value,
      })),
    ],
  );
}

export function noteHoldings(
  world: World,
  party: "Fieldnotes" | "Notes API",
): Holding[] {
  return world.notebooks.map(({ name, notes }) => ({
    party,
    name: `Notes in “${name}”`,
    value: notes.map(({ id, text }) => `${id}. ${text}`).join("\n"),
  }));
}
