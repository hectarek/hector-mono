import type {
  CleanUpAnswer,
  CleanUpItem,
  CleanUpOutcome,
  CleanUpRequest,
} from "@/src/entities/grocery-cleanup";
import type { ITransaction } from "@/src/entities/models/transaction.model";

// A run of Clean up as it's recorded (docs/ux-plan.md D110), applied or not.
export type GroceryCleanUpRun = {
  spaceId: string;
  userId: string;
  model: string;
  instructionsVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
  outcome: CleanUpOutcome;
  request: CleanUpRequest;
  answer: CleanUpAnswer | null;
  before: CleanUpItem[];
  after: CleanUpItem[] | null;
};

// An applied clean-up: what Undo restores from, and what says whether Clean up can run again.
export type GroceryCleanUp = {
  id: string;
  spaceId: string;
  before: CleanUpItem[];
  after: CleanUpItem[];
  undoneAt: Date | null;
  createdAt: Date;
};

// Each run of Clean up on a list (docs/ux-plan.md D107, D110).
export interface IGroceryCleanupsRepository {
  // The list's latest applied clean-up, undone or not; failed runs don't count.
  latest(spaceId: string, tx?: ITransaction): Promise<GroceryCleanUp | null>;
  add(run: GroceryCleanUpRun, tx: ITransaction): Promise<void>;
  // Every run on the list, oldest first, applied or not (D110).
  list(spaceId: string, tx?: ITransaction): Promise<GroceryCleanUpRun[]>;
  markUndone(id: string, tx: ITransaction): Promise<void>;
}
