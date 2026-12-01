import { desc, eq, max, sql } from "drizzle-orm";
import { groceryCleanups } from "@/db/schema";
import type {
  GroceryCleanUp,
  GroceryCleanUpRecord,
  IGroceryCleanupsRepository,
} from "@/src/application/repositories/grocery-cleanups.repository.interface";
import type { ILoggerService } from "@/src/application/services/logger.service.interface";
import type { ITransaction } from "@/src/entities/models/transaction.model";
import { BaseRepository } from "@/src/infrastructure/repositories/base.repository";

export class GroceryCleanupsRepository
  extends BaseRepository
  implements IGroceryCleanupsRepository
{
  constructor(logger: ILoggerService) {
    super(logger, "grocery-cleanups");
  }

  async latest(
    spaceId: string,
    tx?: ITransaction,
  ): Promise<GroceryCleanUp | null> {
    try {
      const [row] = await this.getDbContext(tx)
        .select({
          id: groceryCleanups.id,
          spaceId: groceryCleanups.spaceId,
          userId: groceryCleanups.userId,
          model: groceryCleanups.model,
          instructionsVersion: groceryCleanups.instructionsVersion,
          inputTokens: groceryCleanups.inputTokens,
          outputTokens: groceryCleanups.outputTokens,
          durationMs: groceryCleanups.durationMs,
          request: groceryCleanups.request,
          answer: groceryCleanups.answer,
          before: groceryCleanups.before,
          after: groceryCleanups.after,
          undoneAt: groceryCleanups.undoneAt,
          createdAt: groceryCleanups.createdAt,
        })
        .from(groceryCleanups)
        .where(eq(groceryCleanups.spaceId, spaceId))
        .orderBy(desc(groceryCleanups.createdAt))
        .limit(1);
      return row ?? null;
    } catch (err) {
      this.handleError(err, "latest", { spaceId });
    }
  }

  async add(record: GroceryCleanUpRecord, tx: ITransaction): Promise<void> {
    try {
      const db = this.getDbContext(tx);
      // Now, or just after the list's newest clean-up, so the latest is always the last made.
      const newest = db
        .select({ createdAt: max(groceryCleanups.createdAt) })
        .from(groceryCleanups)
        .where(eq(groceryCleanups.spaceId, record.spaceId));
      await db.insert(groceryCleanups).values({
        ...record,
        createdAt: sql`greatest(now(), (${newest}) + interval '1 millisecond')`,
      });
    } catch (err) {
      this.handleError(err, "add", { spaceId: record.spaceId });
    }
  }

  async markUndone(id: string, tx: ITransaction): Promise<void> {
    try {
      await this.getDbContext(tx)
        .update(groceryCleanups)
        .set({ undoneAt: sql`now()` })
        .where(eq(groceryCleanups.id, id));
    } catch (err) {
      this.handleError(err, "markUndone", { id });
    }
  }
}
