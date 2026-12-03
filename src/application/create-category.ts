import { type CategoryNameError, categoryNameKey, validateCategoryName } from "@/domain/category";
import type { CategoryAccessError } from "@/domain/plan-limit";
import { type CategoryView, toCategoryView } from "./category-view";
import { checkUserCategoryAccess } from "./plan-guard";
import { type CategoryRepository, CategoryNameTakenError } from "./ports/category-repository";
import type { UserRepository } from "./ports/user-repository";

export interface CreateCategoryInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  name: string;
}

export type CreateCategoryResult =
  | { ok: true; category: CategoryView }
  | { ok: false; error: CategoryNameError | "NAME_TAKEN" }
  /** RF-12: las categorías son del plan Pro. */
  | { ok: false; error: CategoryAccessError };

export interface CreateCategoryDeps {
  categories: CategoryRepository;
  users: UserRepository;
}

/** RF-10: crea una categoría propia con un nombre que el usuario todavía no use. */
export function makeCreateCategory({ categories, users }: CreateCategoryDeps) {
  return async function createCategory({
    userId,
    name,
  }: CreateCategoryInput): Promise<CreateCategoryResult> {
    // El plan va primero: en Free no tiene sentido corregir el nombre.
    const access = await checkUserCategoryAccess(users, userId);
    if (!access.ok) return access;

    const validation = validateCategoryName(name);
    if (!validation.ok) return validation;

    const nameKey = categoryNameKey(validation.name);
    if (await categories.findByNameKey(userId, nameKey)) return NAME_TAKEN;

    try {
      const category = await categories.create({ userId, name: validation.name, nameKey });
      return { ok: true, category: toCategoryView(category) };
    } catch (error) {
      // Otra request creó el mismo nombre entre la verificación y la escritura.
      if (error instanceof CategoryNameTakenError) return NAME_TAKEN;
      throw error;
    }
  };
}

const NAME_TAKEN = { ok: false, error: "NAME_TAKEN" } as const;
