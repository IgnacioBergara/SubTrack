import { Prisma, type PrismaClient } from "@prisma/client";
import {
  type CategoryRepository,
  CategoryNameTakenError,
  type DeleteCategoryOutcome,
  type NewCategory,
} from "@/application/ports/category-repository";
import type { Category } from "@/domain/category";

/** Solo las columnas que el dominio conoce; nameKey y createdAt quedan en la base. */
const CATEGORY_FIELDS = { id: true, userId: true, name: true } as const;

/** Códigos de Prisma que este repositorio traduce. */
const UNIQUE_CONSTRAINT_VIOLATION = "P2002";
const FOREIGN_KEY_VIOLATION = "P2003";
const RECORD_NOT_FOUND = "P2025";

/** CategoryRepository sobre Postgres con Prisma. */
export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: NewCategory): Promise<Category> {
    try {
      return await this.prisma.category.create({ data, select: CATEGORY_FIELDS });
    } catch (error) {
      // El índice único (user_id, name_key) resuelve las carreras entre dos creaciones.
      if (hasCode(error, UNIQUE_CONSTRAINT_VIOLATION)) throw new CategoryNameTakenError(data.name);
      throw error;
    }
  }

  findByUser(userId: string): Promise<Category[]> {
    return this.prisma.category.findMany({ where: { userId }, select: CATEGORY_FIELDS });
  }

  findOwned(userId: string, id: string): Promise<Category | null> {
    return this.prisma.category.findFirst({ where: { id, userId }, select: CATEGORY_FIELDS });
  }

  findByNameKey(userId: string, nameKey: string): Promise<Category | null> {
    return this.prisma.category.findUnique({
      where: { userId_nameKey: { userId, nameKey } },
      select: CATEGORY_FIELDS,
    });
  }

  async renameOwned(
    userId: string,
    id: string,
    name: string,
    nameKey: string,
  ): Promise<Category | null> {
    try {
      return await this.prisma.category.update({
        where: { id, userId },
        data: { name, nameKey },
        select: CATEGORY_FIELDS,
      });
    } catch (error) {
      if (hasCode(error, RECORD_NOT_FOUND)) return null;
      if (hasCode(error, UNIQUE_CONSTRAINT_VIOLATION)) throw new CategoryNameTakenError(name);
      throw error;
    }
  }

  async deleteOwned(userId: string, id: string): Promise<DeleteCategoryOutcome> {
    try {
      // Propiedad y uso se resuelven en el mismo DELETE: la clave foránea de las
      // suscripciones lo rechaza si alguna usa la categoría (RF-10).
      await this.prisma.category.delete({ where: { id, userId } });
      return "deleted";
    } catch (error) {
      if (hasCode(error, RECORD_NOT_FOUND)) return "not_found";
      if (hasCode(error, FOREIGN_KEY_VIOLATION)) return "in_use";
      throw error;
    }
  }
}

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
