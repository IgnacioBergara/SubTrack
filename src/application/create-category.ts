import { type CategoryNameError, categoryNameKey, validateCategoryName } from "@/domain/category";
import { type CategoryView, toCategoryView } from "./category-view";
import { type CategoryRepository, CategoryNameTakenError } from "./ports/category-repository";

export interface CreateCategoryInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  name: string;
}

export type CreateCategoryResult =
  | { ok: true; category: CategoryView }
  | { ok: false; error: CategoryNameError | "NAME_TAKEN" };

export interface CreateCategoryDeps {
  categories: CategoryRepository;
}

/** RF-10: crea una categoría propia con un nombre que el usuario todavía no use. */
export function makeCreateCategory({ categories }: CreateCategoryDeps) {
  return async function createCategory({
    userId,
    name,
  }: CreateCategoryInput): Promise<CreateCategoryResult> {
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
