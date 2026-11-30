import type { PrismaClient } from "@prisma/client";
import type {
  CategoryRepository,
  DeleteCategoryOutcome,
  NewCategory,
} from "@/application/ports/category-repository";
import type { Category } from "@/domain/category";

/** CategoryRepository sobre Postgres con Prisma. */
export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(_data: NewCategory): Promise<Category> {
    throw new Error("Not implemented");
  }

  async findByUser(_userId: string): Promise<Category[]> {
    throw new Error("Not implemented");
  }

  async findOwned(_userId: string, _id: string): Promise<Category | null> {
    throw new Error("Not implemented");
  }

  async findByNameKey(_userId: string, _nameKey: string): Promise<Category | null> {
    throw new Error("Not implemented");
  }

  async renameOwned(
    _userId: string,
    _id: string,
    _name: string,
    _nameKey: string,
  ): Promise<Category | null> {
    throw new Error("Not implemented");
  }

  async deleteOwned(_userId: string, _id: string): Promise<DeleteCategoryOutcome> {
    throw new Error("Not implemented");
  }
}
