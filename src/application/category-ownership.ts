import type { CategoryRepository } from "./ports/category-repository";

/**
 * RF-10 / RN-08: una suscripción solo puede usar categorías de su mismo dueño.
 * null (sin categoría) siempre es válido; una ajena cuenta como inexistente.
 */
export async function canUseCategory(
  categories: CategoryRepository,
  userId: string,
  categoryId: string | null,
): Promise<boolean> {
  return categoryId === null || (await categories.findOwned(userId, categoryId)) !== null;
}
