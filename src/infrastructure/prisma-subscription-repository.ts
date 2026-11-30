import { Prisma, type PrismaClient, type Subscription as SubscriptionRow } from "@prisma/client";
import {
  CategoryNotFoundError,
  type NewSubscription,
  type SubscriptionChanges,
  type SubscriptionFilter,
  type SubscriptionRepository,
} from "@/application/ports/subscription-repository";
import { toIsoDate } from "@/domain/calendar-date";
import type { Subscription, SubscriptionStatus } from "@/domain/subscription";

/** SubscriptionRepository sobre Postgres con Prisma. */
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create({ startDate, ...data }: NewSubscription): Promise<Subscription> {
    try {
      const row = await this.prisma.subscription.create({
        data: { ...data, startDate: fromIsoDate(startDate) },
      });
      return toDomain(row);
    } catch (error) {
      // La única clave foránea que el usuario elige es la categoría.
      if (isForeignKeyViolation(error)) throw new CategoryNotFoundError(String(data.categoryId));
      throw error;
    }
  }

  async findByUser(userId: string, filter: SubscriptionFilter = {}): Promise<Subscription[]> {
    // Los índices por user_id y category_id evitan recorrer las suscripciones de otros.
    const rows = await this.prisma.subscription.findMany({
      where: {
        userId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
      },
    });
    return rows.map(toDomain);
  }

  async findOwned(userId: string, id: string): Promise<Subscription | null> {
    const row = await this.prisma.subscription.findFirst({ where: { id, userId } });
    return row ? toDomain(row) : null;
  }

  async updateOwned(
    userId: string,
    id: string,
    { startDate, ...changes }: SubscriptionChanges,
  ): Promise<Subscription | null> {
    try {
      // Un solo UPDATE ... WHERE id = ? AND user_id = ?: la propiedad se verifica al escribir.
      const row = await this.prisma.subscription.update({
        where: { id, userId },
        data: { ...changes, startDate: fromIsoDate(startDate) },
      });
      return toDomain(row);
    } catch (error) {
      if (isRecordNotFound(error)) return null;
      if (isForeignKeyViolation(error)) throw new CategoryNotFoundError(String(changes.categoryId));
      throw error;
    }
  }

  async deleteOwned(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.subscription.deleteMany({ where: { id, userId } });
    return count > 0;
  }

  async updateStatusOwned(
    userId: string,
    id: string,
    status: SubscriptionStatus,
    changedAt: Date,
  ): Promise<Subscription | null> {
    try {
      const row = await this.prisma.subscription.update({
        where: { id, userId },
        data: { status, statusChangedAt: changedAt },
      });
      return toDomain(row);
    } catch (error) {
      if (isRecordNotFound(error)) return null;
      throw error;
    }
  }
}

/**
 * Prisma representa una columna DATE como la medianoche UTC de ese día.
 * Convertir siempre en UTC evita que la fecha se corra según la zona horaria del servidor.
 */
function fromIsoDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/** Código de Prisma cuando el registro a modificar no existe (o no cumple el where). */
const RECORD_NOT_FOUND = "P2025";

function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND;
}

/** Código de Prisma cuando una clave foránea apunta a un registro que no existe. */
const FOREIGN_KEY_VIOLATION = "P2003";

function isForeignKeyViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === FOREIGN_KEY_VIOLATION
  );
}

function toDomain(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    amountCents: row.amountCents,
    currency: row.currency,
    cycle: row.cycle,
    startDate: toIsoDate(row.startDate),
    status: row.status,
    statusChangedAt: row.statusChangedAt,
    categoryId: row.categoryId,
  };
}
