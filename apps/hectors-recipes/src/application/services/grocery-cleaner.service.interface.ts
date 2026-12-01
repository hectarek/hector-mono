import type {
  CleanUpAnswer,
  CleanUpRequest,
} from "@/src/entities/grocery-cleanup";

// One clean-up's answer, with what's recorded about it (docs/ux-plan.md D110).
export type CleanUpReading = {
  answer: CleanUpAnswer;
  model: string;
  instructionsVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
};

// Says what each ingredient on a grocery list is, for Clean up (docs/ux-plan.md D107). Throws
// `CleanUpError` ("no-answer", "budget-paused", "service-unavailable") when it can't.
export interface IGroceryCleanerService {
  // Which model and instructions answer, recorded with a run that fails too (D110).
  readonly model: string;
  readonly instructionsVersion: string;
  clean(request: CleanUpRequest): Promise<CleanUpReading>;
}
