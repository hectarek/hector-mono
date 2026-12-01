import type { IRecipesRepository } from "@/src/application/repositories/recipes.repository.interface";
import { DatabaseOperationError } from "@/src/entities/errors/common";
import type { IngredientFacts } from "@/src/entities/grocery-cleanup";
import type {
  CreateRecipeRecord,
  ListedRecipe,
  Recipe,
  RecipeWithIngredients,
  UpdateRecipeRecord,
} from "@/src/entities/models/recipe.model";
import type {
  RecipeIngredient,
  RecipeLineWrite,
} from "@/src/entities/models/recipe-ingredient.model";
import type {
  RecipeStep,
  RecipeStepWrite,
} from "@/src/entities/models/recipe-step.model";

export class MockRecipesRepository implements IRecipesRepository {
  private recipes: Recipe[] = [];
  private lines: RecipeIngredient[] = [];
  private steps: RecipeStep[] = [];
  private ingredientIds = new Map<string, string>();
  // What Clean up learned about each catalog ingredient, by id.
  private facts = new Map<string, IngredientFacts>();
  // Each shared recipe's link token, by recipe id.
  private shareTokens = new Map<string, string>();

  // Tests pass the mock plan entries' unlinkRecipe, standing in for the foreign key.
  constructor(private readonly onDelete?: (recipeId: string) => void) {}

  async create(
    input: CreateRecipeRecord,
    spaceId: string,
    userId: string,
  ): Promise<RecipeWithIngredients> {
    const now = new Date();
    const recipe: Recipe = {
      id: crypto.randomUUID(),
      spaceId,
      createdBy: userId,
      title: input.title,
      description: input.description ?? null,
      timeMinutes: input.timeMinutes ?? null,
      yieldServings: input.yieldServings ?? null,
      tags: input.tags ?? [],
      sourceUrl: input.sourceUrl ?? null,
      imageUrl: input.imageUrl ?? null,
      videoUrl: input.videoUrl ?? null,
      copiedFromRecipeId: input.copiedFromRecipeId ?? null,
      externalRef: input.externalRef ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.recipes.push(recipe);
    this.replaceLines(recipe.id, input.ingredients);
    this.replaceSteps(recipe.id, input.steps);
    return this.withLines(recipe);
  }

  async createMany(
    inputs: CreateRecipeRecord[],
    spaceId: string,
    userId: string,
  ): Promise<number> {
    for (const input of inputs) {
      await this.create(input, spaceId, userId);
    }
    return inputs.length;
  }

  async getBySpace(spaceId: string): Promise<ListedRecipe[]> {
    return this.recipes
      .filter((recipe) => recipe.spaceId === spaceId)
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((recipe) => ({
        ...recipe,
        ingredientNames: this.withLines(recipe).ingredients.flatMap((line) =>
          line.name ? [line.name] : [],
        ),
      }));
  }

  async getById(id: string): Promise<RecipeWithIngredients | undefined> {
    const recipe = this.recipes.find((candidate) => candidate.id === id);
    return recipe ? this.withLines(recipe) : undefined;
  }

  async getByIds(ids: string[]): Promise<RecipeWithIngredients[]> {
    return this.recipes
      .filter((recipe) => ids.includes(recipe.id))
      .map((recipe) => this.withLines(recipe));
  }

  async update(
    id: string,
    input: UpdateRecipeRecord,
  ): Promise<RecipeWithIngredients> {
    const index = this.recipes.findIndex((recipe) => recipe.id === id);
    const existing = this.recipes[index];
    if (!existing) {
      throw new DatabaseOperationError("Recipe not found");
    }

    const { ingredients, steps, ...fields } = input;
    const updated: Recipe = {
      ...existing,
      ...Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== undefined),
      ),
      updatedAt: new Date(),
    };

    this.recipes[index] = updated;
    if (ingredients) {
      this.replaceLines(id, ingredients);
    }
    if (steps) {
      this.replaceSteps(id, steps);
    }
    return this.withLines(updated);
  }

  async delete(id: string): Promise<void> {
    this.onDelete?.(id);
    this.recipes = this.recipes.filter((recipe) => recipe.id !== id);
    this.lines = this.lines.filter((line) => line.recipeId !== id);
    this.steps = this.steps.filter((step) => step.recipeId !== id);
    this.shareTokens.delete(id);
  }

  async getShareToken(id: string): Promise<string | null> {
    return this.shareTokens.get(id) ?? null;
  }

  async setShared(id: string, shared: boolean): Promise<string | null> {
    if (!this.recipes.some((recipe) => recipe.id === id)) return null;
    if (!shared) {
      this.shareTokens.delete(id);
      return null;
    }
    const token =
      this.shareTokens.get(id) ??
      Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString(
        "base64url",
      );
    this.shareTokens.set(id, token);
    return token;
  }

  async getIdByShareToken(token: string): Promise<string | undefined> {
    return [...this.shareTokens].find(([, shared]) => shared === token)?.[0];
  }

  private replaceLines(recipeId: string, lines: RecipeLineWrite[]): void {
    this.lines = [
      ...this.lines.filter((line) => line.recipeId !== recipeId),
      ...lines.map((line, position) => ({
        recipeId,
        position,
        section: line.section ?? null,
        raw: line.raw,
        quantity: line.quantity,
        unit: line.unit,
        name: line.name,
        note: line.note,
        optional: line.optional,
        ingredientId:
          line.ingredientId ??
          (line.catalogName ? this.ingredientIdFor(line.catalogName) : null),
      })),
    ];
  }

  private replaceSteps(recipeId: string, steps: RecipeStepWrite[]): void {
    this.steps = [
      ...this.steps.filter((step) => step.recipeId !== recipeId),
      ...steps.map((step, position) => ({ recipeId, position, ...step })),
    ];
  }

  private withLines(recipe: Recipe): RecipeWithIngredients {
    return {
      ...recipe,
      ingredients: this.lines
        .filter((line) => line.recipeId === recipe.id)
        .sort((a, b) => a.position - b.position),
      steps: this.steps
        .filter((step) => step.recipeId === recipe.id)
        .sort((a, b) => a.position - b.position),
    };
  }

  private ingredientIdFor(name: string): string {
    const existing = this.ingredientIds.get(name);
    if (existing) {
      return existing;
    }
    const id = crypto.randomUUID();
    this.ingredientIds.set(name, id);
    return id;
  }

  async getIngredientFacts(ids: string[]): Promise<IngredientFacts[]> {
    const names = new Map(
      [...this.ingredientIds].map(([name, id]) => [id, name]),
    );
    return ids.flatMap((id) => {
      const name = names.get(id);
      if (name === undefined) return [];
      return [
        this.facts.get(id) ?? {
          id,
          name,
          aisle: null,
          sameAsId: null,
          shoppingUnit: null,
          conversions: {},
        },
      ];
    });
  }

  async learnIngredientFacts(facts: IngredientFacts[]): Promise<void> {
    for (const fact of facts) {
      const [known] = await this.getIngredientFacts([fact.id]);
      if (!known) continue;
      this.facts.set(fact.id, {
        ...known,
        aisle: known.aisle ?? fact.aisle,
        sameAsId: known.sameAsId ?? fact.sameAsId,
        shoppingUnit: known.shoppingUnit ?? fact.shoppingUnit,
        conversions: { ...fact.conversions, ...known.conversions },
      });
    }
  }
}
