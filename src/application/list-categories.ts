import { type CategoryView, toCategoryView } from "./category-view";
import type { CategoryRepository } from "./ports/category-repository";

export interface ListCategoriesDeps {
  categories: CategoryRepository;
}

/** Orden alfabético en español, sin distinguir mayúsculas ni tildes ("Música" junto a "mascotas"). */
const byName = new Intl.Collator("es", { sensitivity: "base" });

/** RF-10: las categorías del usuario, por nombre. */
export function makeListCategories({ categories }: ListCategoriesDeps) {
  return async function listCategories({ userId }: { userId: string }): Promise<CategoryView[]> {
    const views = (await categories.findByUser(userId)).map(toCategoryView);
    return views.sort((a, b) => byName.compare(a.name, b.name));
  };
}
