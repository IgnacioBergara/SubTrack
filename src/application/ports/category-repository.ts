import type { Category } from "@/domain/category";

export interface NewCategory {
  userId: string;
  name: string;
  /** categoryNameKey(name): la base la usa para el índice único por usuario. */
  nameKey: string;
}

export type DeleteCategoryOutcome = "deleted" | "not_found" | "in_use";

/**
 * Persistencia de categorías. Como con las suscripciones, todo lo que apunta a una
 * categoría concreta recibe el userId: una ajena se comporta igual que una inexistente.
 */
export interface CategoryRepository {
  /** Lanza CategoryNameTakenError si el usuario ya tiene esa clave de nombre. */
  create(data: NewCategory): Promise<Category>;
  /** Solo las del usuario, sin un orden garantizado. */
  findByUser(userId: string): Promise<Category[]>;
  findOwned(userId: string, id: string): Promise<Category | null>;
  findByNameKey(userId: string, nameKey: string): Promise<Category | null>;
  /** null si no existe o es ajena. Lanza CategoryNameTakenError si la clave ya es de otra. */
  renameOwned(userId: string, id: string, name: string, nameKey: string): Promise<Category | null>;
  /** "in_use" si alguna suscripción la usa: en ese caso no se borra (RF-10). */
  deleteOwned(userId: string, id: string): Promise<DeleteCategoryOutcome>;
}

export class CategoryNameTakenError extends Error {
  constructor(name: string) {
    super(`Category name already taken: ${name}`);
    this.name = "CategoryNameTakenError";
  }
}
