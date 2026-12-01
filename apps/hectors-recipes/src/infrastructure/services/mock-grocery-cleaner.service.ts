import type {
  CleanUpReading,
  IGroceryCleanerService,
} from "@/src/application/services/grocery-cleaner.service.interface";
import {
  CleanUpError,
  type CleanUpFailure,
} from "@/src/entities/errors/common";
import type {
  CleanUpAnswer,
  CleanUpRequest,
} from "@/src/entities/grocery-cleanup";

// Answers from `answerFor`, by default: each ingredient its own, in the pantry, bought in the
// first unit its items use. Tests set it, or `failWith`.
export class MockGroceryCleanerService implements IGroceryCleanerService {
  requests: CleanUpRequest[] = [];
  failWith: CleanUpFailure | null = null;
  answerFor: (request: CleanUpRequest) => CleanUpAnswer = (request) => ({
    ingredients: request.ingredients.map((ingredient) => ({
      id: ingredient.id,
      sameAs: null,
      aisle: "pantry",
      shoppingUnit: ingredient.unitsOnList[0] ?? "each",
      conversions: [],
    })),
  });

  async clean(request: CleanUpRequest): Promise<CleanUpReading> {
    this.requests.push(request);
    if (this.failWith) throw new CleanUpError(this.failWith);
    return {
      answer: this.answerFor(request),
      model: "mock",
      instructionsVersion: "mock",
      inputTokens: null,
      outputTokens: null,
      durationMs: 0,
    };
  }
}
