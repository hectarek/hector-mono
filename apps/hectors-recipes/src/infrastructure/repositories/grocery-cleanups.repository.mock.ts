import type {
  GroceryCleanUp,
  GroceryCleanUpRun,
  IGroceryCleanupsRepository,
} from "@/src/application/repositories/grocery-cleanups.repository.interface";

type StoredRun = GroceryCleanUpRun & {
  id: string;
  undoneAt: Date | null;
  createdAt: Date;
};

export class MockGroceryCleanupsRepository
  implements IGroceryCleanupsRepository
{
  // Every run, oldest first.
  private runs: StoredRun[] = [];

  async latest(spaceId: string): Promise<GroceryCleanUp | null> {
    const run = this.runs
      .filter((r) => r.spaceId === spaceId && r.outcome === "applied")
      .at(-1);
    return run ? { ...run, after: run.after ?? [] } : null;
  }

  async list(spaceId: string): Promise<GroceryCleanUpRun[]> {
    return this.runs.filter((r) => r.spaceId === spaceId);
  }

  async add(run: GroceryCleanUpRun): Promise<void> {
    this.runs.push({
      ...run,
      id: crypto.randomUUID(),
      undoneAt: null,
      createdAt: new Date(),
    });
  }

  async markUndone(id: string): Promise<void> {
    this.runs = this.runs.map((r) =>
      r.id === id ? { ...r, undoneAt: new Date() } : r,
    );
  }
}
