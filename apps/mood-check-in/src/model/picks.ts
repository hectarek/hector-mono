import type { Feeling } from "./feelings";

export const maxPicks = 3;

/**
 * Adds the feeling, or removes it if it's already picked. A fourth pick is refused: the
 * picks come back unchanged until one is removed.
 */
export function togglePick(
  picks: readonly Feeling[],
  feeling: Feeling,
): readonly Feeling[] {
  if (picks.some((pick) => pick.id === feeling.id)) {
    return picks.filter((pick) => pick.id !== feeling.id);
  }
  if (picks.length >= maxPicks) return picks;
  return [...picks, feeling];
}
