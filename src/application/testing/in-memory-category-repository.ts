import type { Category } from "@/domain/category";
import {
  type CategoryRepository,
  CategoryNameTakenError,
  type DeleteCategoryOutcome,
  type NewCategory,
} from "../ports/category-repository";

type StoredCategory = Category & { nameKey: string };

/**
 * Doble de CategoryRepository para tests, con ids predecibles ("cat-1", "cat-2"…).
 * Respeta la clave de nombre única por usuario, como el índice de la base.
 */
export class InMemoryCategoryRepository implements CategoryRepository {
  private readonly categories = new Map<string, StoredCategory>();
  private readonly inUse = new Set<string>();
  private nextId = 1;

  async create(data: NewCategory): Promise<Category> {
    this.assertKeyFree(data.userId, data.nameKey);
    const category = { id: `cat-${this.nextId++}`, ...data };
    this.categories.set(category.id, category);
    return toCategory(category);
  }

  async findByUser(userId: string): Promise<Category[]> {
    return [...this.categories.values()].filter((c) => c.userId === userId).map(toCategory);
  }

  async findOwned(userId: string, id: string): Promise<Category | null> {
    const category = this.categories.get(id);
    return category?.userId === userId ? toCategory(category) : null;
  }

  async findByNameKey(userId: string, nameKey: string): Promise<Category | null> {
    const category = [...this.categories.values()].find(
      (c) => c.userId === userId && c.nameKey === nameKey,
    );
    return category ? toCategory(category) : null;
  }

  async renameOwned(
    userId: string,
    id: string,
    name: string,
    nameKey: string,
  ): Promise<Category | null> {
    const current = this.categories.get(id);
    if (current?.userId !== userId) return null;
    this.assertKeyFree(userId, nameKey, id);
    const renamed = { ...current, name, nameKey };
    this.categories.set(id, renamed);
    return toCategory(renamed);
  }

  async deleteOwned(userId: string, id: string): Promise<DeleteCategoryOutcome> {
    if (this.categories.get(id)?.userId !== userId) return "not_found";
    if (this.inUse.has(id)) return "in_use";
    this.categories.delete(id);
    return "deleted";
  }

  /** Solo para tests: simula que alguna suscripción usa la categoría. */
  markInUse(id: string): void {
    this.inUse.add(id);
  }

  /** Solo para aserciones en tests. */
  all(): Category[] {
    return [...this.categories.values()].map(toCategory);
  }

  private assertKeyFree(userId: string, nameKey: string, exceptId?: string): void {
    const taken = [...this.categories.values()].some(
      (c) => c.userId === userId && c.nameKey === nameKey && c.id !== exceptId,
    );
    if (taken) throw new CategoryNameTakenError(nameKey);
  }
}

function toCategory({ id, userId, name }: StoredCategory): Category {
  return { id, userId, name };
}
