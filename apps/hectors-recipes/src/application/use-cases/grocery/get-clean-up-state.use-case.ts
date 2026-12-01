import type { IGroceryCleanupsRepository } from "@/src/application/repositories/grocery-cleanups.repository.interface";
import type { IGroceryItemsRepository } from "@/src/application/repositories/grocery-items.repository.interface";
import type { ISpacesRepository } from "@/src/application/repositories/spaces.repository.interface";
import { requireSpaceRole } from "@/src/application/use-cases/spaces/require-space-role";
import { canCleanUp, canUndo, toBuy } from "@/src/entities/grocery-cleanup";

export type CleanUpState = { canCleanUp: boolean; canUndo: boolean };

export type IGetCleanUpStateUseCase = ReturnType<typeof getCleanUpStateUseCase>;

// Whether Groceries offers Clean up and Undo (docs/ux-plan.md D107). The page offers them to
// editors only; Clean up and Undo check that again themselves.
export const getCleanUpStateUseCase = (
  groceryItemsRepository: IGroceryItemsRepository,
  groceryCleanupsRepository: IGroceryCleanupsRepository,
  spacesRepository: ISpacesRepository,
) => {
  return async (planId: string, userId: string): Promise<CleanUpState> => {
    await requireSpaceRole(spacesRepository, {
      spaceId: planId,
      userId,
      type: "meal-plan",
      minRole: "viewer",
    });
    const now = toBuy(await groceryItemsRepository.list(planId));
    const last = await groceryCleanupsRepository.latest(planId);
    return { canCleanUp: canCleanUp(last, now), canUndo: canUndo(last, now) };
  };
};
