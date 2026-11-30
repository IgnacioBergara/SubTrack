import type { Category } from "@/domain/category";

/** Lo que ve el usuario de una categoría: sin su dueño. */
export interface CategoryView {
  id: string;
  name: string;
}

export function toCategoryView({ id, name }: Category): CategoryView {
  return { id, name };
}
