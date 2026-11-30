import type { CategoryNameError } from "@/domain/category";
import type { CategoryView } from "./category-view";
import type { CategoryRepository } from "./ports/category-repository";

export interface RenameCategoryInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  id: string;
  name: string;
}

export type RenameCategoryResult =
  | { ok: true; category: CategoryView }
  | { ok: false; error: "NOT_FOUND" | CategoryNameError | "NAME_TAKEN" };

export interface RenameCategoryDeps {
  categories: CategoryRepository;
}

/** RF-10: el dueño renombra su categoría; una ajena se trata como inexistente (RN-08). */
export function makeRenameCategory(_deps: RenameCategoryDeps) {
  return async function renameCategory(_input: RenameCategoryInput): Promise<RenameCategoryResult> {
    throw new Error("Not implemented");
  };
}
