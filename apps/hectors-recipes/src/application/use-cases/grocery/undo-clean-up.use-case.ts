import type { IGroceryCleanupsRepository } from "@/src/application/repositories/grocery-cleanups.repository.interface";
import type { IGroceryItemsRepository } from "@/src/application/repositories/grocery-items.repository.interface";
import type { ISpacesRepository } from "@/src/application/repositories/spaces.repository.interface";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type { IRealtimeService } from "@/src/application/services/realtime.service.interface";
import type { ITransactionManagerService } from "@/src/application/services/transaction-manager.service.interface";
import { listChanged } from "@/src/application/use-cases/grocery/list-changed";
import { requireSpaceRole } from "@/src/application/use-cases/spaces/require-space-role";
import { CleanUpError } from "@/src/entities/errors/common";
import { canUndo, toBuy } from "@/src/entities/grocery-cleanup";

export type IUndoCleanUpUseCase = ReturnType<typeof undoCleanUpUseCase>;

// Undo for Clean up (docs/ux-plan.md D107): puts the list still to buy back as it was, while it's
// as the clean-up left it, and lets Clean up run again. What the catalog learned stays.
export const undoCleanUpUseCase = (
  groceryItemsRepository: IGroceryItemsRepository,
  groceryCleanupsRepository: IGroceryCleanupsRepository,
  spacesRepository: ISpacesRepository,
  transactionManagerService: ITransactionManagerService,
  realtimeService: IRealtimeService,
  loggerService: ILoggerService,
) => {
  const logger = loggerService.child({ layer: "use-case", op: "undoCleanUp" });

  return async (planId: string, userId: string): Promise<void> => {
    await transactionManagerService.startTransaction(async (tx) => {
      await requireSpaceRole(
        spacesRepository,
        { spaceId: planId, userId, type: "meal-plan", minRole: "editor" },
        tx,
      );
      await groceryItemsRepository.lockList(planId, tx);
      const now = toBuy(await groceryItemsRepository.list(planId, tx));
      const last = await groceryCleanupsRepository.latest(planId, tx);
      if (!last || !canUndo(last, now)) throw new CleanUpError("cannot-undo");
      await groceryItemsRepository.rewrite(
        planId,
        now.map((item) => item.id),
        last.before,
        userId,
        tx,
      );
      await groceryCleanupsRepository.markUndone(last.id, tx);
    });
    await listChanged(realtimeService, planId);
    logger.info("Undid a clean-up", { planId });
  };
};
