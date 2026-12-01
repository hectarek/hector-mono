import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { groceryCleanups } from "@/db/schema";
import type {
  GroceryCleanUp,
  GroceryCleanUpRun,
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
          before: groceryCleanups.before,
          after: groceryCleanups.after,
          undoneAt: groceryCleanups.undoneAt,
          createdAt: groceryCleanups.createdAt,
        })
        .from(groceryCleanups)
        .where(
          and(
            eq(groceryCleanups.spaceId, spaceId),
            eq(groceryCleanups.outcome, "applied"),
          ),
        )
        .orderBy(desc(groceryCleanups.createdAt))
        .limit(1);
      // An applied run always has a list after it.
      return row ? { ...row, after: row.after ?? [] } : null;
    } catch (err) {
      this.handleError(err, "latest", { spaceId });
    }
  }

  async list(spaceId: string, tx?: ITransaction): Promise<GroceryCleanUpRun[]> {
    try {
      return await this.getDbContext(tx)
        .select({
          spaceId: groceryCleanups.spaceId,
          userId: groceryCleanups.userId,
          outcome: groceryCleanups.outcome,
          model: groceryCleanups.model,
          instructionsVersion: groceryCleanups.instructionsVersion,
          inputTokens: groceryCleanups.inputTokens,
          outputTokens: groceryCleanups.outputTokens,
          durationMs: groceryCleanups.durationMs,
          request: groceryCleanups.request,
          answer: groceryCleanups.answer,
          before: groceryCleanups.before,
          after: groceryCleanups.after,
        })
        .from(groceryCleanups)
        .where(eq(groceryCleanups.spaceId, spaceId))
        .orderBy(asc(groceryCleanups.createdAt));
    } catch (err) {
      this.handleError(err, "list", { spaceId });
    }
  }

  async add(run: GroceryCleanUpRun, tx: ITransaction): Promise<void> {
    try {
      const db = this.getDbContext(tx);
      // Now, or just after the list's newest run, so the latest is always the last made.
      const newest = db
        .select({ createdAt: max(groceryCleanups.createdAt) })
        .from(groceryCleanups)
        .where(eq(groceryCleanups.spaceId, run.spaceId));
      await db.insert(groceryCleanups).values({
        ...run,
        createdAt: sql`greatest(now(), (${newest}) + interval '1 millisecond')`,
      });
    } catch (err) {
      this.handleError(err, "add", { spaceId: run.spaceId });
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
