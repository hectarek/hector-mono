import type { IGroceryItemsRepository } from "@/src/application/repositories/grocery-items.repository.interface";
import type { CleanUpItem } from "@/src/entities/grocery-cleanup";
import type { GroceryChanges } from "@/src/entities/grocery-merge";
import type { GroceryItem } from "@/src/entities/models/grocery-item.model";

// An item's recipes keep the titles they were added with: with no recipes of its own, the mock
// can't show a rename (the Postgres tests do).
export class MockGroceryItemsRepository implements IGroceryItemsRepository {
  private items: GroceryItem[] = [];
  private sequence = 0;

  async list(spaceId: string): Promise<GroceryItem[]> {
    return this.items.filter((item) => item.spaceId === spaceId);
  }

  async getById(id: string): Promise<GroceryItem | undefined> {
    return this.items.find((item) => item.id === id);
  }

  async addText(spaceId: string, text: string): Promise<void> {
    this.push(spaceId, {
      text,
      quantity: null,
      unit: null,
      ingredientId: null,
      recipes: [],
    });
  }

  async applyChanges(spaceId: string, changes: GroceryChanges): Promise<void> {
    for (const item of changes.inserts) {
      this.push(spaceId, item);
    }
    for (const update of changes.updates) {
      this.items = this.items.map((item) =>
        item.id === update.id ? { ...item, ...update } : item,
      );
    }
  }

  // One process, and each add runs to the end before the next: nothing to hold.
  async lockList(): Promise<void> {}

  async setChecked(id: string, checked: boolean): Promise<void> {
    this.items = this.items.map((item) =>
      item.id === id ? { ...item, checked } : item,
    );
  }

  async updateText(id: string, text: string): Promise<void> {
    this.items = this.items.map((item) =>
      item.id === id
        ? { ...item, text, quantity: null, unit: null, ingredientId: null }
        : item,
    );
  }

  async delete(id: string): Promise<void> {
    this.items = this.items.filter((item) => item.id !== id);
  }

  async deleteChecked(spaceId: string): Promise<number> {
    const before = this.items.length;
    this.items = this.items.filter(
      (item) => !(item.spaceId === spaceId && item.checked),
    );
    return before - this.items.length;
  }

  // Tests pass it as the mock recipes' onDelete, standing in for the link's cascade.
  unlinkRecipe(recipeId: string): void {
    this.items = this.items.map((item) => ({
      ...item,
      recipes: item.recipes.filter((recipe) => recipe.recipeId !== recipeId),
    }));
  }

  async deleteAll(spaceId: string): Promise<number> {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.spaceId !== spaceId);
    return before - this.items.length;
  }

  async rewrite(
    spaceId: string,
    removeIds: string[],
    items: CleanUpItem[],
  ): Promise<void> {
    // Titles as the links had them: the mock has no recipes of its own.
    const titles = new Map(
      this.items.flatMap((item) =>
        item.recipes.map((r) => [r.recipeId, r.title]),
      ),
    );
    const ids = new Set([...removeIds, ...items.map((item) => item.id)]);
    this.items = this.items.filter(
      (item) => !(item.spaceId === spaceId && ids.has(item.id)),
    );
    for (const item of items) {
      this.items.push({
        ...item,
        spaceId,
        checked: false,
        createdAt: new Date(item.createdAt),
        aisle: null,
        recipes: item.recipes.map((link) => ({
          ...link,
          title: titles.get(link.recipeId) ?? "",
        })),
      });
    }
    this.items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  private push(spaceId: string, item: GroceryChanges["inserts"][number]): void {
    this.items.push({
      ...item,
      id: crypto.randomUUID(),
      spaceId,
      checked: false,
      createdAt: new Date(Date.now() + this.sequence++),
      // The mock has no catalog, so no aisles; the Postgres tests cover them.
      aisle: null,
    });
  }
}
