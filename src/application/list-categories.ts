import type { CategoryView } from "./category-view";
import type { CategoryRepository } from "./ports/category-repository";

export interface ListCategoriesDeps {
  categories: CategoryRepository;
}

/** RF-10: las categorías del usuario, por nombre. */
export function makeListCategories(_deps: ListCategoriesDeps) {
  return async function listCategories(_input: { userId: string }): Promise<CategoryView[]> {
    throw new Error("Not implemented");
  };
}
