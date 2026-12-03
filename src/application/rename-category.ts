import { type CategoryNameError, categoryNameKey, validateCategoryName } from "@/domain/category";
import type { CategoryAccessError } from "@/domain/plan-limit";
import { type CategoryView, toCategoryView } from "./category-view";
import { checkUserCategoryAccess } from "./plan-guard";
import { type CategoryRepository, CategoryNameTakenError } from "./ports/category-repository";
import type { UserRepository } from "./ports/user-repository";

export interface RenameCategoryInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
  name: string;
}

export type RenameCategoryResult =
  | { ok: true; category: CategoryView }
  | { ok: false; error: "NOT_FOUND" | CategoryNameError | "NAME_TAKEN" }
  /** RF-12: las categorías son del plan Pro. */
  | { ok: false; error: CategoryAccessError };

export interface RenameCategoryDeps {
  categories: CategoryRepository;
  users: UserRepository;
}

/** RF-10: el dueño renombra su categoría; una ajena se trata como inexistente (RN-08). */
export function makeRenameCategory({ categories, users }: RenameCategoryDeps) {
  return async function renameCategory({
    userId,
    id,
    name,
  }: RenameCategoryInput): Promise<RenameCategoryResult> {
    // Primero la propiedad: a quien no es dueño no se le valida nada (ADR 0007).
    if (!(await categories.findOwned(userId, id))) return NOT_FOUND;

    const access = await checkUserCategoryAccess(users, userId);
    if (!access.ok) return access;

    const validation = validateCategoryName(name);
    if (!validation.ok) return validation;

    // La misma clave en la misma categoría es solo un cambio de mayúsculas o espacios.
    const nameKey = categoryNameKey(validation.name);
    const holder = await categories.findByNameKey(userId, nameKey);
    if (holder && holder.id !== id) return NAME_TAKEN;

    try {
      const renamed = await categories.renameOwned(userId, id, validation.name, nameKey);
      return renamed ? { ok: true, category: toCategoryView(renamed) } : NOT_FOUND;
    } catch (error) {
      if (error instanceof CategoryNameTakenError) return NAME_TAKEN;
      throw error;
    }
  };
}

const NOT_FOUND = { ok: false, error: "NOT_FOUND" } as const;
const NAME_TAKEN = { ok: false, error: "NAME_TAKEN" } as const;
