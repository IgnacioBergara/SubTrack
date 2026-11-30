import type { CategoryNameError } from "@/domain/category";
import type { CategoryView } from "./category-view";
import type { CategoryRepository } from "./ports/category-repository";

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
export function makeCreateCategory(_deps: CreateCategoryDeps) {
  return async function createCategory(_input: CreateCategoryInput): Promise<CreateCategoryResult> {
    throw new Error("Not implemented");
  };
}
