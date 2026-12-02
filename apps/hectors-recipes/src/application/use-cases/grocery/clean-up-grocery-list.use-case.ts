import type { IGroceryCleanupsRepository } from "@/src/application/repositories/grocery-cleanups.repository.interface";
import type { IGroceryItemsRepository } from "@/src/application/repositories/grocery-items.repository.interface";
import type { IRecipesRepository } from "@/src/application/repositories/recipes.repository.interface";
import type { ISpacesRepository } from "@/src/application/repositories/spaces.repository.interface";
import type {
  CleanUpReading,
  IGroceryCleanerService,
} from "@/src/application/services/grocery-cleaner.service.interface";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type { IRealtimeService } from "@/src/application/services/realtime.service.interface";
import type { ITransactionManagerService } from "@/src/application/services/transaction-manager.service.interface";
import { listChanged } from "@/src/application/use-cases/grocery/list-changed";
import { requireSpaceRole } from "@/src/application/use-cases/spaces/require-space-role";
import {
  CleanUpError,
  type CleanUpFailure,
} from "@/src/entities/errors/common";
import {
  askedAbout,
  CLEAN_UP_OUTCOMES,
  type CleanUpOutcome,
  type CleanUpResult,
  canCleanUp,
  cleanUpRequest,
  itemParts,
  learnedFacts,
  planCleanUp,
  sameList,
  toBuy,
} from "@/src/entities/grocery-cleanup";
import type { ITransaction } from "@/src/entities/models/transaction.model";

// The failures that come after the AI was asked: the ones a run records.
function isRecorded(
  reason: CleanUpFailure,
): reason is Exclude<CleanUpOutcome, "applied"> {
  return CLEAN_UP_OUTCOMES.some((outcome) => outcome === reason);
}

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
        // The recipes of the items asked about one by one, so the AI can judge an amount a
        // recipe left out (D111).
        const recipeIds = [
          ...new Set(
            sent
              .filter(askedAbout)
              .flatMap((item) => item.recipes.map((link) => link.recipeId)),
          ),
        ];
        const recipes = recipeIds.length
          ? await recipesRepository.getByIds(recipeIds, tx)
          : [];
        return {
          sent,
          request: cleanUpRequest(
            sent,
            [...facts, ...targets],
            new Map(
              recipes.map((recipe) => [
                recipe.id,
                { title: recipe.title, servings: recipe.yieldServings },
              ]),
            ),
          ),
        };
      },
    );

    // Every run that asks the AI is recorded (D110), a failed one too, in its own transaction;
    // a record that can't be written is logged, never in the way of the run's own error.
    const started = Date.now();
    const recordFailure = async (
      outcome: Exclude<CleanUpOutcome, "applied">,
      reading: CleanUpReading | null,
    ) => {
      try {
        await transactionManagerService.startTransaction((tx) =>
          groceryCleanupsRepository.add(
            {
              spaceId: planId,
              userId,
              outcome,
              model: groceryCleanerService.model,
              instructionsVersion: groceryCleanerService.instructionsVersion,
              inputTokens: reading?.inputTokens ?? null,
              outputTokens: reading?.outputTokens ?? null,
              durationMs: reading?.durationMs ?? Date.now() - started,
              request,
              answer: reading?.answer ?? null,
              before: sent,
              after: null,
            },
            tx,
          ),
        );
      } catch (err) {
        logger.error("Couldn't record a failed clean-up", {
          outcome,
          error: String(err),
        });
      }
    };

    let reading: CleanUpReading;
    try {
      reading = await groceryCleanerService.clean(request);
    } catch (err) {
      if (err instanceof CleanUpError && isRecorded(err.reason)) {
        await recordFailure(err.reason, null);
      }
      throw err;
    }
    const learned = learnedFacts(request, reading.answer);
    if (!learned) {
      logger.warn("The clean-up's answer didn't hold together");
      await recordFailure("no-answer", reading);
      throw new CleanUpError("no-answer");
    }

    const result = await transactionManagerService
      .startTransaction(async (tx) => {
        await editor(planId, userId, tx);
        await groceryItemsRepository.lockList(planId, tx);
        const now = toBuy(await groceryItemsRepository.list(planId, tx));
        if (!sameList(sent, now)) throw new CleanUpError("list-changed");
        const plan = planCleanUp(
          now,
          learned,
          request.ingredients,
          itemParts(request, reading.answer),
        );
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
            outcome: "applied",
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
      })
      .catch(async (err: unknown) => {
        if (err instanceof CleanUpError && err.reason === "list-changed") {
          await recordFailure("list-changed", reading);
        }
        throw err;
      });
    await listChanged(realtimeService, planId);
    logger.info("Cleaned up a grocery list", result);
    return result;
  };
};
