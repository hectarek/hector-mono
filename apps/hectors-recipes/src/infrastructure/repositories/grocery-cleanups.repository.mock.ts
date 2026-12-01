import type {
  GroceryCleanUp,
  GroceryCleanUpRecord,
  IGroceryCleanupsRepository,
} from "@/src/application/repositories/grocery-cleanups.repository.interface";

export class MockGroceryCleanupsRepository
  implements IGroceryCleanupsRepository
{
  // Every clean-up, oldest first.
  private cleanUps: GroceryCleanUp[] = [];

  async latest(spaceId: string): Promise<GroceryCleanUp | null> {
    return this.cleanUps.filter((c) => c.spaceId === spaceId).at(-1) ?? null;
  }

  async add(record: GroceryCleanUpRecord): Promise<void> {
    this.cleanUps.push({
      ...record,
      id: crypto.randomUUID(),
      undoneAt: null,
      createdAt: new Date(),
    });
  }

  async markUndone(id: string): Promise<void> {
    this.cleanUps = this.cleanUps.map((c) =>
      c.id === id ? { ...c, undoneAt: new Date() } : c,
    );
  }
}
