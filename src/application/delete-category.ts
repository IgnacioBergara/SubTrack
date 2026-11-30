import type { CategoryRepository, DeleteCategoryOutcome } from "./ports/category-repository";

export interface DeleteCategoryInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
}

export type DeleteCategoryResult =
  | { ok: true }
  | { ok: false; error: "NOT_FOUND" | "CATEGORY_IN_USE" };

export interface DeleteCategoryDeps {
  categories: CategoryRepository;
}

const RESULTS: Record<DeleteCategoryOutcome, DeleteCategoryResult> = {
  deleted: { ok: true },
  not_found: { ok: false, error: "NOT_FOUND" },
  in_use: { ok: false, error: "CATEGORY_IN_USE" },
};

/** RF-10: el dueño borra su categoría, salvo que alguna suscripción la use. */
export function makeDeleteCategory({ categories }: DeleteCategoryDeps) {
  return async function deleteCategory({
    userId,
    id,
  }: DeleteCategoryInput): Promise<DeleteCategoryResult> {
    // El repositorio resuelve propiedad y uso en la misma operación de borrado.
    return RESULTS[await categories.deleteOwned(userId, id)];
  };
}
