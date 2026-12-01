import type {
  CleanUpAnswer,
  CleanUpItem,
  CleanUpRequest,
} from "@/src/entities/grocery-cleanup";
import type { ITransaction } from "@/src/entities/models/transaction.model";

// A clean-up as it's recorded (docs/ux-plan.md D110).
export type GroceryCleanUpRecord = {
  spaceId: string;
  userId: string;
  model: string;
  instructionsVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
  request: CleanUpRequest;
  answer: CleanUpAnswer;
  before: CleanUpItem[];
  after: CleanUpItem[];
};

export type GroceryCleanUp = GroceryCleanUpRecord & {
  id: string;
  undoneAt: Date | null;
  createdAt: Date;
};

// Each Clean up of a list (docs/ux-plan.md D107, D110).
export interface IGroceryCleanupsRepository {
  // The list's latest clean-up, undone or not.
  latest(spaceId: string, tx?: ITransaction): Promise<GroceryCleanUp | null>;
  add(record: GroceryCleanUpRecord, tx: ITransaction): Promise<void>;
  markUndone(id: string, tx: ITransaction): Promise<void>;
}
