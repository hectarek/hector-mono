import type { IGroceryCleanupsRepository } from "@/src/application/repositories/grocery-cleanups.repository.interface";
import type { IGroceryItemsRepository } from "@/src/application/repositories/grocery-items.repository.interface";
import type { IRecipesRepository } from "@/src/application/repositories/recipes.repository.interface";
import type { ISpacesRepository } from "@/src/application/repositories/spaces.repository.interface";
import type { IGroceryCleanerService } from "@/src/application/services/grocery-cleaner.service.interface";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type { IRealtimeService } from "@/src/application/services/realtime.service.interface";
import type { ITransactionManagerService } from "@/src/application/services/transaction-manager.service.interface";
import { listChanged } from "@/src/application/use-cases/grocery/list-changed";
import { requireSpaceRole } from "@/src/application/use-cases/spaces/require-space-role";
import { CleanUpError } from "@/src/entities/errors/common";
import {
  canCleanUp,
  cleanUpRequest,
  learnedFacts,
  planCleanUp,
  sameList,
  toBuy,
} from "@/src/entities/grocery-cleanup";
import type { ITransaction } from "@/src/entities/models/transaction.model";

export type CleanUpResult = { combined: number; sorted: number };

export type ICleanUpGroceryListUseCase = ReturnType<
  typeof cleanUpGroceryListUseCase
>;

// Clean up for Groceries (docs/ux-plan.md D107–D110), for editors of the plan. It reads the list,
// asks the AI about its ingredients with no transaction open (the answer takes seconds), then
// under the list's lock checks the list hasn't changed, keeps what the catalog learned, rewrites
// the list and records the clean-up. It runs once until something new is added, or after Undo.
export const cleanUpGroceryListUseCase = (
  groceryItemsRepository: IGroceryItemsRepository,
  recipesRepository: IRecipesRepository,
  groceryCleanupsRepository: IGroceryCleanupsRepository,
  spacesRepository: ISpacesRepository,
  groceryCleanerService: IGroceryCleanerService,
  transactionManagerService: ITransactionManagerService,
  realtimeService: IRealtimeService,
  loggerService: ILoggerService,
) => {
  const logger = loggerService.child({
    layer: "use-case",
    op: "cleanUpGroceryList",
  });

  const editor = (planId: string, userId: string, tx: ITransaction) =>
    requireSpaceRole(
      spacesRepository,
      { spaceId: planId, userId, type: "meal-plan", minRole: "editor" },
      tx,
    );

  return async (planId: string, userId: string): Promise<CleanUpResult> => {
    const { sent, request } = await transactionManagerService.startTransaction(
      async (tx) => {
        await editor(planId, userId, tx);
        const sent = toBuy(await groceryItemsRepository.list(planId, tx));
        const last = await groceryCleanupsRepository.latest(planId, tx);
        if (!sent.some((item) => item.ingredientId !== null)) {
          throw new CleanUpError("nothing-to-clean");
        }
        if (!canCleanUp(last, sent)) throw new CleanUpError("already-clean");
        // The list's ingredients, and any the catalog already says they're the same as.
        const ids = [
          ...new Set(sent.flatMap((item) => item.ingredientId ?? [])),
        ];
        const facts = await recipesRepository.getIngredientFacts(ids, tx);
        const more = facts.flatMap((f) =>
          f.sameAsId && !ids.includes(f.sameAsId) ? [f.sameAsId] : [],
        );
        const targets = await recipesRepository.getIngredientFacts(more, tx);
        return { sent, request: cleanUpRequest(sent, [...facts, ...targets]) };
      },
    );

    const reading = await groceryCleanerService.clean(request);
    const learned = learnedFacts(request, reading.answer);
    if (!learned) {
      logger.warn("The clean-up's answer didn't hold together");
      throw new CleanUpError("no-answer");
    }

    const result = await transactionManagerService.startTransaction(
      async (tx) => {
        await editor(planId, userId, tx);
        await groceryItemsRepository.lockList(planId, tx);
        const now = toBuy(await groceryItemsRepository.list(planId, tx));
        if (!sameList(sent, now)) throw new CleanUpError("list-changed");
        const plan = planCleanUp(now, learned, request.ingredients);
        await recipesRepository.learnIngredientFacts(learned, tx);
        await groceryItemsRepository.rewrite(
          planId,
          now.map((item) => item.id),
          plan.items,
          userId,
          tx,
        );
        await groceryCleanupsRepository.add(
          {
            spaceId: planId,
            userId,
            model: reading.model,
            instructionsVersion: reading.instructionsVersion,
            inputTokens: reading.inputTokens,
            outputTokens: reading.outputTokens,
            durationMs: reading.durationMs,
            request,
            answer: reading.answer,
            before: now,
            after: plan.items,
          },
          tx,
        );
        return { combined: plan.combined, sorted: plan.sorted };
      },
    );
    await listChanged(realtimeService, planId);
    logger.info("Cleaned up a grocery list", result);
    return result;
  };
};
