import type { CategoryRepository } from "./ports/category-repository";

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

/** RF-10: el dueño borra su categoría, salvo que alguna suscripción la use. */
export function makeDeleteCategory(_deps: DeleteCategoryDeps) {
  return async function deleteCategory(_input: DeleteCategoryInput): Promise<DeleteCategoryResult> {
    throw new Error("Not implemented");
  };
}
